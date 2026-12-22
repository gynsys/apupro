"""Parser for uploaded Excel project budgets and optional measurement templates."""

from pathlib import Path
import re
from typing import Dict, List, Optional, Tuple
import openpyxl

from mediciones_bot.config import logger
from mediciones_bot.models import BudgetItem, ProjectConfig


def _clean_cell_text(val: object) -> str:
    if val is None:
        return ""
    return " ".join(str(val).strip().split())


def _to_float(val: object, default: float = 0.0) -> float:
    if val is None or isinstance(val, bool):
        return default
    if isinstance(val, (int, float)):
        return float(val)
    raw = str(val).strip().replace("*", "").replace("$", "").replace(" ", "")
    if not raw:
        return default
    if "," in raw and "." in raw:
        if raw.rfind(",") > raw.rfind("."):
            raw = raw.replace(".", "").replace(",", ".")
        else:
            raw = raw.replace(",", "")
    elif "," in raw:
        raw = raw.replace(",", ".")
    try:
        return float(raw)
    except ValueError:
        return default


def _split_code_and_description(raw_desc: str) -> Tuple[str, str]:
    """Extract leading Covening/internal code line when description has 'CODE\\nDESCRIPTION'."""
    text = (raw_desc or "").strip()
    if "\n" in text:
        first, rest = text.split("\n", 1)
        first_clean = first.strip()
        if len(first_clean) <= 28 and rest.strip():
            return first_clean, " ".join(rest.split())
    return "S/C", " ".join(text.split())


