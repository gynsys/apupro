"""Voice & text measurement extraction using Gemini audio, Whisper+DeepSeek, or local Spanish parser."""

from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple
import requests

from mediciones_bot.config import (
    DEEPSEEK_API_KEY,
    DEEPSEEK_API_URL,
    DEEPSEEK_MODEL,
    GEMINI_API_KEY,
    GEMINI_MODEL,
    VOICE_PROVIDER,
    WHISPER_API_KEY,
    WHISPER_API_URL,
    WHISPER_MODEL,
    logger,
)
from mediciones_bot.models import BudgetItem, MeasurementEntry, ProjectConfig, VoiceExtractionResult

try:
    from google import genai as genai_sdk
    from google.genai import types as genai_types
except ImportError:
    genai_sdk = None
    genai_types = None


_UNITS_WORDS: Dict[str, int] = {
    "cero": 0, "un": 1, "uno": 1, "una": 1, "dos": 2, "tres": 3, "cuatro": 4,
    "cinco": 5, "seis": 6, "siete": 7, "ocho": 8, "nueve": 9, "diez": 10,
    "once": 11, "doce": 12, "trece": 13, "catorce": 14, "quince": 15,
    "dieciseis": 16, "dieciséis": 16, "diecisiete": 17, "dieciocho": 18, "diecinueve": 19,
    "veinte": 20, "veintiuno": 21, "veintiun": 21, "veintiuna": 21, "veintidos": 22, "veintidós": 22,
    "veintitres": 23, "veintitrés": 23, "veinticuatro": 24, "veinticinco": 25,
    "veintiseis": 26, "veintiséis": 26, "veintisiete": 27, "veintiocho": 28, "veintinueve": 29,
    "treinta": 30, "cuarenta": 40, "cincuenta": 50, "sesenta": 60,
    "setenta": 70, "ochenta": 80, "noventa": 90,
}

_HUNDREDS_WORDS: Dict[str, int] = {
    "cien": 100, "ciento": 100, "doscientos": 200, "trescientos": 300,
    "cuatrocientos": 400, "quinientos": 500, "seiscientos": 600,
    "setecientos": 700, "ochocientos": 800, "novecientos": 900,
}


def _parse_spanish_int(tokens: List[str]) -> Optional[int]:
    if not tokens:
        return None
    total = 0
    matched = False
    i = 0
    while i < len(tokens):
        w = tokens[i].lower()
        if w == "y":
            i += 1
            continue
        if w in _HUNDREDS_WORDS:
            total += _HUNDREDS_WORDS[w]
            matched = True
        elif w in _UNITS_WORDS:
            total += _UNITS_WORDS[w]
            matched = True
        elif w.isdigit():
            total += int(w)
            matched = True
        else:
            return None
        i += 1
    return total if matched else None


def normalize_spoken_numbers(text: str) -> str:
    """Convert spoken Spanish decimals/integers like 'cuatro treinta' or 'dos con cero cinco' to numeric strings."""
    if not text:
        return ""
    s = " ".join(text.strip().split())
    # Normalize numeric decimal commas first (e.g. '2,40' -> '2.40', '3,22' -> '3.22')
    s = re.sub(r"(\d+),(\d+)", r"\1.\2", s)

    num_word = r"(?:\d+|[a-záéíóú]+)"
    # Pattern A: "<int_word> con/punto/coma cero <digit_word>" -> "X.0Y"
    def _repl_zero_dec(m: re.Match[str]) -> str:
        whole = _parse_spanish_int(m.group(1).split())
        dec = _parse_spanish_int(m.group(2).split())
        if whole is not None and dec is not None and 0 <= dec <= 9:
            return f"{whole}.0{dec}"
        return m.group(0)

    s = re.sub(
        rf"\b({num_word}(?:\s+y\s+{num_word})?)\s+(?:con|punto|coma)\s+cero\s+({num_word})\b",
        _repl_zero_dec,
        s,
        flags=re.IGNORECASE,
    )

    # Pattern B: "<int_word> con/punto/coma <dec_words>" -> "X.YY"
    def _repl_con_dec(m: re.Match[str]) -> str:
        whole = _parse_spanish_int(m.group(1).split())
        dec_toks = m.group(2).split()
        dec = _parse_spanish_int(dec_toks)
        if whole is not None and dec is not None and 0 <= dec < 100:
            if dec < 10 and dec_toks[0].startswith("0"):
                return f"{whole}.{dec:02d}"
            if dec >= 10:
                return f"{whole}.{dec:02d}"
            return f"{whole}.{dec}"
        return m.group(0)

    s = re.sub(
        rf"\b({num_word}(?:\s+y\s+{num_word})?)\s+(?:con|punto|coma)\s+({num_word}(?:\s+y\s+{num_word})?)\b",
        _repl_con_dec,
        s,
        flags=re.IGNORECASE,
    )

    # Pattern C: colloquial construction pair "<0-99> cero <1-9>" -> "X.0Y" (e.g. "dos cero cinco" -> "2.05")
    small_w = "|".join(sorted(_UNITS_WORDS.keys(), key=len, reverse=True))
    def _repl_pair_zero(m: re.Match[str]) -> str:
        whole = _parse_spanish_int(m.group(1).split())
        dec = _parse_spanish_int([m.group(2)])
        if whole is not None and dec is not None:
            return f"{whole}.0{dec}"
        return m.group(0)

    s = re.sub(
        rf"\b({small_w})\s+cero\s+({small_w})\b",
        _repl_pair_zero,
        s,
        flags=re.IGNORECASE,
    )

    # Pattern D: colloquial construction pair "<0-99> <10-99>" -> "X.YY" (e.g. "cuatro treinta" -> "4.30")
    tens_w = "|".join(
        sorted([k for k, v in _UNITS_WORDS.items() if v >= 10], key=len, reverse=True)
    )
    def _repl_colloquial(m: re.Match[str]) -> str:
        whole = _parse_spanish_int([m.group(1)])
        dec = _parse_spanish_int(m.group(2).split())
        if whole is not None and dec is not None and 10 <= dec <= 99:
            return f"{whole}.{dec:02d}"
        return m.group(0)

    s = re.sub(
        rf"\b({small_w})\s+({tens_w}(?:\s+y\s+{small_w})?)\b",
        _repl_colloquial,
        s,
        flags=re.IGNORECASE,
    )

    # Pattern D2: "<0-99> metro(s) [con] [cero] <dec>" -> "X.YY" (e.g. "dos metros cuarenta" -> "2.40")
    def _repl_meters_pair(m: re.Match[str]) -> str:
        whole = _parse_spanish_int([m.group(1)])
        has_con_or_cero = bool(m.group(2) or m.group(3))
        dec = _parse_spanish_int(m.group(4).split())
        if whole is not None and dec is not None and 0 <= dec <= 99 and (has_con_or_cero or dec >= 10):
            return f"{whole}.{dec:02d}"
        return m.group(0)

    s = re.sub(
        rf"\b({small_w}|\d+)\s+metros?\s+(con\s+)?(cero\s+)?({num_word}(?:\s+y\s+{small_w})?)\b",
        _repl_meters_pair,
        s,
        flags=re.IGNORECASE,
    )

    # Pattern E: standalone number words (e.g., "partida numero tres", "dos puertas")
    all_num_pat = "|".join(sorted(list(_UNITS_WORDS.keys()) + list(_HUNDREDS_WORDS.keys()), key=len, reverse=True))
    def _repl_single(m: re.Match[str]) -> str:
        val = _parse_spanish_int(m.group(0).split())
        return str(val) if val is not None else m.group(0)

    s = re.sub(
        rf"\b(?:{all_num_pat})(?:\s+(?:{all_num_pat}|y))*\b",
        _repl_single,
        s,
        flags=re.IGNORECASE,
    )
    return s