def parse_budget_workbook(xlsx_path: Path, project_id: Optional[str] = None) -> ProjectConfig:
    """Parse an uploaded .xlsx budget workbook into a ProjectConfig with BudgetItems."""
    if not xlsx_path.exists():
        raise FileNotFoundError(f"Archivo Excel no encontrado: {xlsx_path}")

    wb = openpyxl.load_workbook(xlsx_path, data_only=True)
    ws = None
    for candidate in ("Presupuesto", "PRESUPUESTO", "Hoja1", wb.sheetnames[0]):
        if candidate in wb.sheetnames:
            ws = wb[candidate]
            break
    if ws is None:
        raise ValueError("El archivo Excel no contiene hojas válidas.")

    obra = ""
    contratista = ""
    rif = ""
    contratante = ""
    ubicacion = ""

    header_row_idx: Optional[int] = None
    col_map: Dict[str, int] = {}

    for r in range(1, min(ws.max_row + 1, 35)):
        row_texts = [_clean_cell_text(ws.cell(r, c).value) for c in range(1, min(ws.max_column + 1, 15))]
        joined = " | ".join(t for t in row_texts if t)
        low = joined.lower()

        if not contratista and r <= 5 and ("c.a" in low or "s.a" in low or "inversiones" in low or "constructora" in low):
            if "contratante" not in low and "obra:" not in low:
                contratista = row_texts[0] or next((t for t in row_texts if t), "")
        if "rif:" in low and not rif:
            m_rif = re.search(r"rif\s*[:#]?\s*([A-Z0-9\-]+)", joined, re.IGNORECASE)
            if m_rif:
                rif = m_rif.group(1)
        if "obra:" in low and not obra:
            m_obra = re.search(r"obra\s*:\s*(.+?)(?:\||$)", joined, re.IGNORECASE)
            if m_obra:
                obra = m_obra.group(1).strip()
        if "ubicaci" in low and not ubicacion:
            m_ub = re.search(r"ubicaci[oó]n\s*:\s*(.+?)(?:\||contratante|$)", joined, re.IGNORECASE)
            if m_ub:
                ubicacion = m_ub.group(1).strip()
        if "contratante:" in low and not contratante:
            m_ct = re.search(r"contratante\s*:\s*(.+?)(?:\||$)", joined, re.IGNORECASE)
            if m_ct:
                contratante = m_ct.group(1).strip()

        # Detect table header row
        for c, cell_txt in enumerate(row_texts, 1):
            cl = cell_txt.lower()
            if cl in ("part no.", "part. no.", "part no", "#", "nro", "item", "n°", "partida"):
                col_map["item_no"] = c
            elif "descrip" in cl:
                col_map["description"] = c
            elif cl in ("und", "und.", "unidad"):
                col_map["unit"] = c
            elif "cant" in cl:
                col_map["quantity"] = c
            elif "precio" in cl or cl in ("p.u.", "pu", "p.u. (usd)"):
                col_map["unit_price"] = c
            elif cl in ("código", "codigo", "cod"):
                col_map["code"] = c
            elif "total" in cl and "subtotal" not in cl:
                col_map["total_price"] = c

        if "item_no" in col_map and "description" in col_map:
            header_row_idx = r
            break
        col_map.clear()

    if header_row_idx is None:
        raise ValueError(
            "No encontré la fila de encabezados del presupuesto (Part No. / Descripción / Unidad / Cantidad)."
        )

    items: List[BudgetItem] = []
    current_chapter = ""
    c_no = col_map["item_no"]
    c_desc = col_map["description"]
    c_unit = col_map.get("unit", c_desc + 1)
    c_qty = col_map.get("quantity", c_desc + 2)
    c_pu = col_map.get("unit_price", c_desc + 3)
    c_code = col_map.get("code")
    c_tot = col_map.get("total_price")

    for r in range(header_row_idx + 1, ws.max_row + 1):
        raw_no = ws.cell(r, c_no).value
        raw_desc = ws.cell(r, c_desc).value
        no_str = _clean_cell_text(raw_no)
        desc_raw_str = str(raw_desc).strip() if raw_desc is not None else ""
        desc_clean = _clean_cell_text(raw_desc)

        if not no_str and not desc_clean:
            continue
        low_row = (no_str + " " + desc_clean).lower()
        if any(k in low_row for k in ("subtotal", "iva ", "total presupuesto")):
            continue

        # Chapter row: text in item_no or description with no numeric item_no and no unit/qty
        m_int = re.match(r"^(\d+)(?:\.0+)?$", no_str)
        if not m_int:
            chap_label = no_str or desc_clean
            if chap_label and len(chap_label) <= 90:
                current_chapter = chap_label
            continue

        item_no = int(m_int.group(1))
        if not desc_clean:
            continue

        if c_code is not None:
            code = _clean_cell_text(ws.cell(r, c_code).value) or "S/C"
            description = desc_clean
        else:
            code, description = _split_code_and_description(desc_raw_str)

        unit = _clean_cell_text(ws.cell(r, c_unit).value) or "und"
        qty = _to_float(ws.cell(r, c_qty).value, 0.0)
        pu = _to_float(ws.cell(r, c_pu).value, 0.0)
        tot = _to_float(ws.cell(r, c_tot).value, round(qty * pu, 2)) if c_tot else round(qty * pu, 2)

        items.append(
            BudgetItem(
                item_no=item_no,
                code=code,
                description=description,
                unit=unit,
                quantity=qty,
                unit_price=pu,
                total_price=tot,
                chapter=current_chapter,
            )
        )

    if not items:
        raise ValueError("El archivo Excel no contiene partidas numéricas válidas.")

    # Check if the uploaded workbook also includes a measurement template sheet
    template_path_str: Optional[str] = None
    for sname in wb.sheetnames:
        ws_t = wb[sname]
        a2 = _clean_cell_text(ws_t["A2"].value).upper()
        if "HOJA DE MEDICIONES" in a2:
            template_path_str = str(xlsx_path)
            break

    pid = project_id or re.sub(r"[^a-z0-9_]+", "_", xlsx_path.stem.lower()).strip("_")[:40] or "obra_cargada"
    logger.info("Parsed Excel budget '%s' (%d items, template=%s)", pid, len(items), bool(template_path_str))
    return ProjectConfig(
        project_id=pid,
        obra=obra or xlsx_path.stem,
        contratista=contratista,
        rif=rif,
        contratante=contratante,
        ubicacion=ubicacion,
        items=items,
        template_path=template_path_str,
    )