def _fmt_num(val: float) -> str:
    return f"{val:.2f}" if abs(val - round(val)) > 1e-6 else f"{val:.2f}"


def classify_unit(unit: str) -> str:
    """Classify a budget unit string into a canonical measurement behavior category."""
    u = re.sub(r"[\s.]+", "", (unit or "").lower()).rstrip("*")
    if u in ("m3xkm", "m3*km", "m3km", "m3-km", "txkm", "tonxkm", "kgxkm", "kgfxkm"):
        return "transport_m3km"
    if u in ("m2", "m²", "ha", "km2", "km²"):
        return "area"
    if u in ("m3", "m³"):
        return "volume"
    if u in ("m", "ml", "km", "cm", "mm"):
        return "linear"
    if u in (
        "pto", "ptos", "pza", "pzas", "und", "unid", "unidad", "unidades",
        "vje", "viaje", "viajes", "sg", "glb", "global", "pqt",
        "jgo", "jgos", "juego", "juegos", "par", "pares",
        "salida", "salidas", "boca", "bocas", "tramo", "tramos",
        "rollo", "rollos", "saco", "sacos", "lam", "lámina", "lamina",
        "hoja", "caja", "eq", "equipo",
    ):
        return "count"
    if u in ("kg", "kgf", "gr", "g", "ton", "tm", "t", "qq"):
        return "weight"
    if u in ("lt", "lts", "litro", "litros", "gal", "galon", "galón", "gl"):
        return "liquid"
    if u in ("dia", "día", "dias", "días", "hr", "hrs", "hora", "horas", "h", "mes", "meses", "sem", "semana", "semanas", "jrn", "jornada", "jornadas", "hh", "hm"):
        return "time"
    return "other"


def get_unit_guidance(unit: str, description: str = "") -> str:
    """Return unit-specific requirements and realistic voice-note examples matching the item."""
    kind = classify_unit(unit)
    u_norm = re.sub(r"[\s.]+", "", (unit or "").lower()).rstrip("*")
    desc_low = (description or "").lower()

    if kind == "area":
        if u_norm in ("ha", "km2", "km²"):
            return (
                f"📏 <b>Unidad {unit}:</b> indica el <b>área ({unit})</b> o <b>2 medidas</b> + ubicación.\n"
                f"🗣️ <i>Ej. nota de voz: \"Parcela norte, 1.50 {unit}, obs: desmalezamiento\"</i>"
            )
        if any(k in desc_low for k in ("losa", "piso", "limpieza", "ceramica", "cerámica", "pavimento", "acera")):
            ex = "\"Área de pasillo 6.00 de largo por 2.20 de ancho, obs: tramo completo\""
        else:
            ex = "\"Pared de sala 4.30 de ancho por 2.40 de alto, obs: lado izquierdo\""
        return (
            f"📏 <b>Unidad {unit}:</b> indica <b>2 medidas</b> (ej. largo y ancho, o ancho y alto) + ubicación.\n"
            f"🗣️ <i>Ej. nota de voz: {ex}</i>"
        )
    if kind == "volume":
        if any(k in desc_low for k in ("excavacion", "excavación", "zanja", "relleno")):
            ex = "\"Zanja bloque 56, 4.50 de largo por 0.60 de ancho por 1.20 de profundidad\""
        elif any(k in desc_low for k in ("acarreo", "bote", "escombro", "transporte")):
            ex = "\"Acarreo bloque 56, 3 viajes de 8 m3\" (o 3 medidas: largo × ancho × alto)"
        else:
            ex = "\"Viga de riostra 6.20 de largo por 0.30 de ancho por 0.40 de alto\""
        return (
            f"🧊 <b>Unidad {unit}:</b> indica <b>3 medidas</b> (largo × ancho × alto/espesor) + ubicación.\n"
            f"🗣️ <i>Ej. nota de voz: {ex}</i>"
        )
    if kind == "transport_m3km":
        return (
            f"🚚 <b>Unidad {unit}:</b> indica <b>volumen (m³)</b> y <b>distancia (km)</b> + ubicación.\n"
            f"🗣️ <i>Ej. nota de voz: \"Bote bloque 56, 12 m3 a 15 km, obs: camión volteo\"</i>"
        )
    if kind == "linear":
        if any(k in desc_low for k in ("tuberia", "tubería", "bajante", "agua", "cloaca", "pvc")):
            ex = "\"Bajante en cocina 2.40 m, obs: tubería reemplazada\""
        elif any(k in desc_low for k in ("ranurado", "grieta", "cable", "marco", "baranda")):
            ex = "\"Pasillo piso 2, 3.20 metros, obs: pared lateral\""
        else:
            ex = f"\"Pasillo planta baja 4.50 {unit}, obs: tramo norte\""
        return (
            f"📐 <b>Unidad {unit}:</b> indica <b>1 medida</b> (longitud o altura) + ubicación.\n"
            f"🗣️ <i>Ej. nota de voz: {ex}</i>"
        )
    if kind == "count":
        if u_norm in ("pto", "ptos"):
            if any(k in desc_low for k in ("ilumin", "toma", "interrup", "electr", "lamp")):
                ex = "\"Apto 01-02 sala 4 puntos, obs: falta lámpara\""
            else:
                ex = "\"Baño principal 3 puntos, obs: tubería PVC 1/2\""
            lbl = "cantidad de puntos (1 solo dato)"
        elif u_norm in ("pza", "pzas"):
            ex = "\"Apartamento PB-02, 2 piezas, obs: instaladas\""
            lbl = "cantidad de piezas (1 solo dato)"
        elif u_norm in ("jgo", "jgos", "juego", "juegos"):
            ex = "\"Baño piso 1, 2 juegos, obs: grifería completa\""
            lbl = "cantidad de juegos (1 solo dato)"
        elif u_norm in ("vje", "viaje", "viajes"):
            ex = "\"Bloque 56, 4 viajes, obs: bote de escombros\""
            lbl = "cantidad de viajes (1 solo dato)"
        elif u_norm in ("sg", "glb", "global"):
            ex = "\"Bloque 54 piso 2, 1 suma global, obs: trabajo completado\""
            lbl = "cantidad (ej. 1 suma global)"
        else:
            ex = f"\"Bloque 56 piso 1, 2 {unit}, obs: completado\""
            lbl = f"cantidad en {unit} (1 solo dato)"
        return (
            f"🔢 <b>Unidad {unit}:</b> indica <b>{lbl}</b> + ubicación (+ observación opcional).\n"
            f"🗣️ <i>Ej. nota de voz: {ex}</i>"
        )
    if kind == "weight":
        return (
            f"⚖️ <b>Unidad {unit}:</b> indica el <b>peso ({unit})</b> + ubicación (+ observación opcional).\n"
            f"🗣️ <i>Ej. nota de voz: \"Bloque 57 pared perimetral, 120 {unit}, obs: acero 1/2\"</i>"
        )
    if kind == "liquid":
        return (
            f"💧 <b>Unidad {unit}:</b> indica el <b>volumen ({unit})</b> + ubicación (+ observación opcional).\n"
            f"🗣️ <i>Ej. nota de voz: \"Tanque subterráneo bloque 56, 200 {unit}, obs: suministro\"</i>"
        )
    if kind == "time":
        return (
            f"⏱️ <b>Unidad {unit}:</b> indica el <b>tiempo ({unit})</b> + ubicación (+ observación opcional).\n"
            f"🗣️ <i>Ej. nota de voz: \"Frente fachada norte, 8 {unit}, obs: alquiler de equipo\"</i>"
        )
    return (
        f"📝 <b>Unidad {unit}:</b> indica la cantidad/medida + ubicación (+ observación opcional).\n"
        f"🗣️ <i>Ej. nota de voz: \"Bloque 56 PB, 10 {unit}\"</i>"
    )


def validate_entry_for_unit(
    entry: MeasurementEntry,
    item: Optional[BudgetItem],
    explicit_count_present: bool = True,
) -> Optional[str]:
    """Validate that extracted dimensions/counts satisfy the budget item's unit rules."""
    unit = item.unit if item else entry.unidad
    kind = classify_unit(unit)
    dims = [v for v in (entry.largo, entry.alto, entry.ancho, entry.otro) if v is not None and float(v) > 0]

    if kind == "area":
        u_norm = re.sub(r"[\s.]+", "", (unit or "").lower()).rstrip("*")
        if u_norm in ("ha", "km2", "km²"):
            if len(dims) < 1 and not explicit_count_present:
                return f"La Partida #{entry.item_no} se mide en {unit} y requiere indicar el área (ej. '1.50 {unit}') o 2 medidas."
            return None
        if len(dims) < 2:
            return (
                f"La Partida #{entry.item_no} se mide en {unit} y requiere 2 medidas "
                f"(ej. largo y ancho, o ancho y alto). Solo detecté {len(dims)}."
            )
    elif kind == "volume":
        is_haul_item = bool(item and any(k in (item.chapter + " " + item.description).lower() for k in ("transporte", "acarreo", "bote")))
        valid_haul = is_haul_item and abs(entry.cantidad_n) > 0 and entry.otro is not None and entry.otro > 0 and len(dims) >= 1
        if len(dims) < 3 and not valid_haul:
            return (
                f"La Partida #{entry.item_no} se mide en {unit} y requiere 3 medidas "
                f"(largo × ancho × alto/espesor). Solo detecté {len(dims)}."
            )
    elif kind == "transport_m3km":
        has_vol = any(v is not None and float(v) > 0 for v in (entry.largo, entry.alto, entry.ancho))
        has_km = entry.otro is not None and float(entry.otro) > 0
        if not (has_vol and has_km):
            return (
                f"La Partida #{entry.item_no} se mide en {unit} y requiere indicar los m³ (volumen) "
                f"y la distancia en km (ej. '12 m3 a 15 km')."
            )
    elif kind == "linear":
        if len(dims) < 1:
            return (
                f"La Partida #{entry.item_no} se mide en {unit} y requiere 1 longitud o altura "
                f"(ej. 'Bajante en cocina 2.40 m')."
            )
    elif kind in ("count", "weight", "liquid", "time"):
        is_global = re.sub(r"[\s.]+", "", (unit or "").lower()) in ("sg", "glb", "global")
        if not explicit_count_present and not is_global:
            return (
                f"La Partida #{entry.item_no} se mide en {unit} y requiere indicar la cantidad en {unit} (1 dato), "
                f"una ubicación y opcionalmente una observación."
            )
    return None


def compute_entry_math(entry: MeasurementEntry, project: ProjectConfig) -> MeasurementEntry:
    """Compute exact total_calc and human-readable OPERACIÓN string from entry dimensions."""
    if not project:
        raise ValueError("Proyecto requerido para calcular medición.")

    item = project.get_item(entry.item_no)
    unit = item.unit if item else (entry.unidad or "und")
    kind = classify_unit(unit)
    n_val = float(entry.cantidad_n if entry.cantidad_n != 0 else 1.0)
    dims = [
        ("L", entry.largo),
        ("H", entry.alto),
        ("A", entry.ancho),
        ("O", entry.otro),
    ]
    present = [(lbl, float(v)) for lbl, v in dims if v is not None and float(v) > 0]

    op_parts: List[str] = []
    if abs(n_val - 1.0) > 1e-6:
        n_str = str(int(n_val)) if abs(n_val - round(n_val)) < 1e-6 else f"{n_val:.2f}"
        op_parts.append(n_str)

    if kind == "transport_m3km" and present:
        vol_val = next((v for lbl, v in present if lbl in ("L", "H", "A")), None)
        km_val = entry.otro
        if vol_val is not None and km_val is not None and km_val > 0:
            raw_total = n_val * float(vol_val) * float(km_val)
            base_op = f"{_fmt_num(float(vol_val))} m³ x {_fmt_num(float(km_val))} km"
            op_str = f"{op_parts[0]} x {base_op}" if op_parts else base_op
        else:
            prod = 1.0
            for _, v in present:
                prod *= v
                op_parts.append(_fmt_num(v))
            raw_total = n_val * prod
            op_str = " x ".join(op_parts)
    elif entry.formula_kind == "triangle" and len(present) >= 2:
        d1, d2 = present[0][1], present[1][1]
        raw_total = n_val * (d1 * d2) / 2.0
        base_op = f"({_fmt_num(d1)}x{_fmt_num(d2)})/2"
        op_str = f"{op_parts[0]}*{base_op}" if op_parts else base_op
    elif entry.formula_kind == "frame" and len(present) >= 2:
        # Frame perimeter: 2 * height + width (prefers alto & ancho if present)
        h_val = float(entry.alto) if entry.alto is not None else present[0][1]
        a_val = float(entry.ancho) if entry.ancho is not None else present[1][1]
        raw_total = n_val * (2.0 * h_val + a_val)
        base_op = f"(2x{_fmt_num(h_val)})+{_fmt_num(a_val)}"
        op_str = f"{op_parts[0]}*{base_op}" if op_parts else base_op
    elif present:
        prod = 1.0
        for _, v in present:
            prod *= v
            op_parts.append(_fmt_num(v))
        raw_total = n_val * prod
        op_str = " x ".join(op_parts)
    else:
        raw_total = n_val
        op_str = str(int(n_val)) if abs(n_val - round(n_val)) < 1e-6 else f"{n_val:.2f}"

    rounded_total = float(Decimal(str(raw_total)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    return entry.model_copy(
        update={
            "unidad": unit,
            "cantidad_n": round(n_val, 4),
            "operacion": op_str,
            "total_calc": rounded_total,
        }
    )


def _match_budget_item_by_text(text: str, project: ProjectConfig) -> Optional[BudgetItem]:
    """Find best matching budget item either by explicit 'partida N' or keyword overlap."""
    m_no = re.search(r"\bpartida\s*(?:n[uú]mero|n[o°º.]|#)?\s*(\d{1,3})\b", text, re.IGNORECASE)
    if m_no:
        found = project.get_item(int(m_no.group(1)))
        if found:
            return found

    words = {w.lower() for w in re.findall(r"[a-záéíóúñ]{4,}", text.lower())}
    stop = {"ubicacion", "ubicación", "largo", "ancho", "alto", "altura", "metros", "metro", "descuento", "partida", "numero", "número"}
    tokens = words - stop
    if not tokens:
        return None

    best_score = 0
    best_item: Optional[BudgetItem] = None
    for it in project.items:
        desc_words = set(re.findall(r"[a-záéíóúñ]{4,}", it.description.lower()))
        score = len(tokens & desc_words)
        if score > best_score:
            best_score = score
            best_item = it
    return best_item if best_score >= 2 else None


def extract_measurements_from_text(
    text: str,
    project: ProjectConfig,
    default_item_no: Optional[int] = None,
) -> VoiceExtractionResult:
    """Parse one or more measurements from spoken-style or typed Spanish text."""
    if not text or not text.strip():
        raise ValueError("El texto de medición está vacío.")
    if not project.items:
        raise ValueError("El proyecto no tiene partidas cargadas.")

    raw_clean = text.strip()
    norm = normalize_spoken_numbers(raw_clean)
    segments = [seg.strip() for seg in re.split(r"[;\n]+", norm) if seg.strip()]
    entries: List[MeasurementEntry] = []
    warnings: List[str] = []

    active_default = default_item_no if (default_item_no is not None and project.get_item(default_item_no)) else None
    last_item_no: Optional[int] = active_default
    for seg in segments:
        m_explicit = re.search(r"\bpartida\s*(?:n[uú]mero|n[o°º.]|#)?\s*(\d{1,3})\b", seg, re.IGNORECASE)
        matched_item = _match_budget_item_by_text(seg, project)
        if m_explicit and matched_item:
            item_no: Optional[int] = matched_item.item_no
        elif active_default is not None and not m_explicit:
            item_no = active_default
        else:
            item_no = matched_item.item_no if matched_item else last_item_no
        if item_no is None:
            warnings.append(f"No identifiqué el N° de partida en: '{seg[:60]}'")
            continue
        last_item_no = item_no
        budget_it = project.get_item(item_no)
        unit = budget_it.unit if budget_it else "m2"
        unit_kind = classify_unit(unit)

        # Extract optional explicit observations first so they don't pollute ubicacion/numbers
        obs_parts: List[str] = []
        seg_work = seg
        m_obs_text = re.search(
            r"(?:[,.;\-]\s*|\s+)(?:obs(?:ervaci[oó]n(?:es)?)?|nota|aclaratoria)\s*[:\-]\s*(.+)$",
            seg_work,
            re.IGNORECASE,
        )
        if m_obs_text:
            obs_parts.append(m_obs_text.group(1).strip(" ."))
            seg_work = seg_work[: m_obs_text.start()].strip()

        is_discount = bool(re.search(r"\b(?:descuento|descontar|menos|restar|deducir)\b", seg_work, re.IGNORECASE))
        if is_discount:
            obs_parts.insert(0, "Descuento")

        n_val = 1.0
        explicit_count_found = False
        matched_count_span: Optional[str] = None
        m_cnt = re.search(
            r"\b(?:descuento\s+(?:de\s+)?|cantidad\s*[:=]?\s*|son\s+)?(\d+(?:\.\d+)?)\s*"
            r"(?:puertas?|ventanas?|piezas?|unidades?|unds?|elementos?|puntos?|ptos?|juegos?|jgos?|"
            r"pares?|salidas?|bocas?|rollos?|sacos?|cajas?|equipos?|l[aá]minas?|hojas?|tramos?|veces|"
            r"camiones?|viajes?|sumas?\s*globales?|sg|kgf?|kilos?|kilogramos?|toneladas?|gramos?|"
            r"litros?|lts?|gal(?:ones?)?|d[ií]as?|horas?|hrs?|mes(?:es)?|semanas?|jornadas?)\b",
            seg_work,
            re.IGNORECASE,
        )
        if m_cnt:
            n_val = float(m_cnt.group(1))
            explicit_count_found = True
            matched_count_span = m_cnt.group(0)
            if unit_kind in ("count", "weight", "liquid", "time") and not obs_parts:
                m_after_cnt = re.match(r"^\s*[,;:\-]\s*(.+)$", seg_work[m_cnt.end() :])
                if m_after_cnt:
                    obs_parts.append(m_after_cnt.group(1).strip(" ."))
                    seg_work = seg_work[: m_cnt.end()].strip()

        loc_prefix_re = re.compile(
            r"(?:partida|piso|hab(?:itaci[oó]n)?|apto|apartamento|bloque|torre|n[o°º.]|nro|n[uú]mero|#)\s*$",
            re.IGNORECASE,
        )
        if not explicit_count_found and unit_kind in ("count", "weight", "liquid", "time"):
            # Accept single bare count number not preceded by location designator or hyphenated apt IDs
            cnt_candidates = [
                m for m in re.finditer(r"(?<![\-\d])\b(\d+(?:\.\d+)?)\b(?![\-\d])", seg_work)
                if not loc_prefix_re.search(seg_work[: m.start()])
            ]
            if cnt_candidates:
                chosen_c = cnt_candidates[-1]
                n_val = float(chosen_c.group(1))
                explicit_count_found = True
                matched_count_span = chosen_c.group(0)
                trailing = seg_work[chosen_c.end() :].strip(" ,.;:-")
                if trailing and not obs_parts:
                    obs_parts.append(trailing)
                    seg_work = seg_work[: chosen_c.end()].strip()

        if is_discount:
            n_val = -abs(n_val)

        largo: Optional[float] = None
        alto: Optional[float] = None
        ancho: Optional[float] = None
        otro: Optional[float] = None
        matched_linear_span: Optional[str] = None

        if unit_kind == "transport_m3km":
            m_vol = re.search(r"(\d+(?:\.\d+)?)\s*(?:m3|m³|metros?\s*c[uú]bicos?)\b", seg_work, re.IGNORECASE)
            m_km = re.search(r"(\d+(?:\.\d+)?)\s*(?:kms?|kil[oó]metros?)\b", seg_work, re.IGNORECASE)
            if m_vol:
                largo = float(m_vol.group(1))
                matched_linear_span = m_vol.group(0)
            if m_km:
                otro = float(m_km.group(1))
            if largo is None and otro is None:
                m_pair = re.search(r"(\d+(?:\.\d+)?)\s*(?:por|x|\*|a)\s*(\d+(?:\.\d+)?)", seg_work, re.IGNORECASE)
                if m_pair:
                    largo = float(m_pair.group(1))
                    otro = float(m_pair.group(2))
        elif unit_kind not in ("count", "weight", "liquid", "time"):
            # Named dimensions e.g. "4.30 de ancho por 2.40 de alto" OR "ancho 4.30 alto 2.40"
            for m_d in re.finditer(
                r"(\d+(?:\.\d+)?)\s*(?:m\b|mts\b|metros?\b)?\s*(?:de\s+)?(largo|longitud|alto|altura|ancho|espesor|profundidad)\b",
                seg_work,
                re.IGNORECASE,
            ):
                val = float(m_d.group(1))
                lbl = m_d.group(2).lower()
                if lbl in ("largo", "longitud"):
                    largo = val
                elif lbl in ("alto", "altura"):
                    alto = val
                elif lbl == "ancho":
                    ancho = val
                else:
                    otro = val

            for m_d2 in re.finditer(
                r"\b(largo|longitud|alto|altura|ancho|espesor|profundidad)\s*(?:de|:|=)?\s*(\d+(?:\.\d+)?)\b",
                seg_work,
                re.IGNORECASE,
            ):
                lbl = m_d2.group(1).lower()
                val = float(m_d2.group(2))
                if lbl in ("largo", "longitud") and largo is None:
                    largo = val
                elif lbl in ("alto", "altura") and alto is None:
                    alto = val
                elif lbl == "ancho" and ancho is None:
                    ancho = val
                elif lbl in ("espesor", "profundidad") and otro is None:
                    otro = val

            # Fallback: "X por Y [por Z]" when dimension names weren't explicit
            if largo is None and alto is None and ancho is None:
                m_prod = re.search(
                    r"(\d+(?:\.\d+)?)\s*(?:m\b|mts\b|metros?\b)?\s*(?:por|x|\*)\s*(\d+(?:\.\d+)?)(?:\s*(?:por|x|\*)\s*(\d+(?:\.\d+)?))?",
                    seg_work,
                    re.IGNORECASE,
                )
                if m_prod:
                    largo = float(m_prod.group(1))
                    alto = float(m_prod.group(2))
                    if m_prod.group(3):
                        ancho = float(m_prod.group(3))

            # Single-dimension linear measurements: "2.40 m", "3.22 metros", "2.30 ml", or bare decimal for 'm'/'ml'
            if largo is None and alto is None and ancho is None and otro is None:
                m_lin = re.search(
                    r"(\d+(?:\.\d+)?)\s*(?:metros?\s+lineales?|m\.?l\.?|mts?|metros?|m)\b",
                    seg_work,
                    re.IGNORECASE,
                )
                if m_lin:
                    largo = float(m_lin.group(1))
                    matched_linear_span = m_lin.group(0)
                else:
                    dec_candidates = [
                        m for m in re.finditer(r"\b(\d+\.\d+|\d+)\b", seg_work)
                        if not loc_prefix_re.search(seg_work[: m.start()])
                    ]
                    if dec_candidates:
                        chosen = next((m for m in reversed(dec_candidates) if "." in m.group(1)), dec_candidates[-1])
                        largo = float(chosen.group(1))
                        matched_linear_span = chosen.group(0)

        # Extract Ubicación cleanly
        ubicacion = ""
        m_ub = re.search(
            r"\bubicaci[oó]n\s*[:\-]?\s*(.+?)(?=(?:\b\d+(?:\.\d+)?\s*(?:m|mts|metros|m3|m³|km|kms)?\s*(?:de\s+)?(?:largo|ancho|alto|altura|por|x)\b)|"
            r"\b(?:largo|ancho|alto|altura)\s*(?:de|:|=)?\s*\d|$)",
            seg_work,
            re.IGNORECASE,
        )
        if m_ub:
            ubicacion = m_ub.group(1).strip(" ,.;:-")
        if not ubicacion:
            tmp_u = re.sub(r"^\s*partida\s*(?:n[uú]mero|n[o°º.]|#)?\s*\d{1,3}\s*[,:\-]?\s*", "", seg_work, flags=re.IGNORECASE)
            tmp_u = re.sub(r"\d+(?:\.\d+)?\s*(?:m|mts|metros|m3|m³|km|kms)?\s*(?:de\s+)?(?:largo|longitud|ancho|alto|altura|espesor|profundidad|por|x).*$", "", tmp_u, flags=re.IGNORECASE)
            if matched_linear_span:
                tmp_u = tmp_u.replace(matched_linear_span, " ")
            if matched_count_span and unit_kind in ("count", "weight", "liquid", "time"):
                pos_c = tmp_u.rfind(matched_count_span)
                if pos_c != -1:
                    tmp_u = tmp_u[:pos_c] + " " + tmp_u[pos_c + len(matched_count_span) :]
            if unit_kind == "transport_m3km":
                if matched_count_span:
                    tmp_u = tmp_u.replace(matched_count_span, " ")
                tmp_u = re.sub(r"\b\d+(?:\.\d+)?\s*(?:m3|m³|metros?\s*c[uú]bicos?|kms?|kil[oó]metros?)\b", " ", tmp_u, flags=re.IGNORECASE)
                tmp_u = re.sub(r"^\s*(?:de|a)\b|\b(?:a|de|por)\s*$", " ", tmp_u.strip(), flags=re.IGNORECASE)
                tmp_u = re.sub(r"\s+(?:a|de)\s+", " ", tmp_u)
            tmp_u = " ".join(tmp_u.split())
            ubicacion = tmp_u.strip(" ,.;:-") or "Medición en obra"

        formula_kind = "product"
        if re.search(r"\btri[aá]ngulo\b", seg_work, re.IGNORECASE):
            formula_kind = "triangle"
        elif re.search(r"\bmarco\b", seg_work, re.IGNORECASE):
            formula_kind = "frame"

        entry = compute_entry_math(
            MeasurementEntry(
                item_no=item_no,
                ubicacion=ubicacion[:160].capitalize() if ubicacion else "Medición en obra",
                unidad=unit,
                cantidad_n=n_val,
                largo=largo,
                alto=alto,
                ancho=ancho,
                otro=otro,
                formula_kind=formula_kind,  # type: ignore[arg-type]
                observaciones="; ".join(p for p in obs_parts if p),
                transcript=raw_clean,
            ),
            project,
        )
        validation_err = validate_entry_for_unit(entry, budget_it, explicit_count_present=explicit_count_found)
        if validation_err:
            warnings.append(validation_err)
            continue
        entries.append(entry)

    if not entries and not warnings:
        warnings.append("No se detectaron medidas válidas en el mensaje.")
    return VoiceExtractionResult(transcript=raw_clean, entries=entries, warnings=warnings)


def _build_catalog_prompt_text(project: ProjectConfig) -> str:
    """Format compact budget catalog for LLM prompt grounding."""
    lines = [
        f"Obra: {project.obra}",
        "Catálogo oficial de partidas (N° | Unidad | Descripción):",
    ]
    for it in project.items:
        lines.append(f"{it.item_no} | {it.unit} | {it.description[:140]}")
    return "\n".join(lines)


def _build_extraction_system_prompt(project: ProjectConfig, default_item_no: Optional[int] = None) -> str:
    catalog = _build_catalog_prompt_text(project)
    default_ctx = ""
    if default_item_no is not None:
        sel = project.get_item(default_item_no)
        if sel:
            default_ctx = (
                f"\nPARTIDA ACTIVA PRE-SELECCIONADA POR EL USUARIO:\n"
                f"Partida #{sel.item_no} ({sel.unit}) — {sel.description[:160]}\n"
                f"Si el inspector NO menciona explícitamente otro número de partida distinto, asigna todas las mediciones a item_no={sel.item_no}.\n"
            )
    return (
        "Eres un Ingeniero Civil experto en mediciones de obra y valuaciones.\n"
        "Tu tarea es escuchar/leer la narración del inspector y extraer TODAS las mediciones dictadas "
        "en JSON estricto, mapeándolas EXACTAMENTE al N° de partida del catálogo suministrado.\n\n"
        f"{catalog}\n"
        f"{default_ctx}\n"
        "REGLAS ESTRICTAS:\n"
        "1. Responde EXCLUSIVAMENTE en JSON válido con este esquema:\n"
        '{"transcript": "transcripción literal en español", "entries": [{'
        '"item_no": 37, "ubicacion": "...", "cantidad_n": 1, '
        '"largo": null, "alto": 2.40, "ancho": 4.30, "otro": null, '
        '"formula_kind": "product", "observaciones": ""}], "warnings": []}\n'
        "2. Si el usuario habla de 'descuento', 'restar', 'menos' (ej. descuento de 2 puertas), usa cantidad_n NEGATIVO (ej. -2).\n"
        "3. Convierte expresiones habladas a decimales reales en metros (ej. 'cuatro treinta' = 4.30, 'dos con cero cinco' = 2.05).\n"
        "4. Usa 'largo', 'alto', 'ancho', 'otro' según lo dicho por el usuario; deja en null los no indicados.\n"
        "5. Si mencionan 'triángulo' usa formula_kind='triangle'; si es perímetro de marco usa 'frame'; en cualquier otro caso 'product'.\n"
        "6. NUNCA inventes partidas fuera del catálogo. Si no estás seguro del item_no, agrega una nota en warnings.\n"
        "7. REGLAS POR UNIDAD DE PARTIDA (MUY IMPORTANTE):\n"
        "   - 'm' / 'ml' (metros lineales): 1 longitud o altura en 'largo' (o 'alto'), deja 'ancho' y 'otro' en null.\n"
        "   - 'm2' (área): DEBE tener 2 medidas (ej. largo/ancho y alto/ancho). Si el usuario dio menos de 2 medidas, agrega el faltante en 'warnings'.\n"
        "   - 'm3' (volumen): DEBE tener 3 medidas ('largo', 'ancho', 'alto'/'otro'). Si dio menos de 3 medidas, agrega el faltante en 'warnings'.\n"
        "   - 'm3xkm' / 'm3*km' (transporte volumen x distancia): DEBE tener volumen (m³) en 'largo' y distancia (km) en 'otro' (ej. '12 m3 a 15 km' -> largo=12, otro=15).\n"
        "   - 'pto' / 'pza' / 'und' / 'vje' / 'sg': es 1 solo dato en 'cantidad_n' (deja largo/alto/ancho/otro en null), una 'ubicacion' clara y cualquier comentario adicional en 'observaciones'."
    )


def _parse_llm_json_payload(
    raw_json_str: str,
    project: ProjectConfig,
    fallback_transcript: str = "",
    default_item_no: Optional[int] = None,
) -> VoiceExtractionResult:
    cleaned = raw_json_str.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.IGNORECASE | re.DOTALL).strip()
    data: Dict[str, Any] = json.loads(cleaned)
    transcript = str(data.get("transcript") or fallback_transcript).strip()
    raw_entries = data.get("entries") or []
    warnings = [str(w) for w in (data.get("warnings") or []) if str(w).strip()]

    entries: List[MeasurementEntry] = []
    for item in raw_entries:
        raw_no = item.get("item_no")
        if raw_no is None and default_item_no is not None:
            raw_no = default_item_no
        if raw_no is None:
            warnings.append("Medición omitida por no identificar el número de partida.")
            continue
        item_no = int(raw_no)
        budget_it = project.get_item(item_no)
        if budget_it is None and default_item_no is not None:
            budget_it = project.get_item(default_item_no)
            if budget_it is not None:
                item_no = default_item_no
        if budget_it is None:
            warnings.append(f"Partida #{item_no} no existe en el presupuesto activo.")
            continue
        ent = MeasurementEntry(
            item_no=item_no,
            ubicacion=str(item.get("ubicacion") or "Medición en obra").strip()[:160],
            unidad=budget_it.unit,
            cantidad_n=float(item.get("cantidad_n") if item.get("cantidad_n") is not None else 1.0),
            largo=float(item["largo"]) if item.get("largo") is not None else None,
            alto=float(item["alto"]) if item.get("alto") is not None else None,
            ancho=float(item["ancho"]) if item.get("ancho") is not None else None,
            otro=float(item["otro"]) if item.get("otro") is not None else None,
            formula_kind=str(item.get("formula_kind") or "product"),  # type: ignore[arg-type]
            observaciones=str(item.get("observaciones") or "").strip(),
            transcript=transcript,
        )
        computed = compute_entry_math(ent, project)
        err = validate_entry_for_unit(computed, budget_it, explicit_count_present=item.get("cantidad_n") is not None)
        if err:
            warnings.append(err)
            continue
        entries.append(computed)

    return VoiceExtractionResult(transcript=transcript, entries=entries, warnings=warnings)


def _extract_with_gemini_audio(
    audio_path: Path,
    mime_type: str,
    project: ProjectConfig,
    default_item_no: Optional[int] = None,
) -> VoiceExtractionResult:
    if genai_sdk is None or genai_types is None:
        raise RuntimeError("El SDK google-genai no está instalado.")
    if not GEMINI_API_KEY or "your_" in GEMINI_API_KEY.lower():
        raise ValueError("GEMINI_API_KEY no configurada en mediciones_bot/.env.")

    audio_bytes = audio_path.read_bytes()
    client = genai_sdk.Client(api_key=GEMINI_API_KEY)
    sys_prompt = _build_extraction_system_prompt(project, default_item_no=default_item_no)
    cfg = genai_types.GenerateContentConfig(
        system_instruction=sys_prompt,
        response_mime_type="application/json",
        temperature=0.0,
        max_output_tokens=2048,
    )
    resp = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=[
            genai_types.Part.from_bytes(data=audio_bytes, mime_type=mime_type),
            "Transcribe esta nota de voz de obra y extrae todas las mediciones en JSON estricto.",
        ],
        config=cfg,
    )
    if not resp or not resp.text:
        raise RuntimeError("Gemini no devolvió contenido al procesar el audio.")
    return _parse_llm_json_payload(resp.text, project, default_item_no=default_item_no)


def _transcribe_with_whisper_api(audio_path: Path) -> str:
    if not WHISPER_API_KEY:
        raise ValueError("WHISPER_API_KEY no configurada en mediciones_bot/.env.")
    with audio_path.open("rb") as f_audio:
        resp = requests.post(
            WHISPER_API_URL,
            headers={"Authorization": f"Bearer {WHISPER_API_KEY}"},
            files={"file": (audio_path.name, f_audio, "audio/ogg")},
            data={"model": WHISPER_MODEL, "language": "es"},
            timeout=30,
        )
    if resp.status_code >= 400:
        raise RuntimeError(f"Error Whisper HTTP {resp.status_code}: {resp.text[:300]}")
    payload = resp.json()
    transcript = str(payload.get("text") or "").strip()
    if not transcript:
        raise RuntimeError("La API de transcripción devolvió texto vacío.")
    return transcript


def _extract_with_deepseek_text(
    transcript: str,
    project: ProjectConfig,
    default_item_no: Optional[int] = None,
) -> VoiceExtractionResult:
    if not DEEPSEEK_API_KEY:
        raise ValueError("DEEPSEEK_API_KEY no configurada en mediciones_bot/.env.")
    sys_prompt = _build_extraction_system_prompt(project, default_item_no=default_item_no)
    resp = requests.post(
        DEEPSEEK_API_URL,
        headers={
            "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "model": DEEPSEEK_MODEL,
            "temperature": 0.0,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": f"Transcripción del inspector:\n{transcript}"},
            ],
        },
        timeout=30,
    )
    if resp.status_code >= 400:
        raise RuntimeError(f"Error DeepSeek HTTP {resp.status_code}: {resp.text[:300]}")
    data = resp.json()
    content = data["choices"][0]["message"]["content"]
    return _parse_llm_json_payload(content, project, fallback_transcript=transcript, default_item_no=default_item_no)


def extract_measurements_from_audio(
    audio_path: Path,
    project: ProjectConfig,
    mime_type: str = "audio/ogg",
    default_item_no: Optional[int] = None,
) -> VoiceExtractionResult:
    """Extract measurements from a voice note using Gemini or Whisper+DeepSeek."""
    if not audio_path.exists():
        raise FileNotFoundError(f"Archivo de audio no encontrado: {audio_path}")

    has_gemini = bool(GEMINI_API_KEY and "your_" not in GEMINI_API_KEY.lower())
    has_ds = bool(WHISPER_API_KEY and DEEPSEEK_API_KEY)

    if VOICE_PROVIDER == "deepseek" or (VOICE_PROVIDER == "auto" and not has_gemini and has_ds):
        transcript = _transcribe_with_whisper_api(audio_path)
        try:
            return _extract_with_deepseek_text(transcript, project, default_item_no=default_item_no)
        except Exception as exc:
            logger.error("DeepSeek falló tras transcripción Whisper, usando parser local: %s", exc, exc_info=True)
            res = extract_measurements_from_text(transcript, project, default_item_no=default_item_no)
            res.warnings.append(f"DeepSeek no disponible ({exc}); se aplicó parser local.")
            return res

    if has_gemini:
        return _extract_with_gemini_audio(audio_path, mime_type, project, default_item_no=default_item_no)

    raise ValueError(
        "No hay API Key de audio configurada. Configura GEMINI_API_KEY "
        "(o WHISPER_API_KEY + DEEPSEEK_API_KEY) en mediciones_bot/.env."
    )


def apply_measurement_override(
    entry: MeasurementEntry,
    override_text: str,
    project: ProjectConfig,
) -> MeasurementEntry:
    """Apply user key=value edits (e.g. 'partida=37 ancho=4.35 alto=2.40 n=-2') to a pending entry."""
    raw = (override_text or "").strip()
    if not raw:
        raise ValueError("Envía al menos un ajuste (ej. ancho=4.35 alto=2.40 o partida=37).")

    updates: Dict[str, Any] = {}
    m_part = re.search(r"\bpartida\s*=\s*(\d{1,3})\b", raw, re.IGNORECASE)
    if m_part:
        p_no = int(m_part.group(1))
        if project.get_item(p_no) is None:
            raise ValueError(f"La Partida #{p_no} no existe en el presupuesto activo.")
        updates["item_no"] = p_no

    for key, field_name in (
        ("n", "cantidad_n"),
        ("cantidad", "cantidad_n"),
        ("largo", "largo"),
        ("alto", "alto"),
        ("ancho", "ancho"),
        ("otro", "otro"),
    ):
        m_num = re.search(rf"\b{key}\s*=\s*(-?\d+(?:[.,]\d+)?|none|null)\b", raw, re.IGNORECASE)
        if m_num:
            tok = m_num.group(1).lower()
            updates[field_name] = None if tok in ("none", "null") else float(tok.replace(",", "."))

    m_ub = re.search(r"\bubicacion\s*=\s*([^;\n]+)", raw, re.IGNORECASE)
    if m_ub:
        updates["ubicacion"] = m_ub.group(1).strip()

    m_obs = re.search(r"\bobs(?:ervaciones)?\s*=\s*([^;\n]+)", raw, re.IGNORECASE)
    if m_obs:
        updates["observaciones"] = m_obs.group(1).strip()

    if not updates:
        raise ValueError(
            "No reconocí campos válidos. Usa formato: "
            "partida=37 ancho=4.35 alto=2.40 n=-1 ubicacion=Pared sala"
        )

    updated = entry.model_copy(update=updates)
    return compute_entry_math(updated, project)
