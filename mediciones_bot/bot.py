"""Telegram bot handler for voice-narrated construction measurements and Excel export."""

import asyncio
from datetime import datetime
import html
from pathlib import Path
import re
from typing import Dict, List, Optional, Tuple
import uuid
from telegram import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    Update,
)
from telegram.error import BadRequest
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from mediciones_bot.budget_parser import parse_budget_workbook
from mediciones_bot.config import (
    ADMIN_USER_IDS,
    AUDIO_DIR,
    AUTHORIZED_USER_IDS,
    BOT_TOKEN,
    DEEPSEEK_API_KEY,
    EXPORTS_DIR,
    GEMINI_API_KEY,
    UPLOADS_DIR,
    WHISPER_API_KEY,
    logger,
)
from mediciones_bot.database import (
    add_measurements,
    delete_last_measurement,
    delete_pending_draft,
    get_active_project,
    get_inspector_selected_item,
    get_item_accumulated,
    init_db,
    list_inspectors_summary,
    list_measurements_for_project,
    load_pending_draft,
    register_inspector,
    save_pending_draft,
    save_project,
    set_inspector_selected_item,
)
from mediciones_bot.excel_exporter import export_measurements_workbook
from mediciones_bot.models import BudgetItem, MeasurementEntry, ProjectConfig, VoiceExtractionResult
from mediciones_bot.voice_extractor import (
    apply_measurement_override,
    extract_measurements_from_audio,
    extract_measurements_from_text,
    get_unit_guidance,
)

BTN_EXPLORAR = "📖 Explorar Presupuesto"
BTN_RESUMEN = "📊 Ver Resumen"
BTN_EXCEL = "📥 Descargar Excel"
BTN_BUSCAR = "🔍 Buscar Partida"
BTN_MIS_MED = "👤 Mis Mediciones"
BTN_CARGAR = "📂 Cargar Presupuesto"
BTN_DESHACER = "↩️ Deshacer Última"
BTN_AYUDA = "ℹ️ Ayuda"
CHAPS_PER_PAGE = 8
ITEMS_PER_PAGE = 7


def _is_authorized(user_id: Optional[int]) -> bool:
    if not AUTHORIZED_USER_IDS:
        return True
    return user_id is not None and user_id in AUTHORIZED_USER_IDS


def _is_admin(user_id: Optional[int]) -> bool:
    if not ADMIN_USER_IDS:
        return True
    return user_id is not None and user_id in ADMIN_USER_IDS


def _touch_inspector(user: object) -> Tuple[int, str]:
    """Register or refresh an inspector record in SQLite and return (user_id, display_name)."""
    if user is None:
        return 0, "Inspector"
    uid = int(getattr(user, "id", 0) or 0)
    first = str(getattr(user, "first_name", "") or "").strip()
    last = str(getattr(user, "last_name", "") or "").strip()
    uname = str(getattr(user, "username", "") or "").strip()
    full_name = " ".join(p for p in (first, last) if p) or uname or f"Inspector {uid}"
    register_inspector(uid, full_name, uname)
    return uid, full_name


def _main_keyboard() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        [
            [KeyboardButton(BTN_EXPLORAR), KeyboardButton(BTN_BUSCAR)],
            [KeyboardButton(BTN_RESUMEN), KeyboardButton(BTN_EXCEL)],
            [KeyboardButton(BTN_MIS_MED), KeyboardButton(BTN_DESHACER)],
            [KeyboardButton(BTN_CARGAR), KeyboardButton(BTN_AYUDA)],
        ],
        resize_keyboard=True,
        is_persistent=True,
    )


def _group_chapters(proj: ProjectConfig) -> List[Tuple[str, List[BudgetItem]]]:
    """Group budget items preserving chapter order."""
    ordered: List[Tuple[str, List[BudgetItem]]] = []
    idx_by_name: Dict[str, int] = {}
    for it in proj.items:
        ch_name = (it.chapter or "").strip() or "Partidas del Presupuesto"
        if ch_name not in idx_by_name:
            idx_by_name[ch_name] = len(ordered)
            ordered.append((ch_name, []))
        ordered[idx_by_name[ch_name]][1].append(it)
    return ordered


def _get_valid_selected_item_no(
    proj: ProjectConfig,
    context: ContextTypes.DEFAULT_TYPE,
    user_id: Optional[int] = None,
) -> Optional[int]:
    """Return active user-selected item_no (memory or persisted SQLite) if valid in proj."""
    raw = context.user_data.get("selected_item_no")
    if raw is None and user_id:
        raw = get_inspector_selected_item(user_id)
        if raw is not None:
            context.user_data["selected_item_no"] = raw
    if isinstance(raw, int) and proj.get_item(raw) is not None:
        return raw
    context.user_data.pop("selected_item_no", None)
    if user_id and raw is not None:
        set_inspector_selected_item(user_id, None)
    return None


def _set_selected_item_no(
    context: ContextTypes.DEFAULT_TYPE,
    user_id: int,
    item_no: Optional[int],
) -> None:
    """Store or clear active budget item per inspector in both memory and SQLite."""
    if item_no is None:
        context.user_data.pop("selected_item_no", None)
    else:
        context.user_data["selected_item_no"] = item_no
    if user_id:
        set_inspector_selected_item(user_id, item_no)


def _render_chapters_view(
    proj: ProjectConfig,
    selected_item_no: Optional[int],
    page: int = 0,
) -> Tuple[str, InlineKeyboardMarkup]:
    """Build text and inline keyboard to browse budget chapters."""
    chapters = _group_chapters(proj)
    total_pages = max(1, (len(chapters) + CHAPS_PER_PAGE - 1) // CHAPS_PER_PAGE)
    safe_page = max(0, min(page, total_pages - 1))
    start = safe_page * CHAPS_PER_PAGE
    chunk = chapters[start : start + CHAPS_PER_PAGE]

    lines = [
        f"📖 <b>EXPLORADOR DE PRESUPUESTO</b>",
        f"🏗️ <i>{html.escape(proj.obra[:100])}</i>",
        f"📋 <code>{len(proj.items)}</code> partidas en <code>{len(chapters)}</code> capítulos (Pág. {safe_page + 1}/{total_pages})",
    ]
    if selected_item_no is not None:
        sel = proj.get_item(selected_item_no)
        if sel:
            lines.append(
                f"\n📌 <b>Partida activa:</b> <code>#{sel.item_no}</code> ({html.escape(sel.unit)}) — "
                f"<i>{html.escape(sel.description[:70])}</i>"
            )
    lines.append("\nToca un capítulo para ver sus partidas y seleccionar una:")

    buttons: List[List[InlineKeyboardButton]] = []
    for offset, (ch_name, ch_items) in enumerate(chunk):
        ch_idx = start + offset
        label_short = ch_name[:42] + ("…" if len(ch_name) > 42 else "")
        buttons.append(
            [InlineKeyboardButton(f"📂 {label_short} ({len(ch_items)})", callback_data=f"bud:chap:{ch_idx}:0")]
        )

    nav_row: List[InlineKeyboardButton] = []
    if safe_page > 0:
        nav_row.append(InlineKeyboardButton("⬅️ Ant.", callback_data=f"bud:chaps:{safe_page - 1}"))
    if safe_page + 1 < total_pages:
        nav_row.append(InlineKeyboardButton("➡️ Sig.", callback_data=f"bud:chaps:{safe_page + 1}"))
    if nav_row:
        buttons.append(nav_row)

    actions_row = [
        InlineKeyboardButton("📄 Ver Todas", callback_data="bud:all:0"),
        InlineKeyboardButton("🔍 Buscar", callback_data="bud:search"),
    ]
    buttons.append(actions_row)
    if selected_item_no is not None:
        buttons.append([InlineKeyboardButton("🔓 Quitar Partida Activa", callback_data="bud:clear")])

    return "\n".join(lines), InlineKeyboardMarkup(buttons)


def _render_items_page_view(
    proj: ProjectConfig,
    items: List[BudgetItem],
    title: str,
    page: int,
    page_cb_prefix: str,
) -> Tuple[str, InlineKeyboardMarkup]:
    """Build paginated list of budget items with tappable selection buttons."""
    total_pages = max(1, (len(items) + ITEMS_PER_PAGE - 1) // ITEMS_PER_PAGE)
    safe_page = max(0, min(page, total_pages - 1))
    start = safe_page * ITEMS_PER_PAGE
    chunk = items[start : start + ITEMS_PER_PAGE]

    lines = [
        f"📂 <b>{html.escape(title[:90])}</b>",
        f"📋 Partidas {start + 1}–{start + len(chunk)} de {len(items)} (Pág. {safe_page + 1}/{total_pages})",
        "",
    ]
    buttons: List[List[InlineKeyboardButton]] = []
    for it in chunk:
        acc = get_item_accumulated(proj.project_id, it.item_no)
        desc_line = it.description[:85] + ("…" if len(it.description) > 85 else "")
        lines.append(
            f"• <b>#{it.item_no}</b> (<code>{html.escape(it.unit)}</code>) "
            f"[Presup: <code>{it.quantity:,.2f}</code> | Med: <code>{acc:,.2f}</code>]\n"
            f"  <i>{html.escape(desc_line)}</i>"
        )
        btn_desc = it.description[:34] + ("…" if len(it.description) > 34 else "")
        buttons.append(
            [InlineKeyboardButton(f"📌 #{it.item_no} · {btn_desc} ({it.unit})", callback_data=f"bud:pick:{it.item_no}")]
        )

    nav_row: List[InlineKeyboardButton] = []
    if safe_page > 0:
        nav_row.append(InlineKeyboardButton("⬅️ Ant.", callback_data=f"{page_cb_prefix}:{safe_page - 1}"))
    if safe_page + 1 < total_pages:
        nav_row.append(InlineKeyboardButton("➡️ Sig.", callback_data=f"{page_cb_prefix}:{safe_page + 1}"))
    if nav_row:
        buttons.append(nav_row)

    buttons.append(
        [
            InlineKeyboardButton("⬅️ Capítulos", callback_data="bud:chaps:0"),
            InlineKeyboardButton("🔍 Buscar", callback_data="bud:search"),
        ]
    )
    return "\n".join(lines)[:4000], InlineKeyboardMarkup(buttons)


def _render_selected_item_view(proj: ProjectConfig, item_no: int) -> Tuple[str, InlineKeyboardMarkup]:
    """Build detail card confirming an item was selected for upcoming voice/text measurements."""
    it = proj.get_item(item_no)
    if it is None:
        raise ValueError(f"Partida #{item_no} no encontrada en el presupuesto activo.")
    acc = get_item_accumulated(proj.project_id, it.item_no)
    saldo = round(it.quantity - acc, 2)
    guidance = get_unit_guidance(it.unit, it.description)
    msg = (
        f"📌 <b>PARTIDA ACTIVA SELECCIONADA: #{it.item_no}</b>\n"
        f"🏷️ <b>Código:</b> <code>{html.escape(it.code or 'S/C')}</code> | <b>Und:</b> <code>{html.escape(it.unit)}</code>\n"
        f"📂 <b>Capítulo:</b> <i>{html.escape(it.chapter or 'General')}</i>\n\n"
        f"📝 {html.escape(it.description)}\n\n"
        f"• <b>Presupuestado:</b> <code>{it.quantity:,.2f} {html.escape(it.unit)}</code>\n"
        f"• <b>Medido acumulado:</b> <code>{acc:,.2f} {html.escape(it.unit)}</code>\n"
        f"• <b>Saldo disponible:</b> <code>{saldo:,.2f} {html.escape(it.unit)}</code>\n\n"
        f"{guidance}\n"
        f"🎙️ <i>Envía tu nota de voz o texto (no hace falta repetir el N° de partida).</i>"
    )
    kb = InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("📖 Cambiar Partida", callback_data="bud:chaps:0"),
                InlineKeyboardButton("🔓 Quitar Fija", callback_data="bud:clear"),
            ]
        ]
    )
    return msg, kb


def _audio_engine_status() -> str:
    if GEMINI_API_KEY and "your_" not in GEMINI_API_KEY.lower():
        return "Gemini Audio Directo ✅"
    if WHISPER_API_KEY and DEEPSEEK_API_KEY:
        return "Whisper API + DeepSeek ✅"
    return "⚠️ Falta GEMINI_API_KEY (o WHISPER_API_KEY + DEEPSEEK_API_KEY) en .env para audios; modo texto activo"


def _format_draft_preview(project: ProjectConfig, extraction: VoiceExtractionResult) -> str:
    lines: List[str] = ["🎙️ <b>MEDICIÓN DETECTADA (PENDIENTE DE CONFIRMAR)</b>", ""]
    if extraction.transcript:
        lines.append(f"🗣️ <i>\"{html.escape(extraction.transcript[:500])}\"</i>")
        lines.append("")

    for idx, ent in enumerate(extraction.entries, 1):
        it = project.get_item(ent.item_no)
        desc = it.description[:95] if it else "Partida no encontrada"
        budget_qty = it.quantity if it else 0.0
        prev_acc = get_item_accumulated(project.project_id, ent.item_no)
        new_acc = round(prev_acc + ent.total_calc, 2)
        over_warn = " ⚠️ <b>(SUPERA PRESUPUESTO)</b>" if budget_qty > 0 and new_acc > budget_qty else ""

        lines.append(f"<b>{idx}. Partida #{ent.item_no}</b> ({html.escape(ent.unidad)}) — {html.escape(desc)}")
        lines.append(f"   📍 <b>Ubicación:</b> {html.escape(ent.ubicacion)}")
        lines.append(f"   📐 <b>Operación:</b> <code>{html.escape(ent.operacion)}</code> = <b>{ent.total_calc:.2f} {html.escape(ent.unidad)}</b>")
        if budget_qty > 0:
            lines.append(f"   📊 <b>Acumulado:</b> <code>{new_acc:.2f} / {budget_qty:.2f} {html.escape(ent.unidad)}</code>{over_warn}")
        if ent.observaciones:
            lines.append(f"   📝 <i>Obs: {html.escape(ent.observaciones)}</i>")
        lines.append("")

    if extraction.warnings:
        lines.append("⚠️ <b>Avisos:</b> " + html.escape(" | ".join(extraction.warnings)))
    return "\n".join(lines).strip()


def _draft_keyboard(draft_id: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("✅ Guardar Medición", callback_data=f"med:save:{draft_id}"),
                InlineKeyboardButton("✏️ Corregir", callback_data=f"med:edit:{draft_id}"),
            ],
            [InlineKeyboardButton("❌ Descartar", callback_data=f"med:cancel:{draft_id}")],
        ]
    )


async def cmd_explorar(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Open interactive budget explorer grouped by chapters."""
    if not update.message:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text(f"⛔ Usuario <code>{uid}</code> no autorizado.", parse_mode="HTML")
        return
    proj = get_active_project()
    sel = _get_valid_selected_item_no(proj, context, uid)
    text_msg, kb = _render_chapters_view(proj, sel, page=0)
    await update.message.reply_text(text_msg, parse_mode="HTML", reply_markup=kb)


async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Send welcome card with active project and audio status."""
    if not update.message:
        return
    uid, uname = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text(f"⛔ Usuario <code>{uid}</code> no autorizado.", parse_mode="HTML")
        return

    proj = get_active_project()
    meas = list_measurements_for_project(proj.project_id)
    my_meas = [m for m in meas if m.user_id == uid]
    msg = (
        f"📐 <b>Bot de Mediciones de Obra por Voz</b>\n"
        f"👷 Inspector: <b>{html.escape(uname)}</b>\n\n"
        f"🏗️ <b>Obra activa:</b> {html.escape(proj.obra[:120])}\n"
        f"📋 <b>Partidas cargadas:</b> <code>{len(proj.items)}</code>\n"
        f"📝 <b>Mediciones guardadas:</b> <code>{len(meas)}</code> (tuyas: <code>{len(my_meas)}</code>)\n"
        f"🎙️ <b>Motor de voz:</b> {html.escape(_audio_engine_status())}\n\n"
        f"<b>Cómo usarlo:</b>\n"
        f"1. Pulsa <b>📖 Explorar Presupuesto</b> (o <b>🔍 Buscar Partida</b>) para elegir una partida antes de dictar.\n"
        f"2. Envía una <b>nota de voz</b> o texto con la ubicación y medidas.\n"
        f"3. Revisa la tarjeta, corrige si hace falta y pulsa <b>✅ Guardar Medición</b>.\n"
        f"4. Pulsa <b>📥 Descargar Excel</b> para generar la planilla consolidada de todos los inspectores."
    )
    await update.message.reply_text(msg, parse_mode="HTML", reply_markup=_main_keyboard())


async def cmd_resumen(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Show current accumulated measurements grouped by budget item and by inspector."""
    if not update.message:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text(f"⛔ Usuario <code>{uid}</code> no autorizado.", parse_mode="HTML")
        return
    proj = get_active_project()
    meas = list_measurements_for_project(proj.project_id)
    if not meas:
        await update.message.reply_text(
            f"ℹ️ Aún no hay mediciones guardadas para <b>{html.escape(proj.obra[:80])}</b>.\n"
            "Envía una nota de voz o un mensaje de texto para registrar la primera.",
            parse_mode="HTML",
            reply_markup=_main_keyboard(),
        )
        return

    by_item: Dict[int, Tuple[int, float]] = {}
    by_user: Dict[str, int] = {}
    for m in meas:
        cnt, tot = by_item.get(m.item_no, (0, 0.0))
        by_item[m.item_no] = (cnt + 1, round(tot + m.total_calc, 2))
        insp_label = m.user_name or (f"Inspector {m.user_id}" if m.user_id else "Sin nombre")
        by_user[insp_label] = by_user.get(insp_label, 0) + 1

    lines = [f"📊 <b>RESUMEN CONSOLIDADO ({len(meas)} registros)</b>", ""]
    for item_no in sorted(by_item.keys()):
        cnt, tot = by_item[item_no]
        it = proj.get_item(item_no)
        unit = it.unit if it else "und"
        qty_p = it.quantity if it else 0.0
        desc = (it.description[:55] + "…") if it and len(it.description) > 55 else (it.description if it else "")
        pct = f" ({(tot / qty_p * 100):.1f}%)" if qty_p > 0 else ""
        lines.append(
            f"• <b>Partida #{item_no}</b> ({cnt} med.): <code>{tot:.2f} / {qty_p:.2f} {html.escape(unit)}</code>{pct}\n"
            f"  <i>{html.escape(desc)}</i>"
        )

    lines.append("")
    lines.append("👷 <b>Por inspector:</b>")
    for insp, cnt in sorted(by_user.items(), key=lambda kv: (-kv[1], kv[0])):
        lines.append(f"• {html.escape(insp)}: <code>{cnt}</code> med.")
    await update.message.reply_text("\n".join(lines)[:4000], parse_mode="HTML", reply_markup=_main_keyboard())


async def cmd_mis_mediciones(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Show only the calling inspector's saved measurements on the active project."""
    if not update.message:
        return
    uid, uname = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text(f"⛔ Usuario <code>{uid}</code> no autorizado.", parse_mode="HTML")
        return
    proj = get_active_project()
    mine = list_measurements_for_project(proj.project_id, user_id=uid)
    if not mine:
        await update.message.reply_text(
            f"ℹ️ Aún no tienes mediciones guardadas, <b>{html.escape(uname)}</b>.",
            parse_mode="HTML",
            reply_markup=_main_keyboard(),
        )
        return
    lines = [f"👤 <b>MIS MEDICIONES ({html.escape(uname)} — {len(mine)} registros)</b>", ""]
    for m in mine[-25:]:
        lines.append(
            f"• <b>#{m.item_no}</b> · {html.escape(m.ubicacion[:50])}: "
            f"<code>{m.total_calc:.2f} {html.escape(m.unidad)}</code>"
        )
    if len(mine) > 25:
        lines.append(f"\n<i>Mostrando las últimas 25 de {len(mine)} mediciones.</i>")
    await update.message.reply_text("\n".join(lines)[:4000], parse_mode="HTML", reply_markup=_main_keyboard())


async def cmd_inspectores(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """List all registered inspectors active on the current project."""
    if not update.message:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text(f"⛔ Usuario <code>{uid}</code> no autorizado.", parse_mode="HTML")
        return
    proj = get_active_project()
    rows = list_inspectors_summary(proj.project_id)
    if not rows:
        await update.message.reply_text("ℹ️ Aún no hay inspectores registrados.")
        return
    lines = [f"👷 <b>INSPECTORES REGISTRADOS ({len(rows)})</b>", ""]
    for r in rows:
        sel = f" | Partida fija: #{r['selected_item_no']}" if r["selected_item_no"] else ""
        lines.append(
            f"• <b>{html.escape(str(r['full_name']))}</b> (<code>{r['user_id']}</code>)\n"
            f"  Mediciones: <code>{r['meas_count']}</code>{sel} · Últ. vez: <i>{r['last_seen_at']}</i>"
        )
    await update.message.reply_text("\n".join(lines)[:4000], parse_mode="HTML", reply_markup=_main_keyboard())


async def cmd_export_excel(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Export active project budget, summary, and measurement sheets to .xlsx."""
    if not update.message:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text(f"⛔ Usuario <code>{uid}</code> no autorizado.", parse_mode="HTML")
        return
    proj = get_active_project()
    meas = list_measurements_for_project(proj.project_id)
    inspectors_count = len({m.user_id for m in meas if m.user_id})
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    out_path = EXPORTS_DIR / f"Mediciones_{proj.project_id}_{uid}_{stamp}_{uuid.uuid4().hex[:4]}.xlsx"

    try:
        await asyncio.to_thread(export_measurements_workbook, proj, meas, out_path)
        with out_path.open("rb") as f_xl:
            await update.message.reply_document(
                document=f_xl,
                filename=f"Mediciones_{proj.project_id}_{datetime.now().strftime('%d_%m_%Y')}.xlsx",
                caption=(
                    f"📊 Planilla de Mediciones consolidada\n"
                    f"• Partidas en presupuesto: {len(proj.items)}\n"
                    f"• Mediciones incluidas: {len(meas)}\n"
                    f"• Inspectores aportando datos: {inspectors_count}"
                ),
                reply_markup=_main_keyboard(),
            )
    except Exception as exc:
        logger.error("Error exportando Excel de mediciones: %s", exc, exc_info=True)
        await update.message.reply_text(f"❌ Error al generar el Excel: {exc}")


async def _handle_search_items(update: Update, query_str: str) -> None:
    if not update.message:
        return
    proj = get_active_project()
    q = query_str.strip()
    if q.isdigit():
        it = proj.get_item(int(q))
        if not it:
            await update.message.reply_text(f"⚠️ No existe la Partida #{q} en el presupuesto activo.")
            return
        acc = get_item_accumulated(proj.project_id, it.item_no)
        kb = InlineKeyboardMarkup(
            [
                [InlineKeyboardButton(f"📌 Seleccionar Partida #{it.item_no}", callback_data=f"bud:pick:{it.item_no}")],
                [InlineKeyboardButton("📖 Explorar Capítulos", callback_data="bud:chaps:0")],
            ]
        )
        await update.message.reply_text(
            f"📌 <b>Partida #{it.item_no}</b> ({html.escape(it.code)})\n"
            f"{html.escape(it.description)}\n\n"
            f"• <b>Unidad:</b> <code>{html.escape(it.unit)}</code>\n"
            f"• <b>Presupuestado:</b> <code>{it.quantity:,.2f}</code>\n"
            f"• <b>Medido acumulado:</b> <code>{acc:,.2f}</code>",
            parse_mode="HTML",
            reply_markup=kb,
        )
        return

    toks = [t.lower() for t in re.findall(r"[a-záéíóúñ0-9]+", q) if len(t) >= 3]
    matches = [
        it for it in proj.items
        if all(t in it.description.lower() or t in it.chapter.lower() for t in toks)
    ][:8]
    if not matches:
        await update.message.reply_text(
            f"ℹ️ No encontré partidas con '{html.escape(q)}'.",
            parse_mode="HTML",
            reply_markup=InlineKeyboardMarkup([[InlineKeyboardButton("📖 Explorar Presupuesto", callback_data="bud:chaps:0")]]),
        )
        return
    lines = [f"🔍 <b>Partidas encontradas ({len(matches)}):</b>", ""]
    buttons: List[List[InlineKeyboardButton]] = []
    for it in matches:
        lines.append(f"• <b>#{it.item_no}</b> (<code>{html.escape(it.unit)}</code>): {html.escape(it.description[:95])}")
        btn_desc = it.description[:34] + ("…" if len(it.description) > 34 else "")
        buttons.append(
            [InlineKeyboardButton(f"📌 #{it.item_no} · {btn_desc} ({it.unit})", callback_data=f"bud:pick:{it.item_no}")]
        )
    buttons.append([InlineKeyboardButton("📖 Explorar Capítulos", callback_data="bud:chaps:0")])
    await update.message.reply_text("\n".join(lines), parse_mode="HTML", reply_markup=InlineKeyboardMarkup(buttons))


def _format_rejection_message(
    proj: ProjectConfig,
    extraction: VoiceExtractionResult,
    selected_no: Optional[int],
    is_audio: bool = False,
) -> Tuple[str, InlineKeyboardMarkup]:
    """Build actionable error card explaining missing dimensions/data for the unit."""
    warn_txt = "\n".join(f"• {html.escape(w)}" for w in extraction.warnings) if extraction.warnings else "• No detecté partidas ni medidas válidas."
    parts = ["⚠️ <b>MEDICIÓN INCOMPLETA O NO RECONOCIDA</b>", ""]
    if is_audio and extraction.transcript:
        parts.append(f"🗣️ <i>\"{html.escape(extraction.transcript[:300])}\"</i>")
        parts.append("")
    parts.append(warn_txt)
    if selected_no is not None:
        sel = proj.get_item(selected_no)
        if sel:
            parts.append("")
            parts.append(f"📌 <b>Partida activa #{sel.item_no} ({html.escape(sel.unit)}):</b>")
            parts.append(get_unit_guidance(sel.unit, sel.description))
    kb = InlineKeyboardMarkup([[InlineKeyboardButton("📖 Explorar Presupuesto", callback_data="bud:chaps:0")]])
    return "\n".join(parts), kb


async def handle_voice_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Download Telegram voice/audio note, extract measurements, and show confirmation card."""
    if not update.message:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text("⛔ Usuario no autorizado.")
        return

    media = update.message.voice or update.message.audio
    if media is None:
        return

    proj = get_active_project()
    selected_no = _get_valid_selected_item_no(proj, context, uid)
    status_msg = await update.message.reply_text("🎙️ Procesando nota de voz...")
    ext = ".ogg" if update.message.voice else ".mp3"
    mime = getattr(media, "mime_type", None) or ("audio/ogg" if update.message.voice else "audio/mpeg")
    tmp_path = AUDIO_DIR / f"voice_{uid}_{uuid.uuid4().hex[:8]}{ext}"

    try:
        tg_file = await media.get_file()
        await tg_file.download_to_drive(custom_path=str(tmp_path))
        extraction = await asyncio.to_thread(
            extract_measurements_from_audio,
            tmp_path,
            proj,
            mime,
            selected_no,
        )
        if not extraction.entries:
            err_msg, err_kb = _format_rejection_message(proj, extraction, selected_no, is_audio=True)
            await status_msg.edit_text(err_msg, parse_mode="HTML", reply_markup=err_kb)
            return

        draft_id = uuid.uuid4().hex[:10]
        chat_id = update.effective_chat.id if update.effective_chat else 0
        save_pending_draft(draft_id, proj.project_id, uid, chat_id, extraction)
        preview = _format_draft_preview(proj, extraction)
        await status_msg.edit_text(preview, parse_mode="HTML", reply_markup=_draft_keyboard(draft_id))
    except Exception as exc:
        logger.error("Error procesando audio de medición: %s", exc, exc_info=True)
        await status_msg.edit_text(f"❌ Error procesando nota de voz: {html.escape(str(exc))}", parse_mode="HTML")
    finally:
        tmp_path.unlink(missing_ok=True)


async def handle_document_upload(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Load a new project budget & optional measurement template from an uploaded .xlsx file."""
    if not update.message or not update.message.document:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text("⛔ Usuario no autorizado.")
        return
    if not _is_admin(uid):
        await update.message.reply_text("🔒 Solo el coordinador/administrador puede cambiar el presupuesto activo.")
        return

    doc = update.message.document
    fname = doc.file_name or "presupuesto.xlsx"
    if not fname.lower().endswith(".xlsx"):
        await update.message.reply_text("⚠️ Envía un archivo Excel `.xlsx` válido.", parse_mode="Markdown")
        return

    dest = UPLOADS_DIR / f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{Path(fname).name}"
    try:
        tg_file = await doc.get_file()
        await tg_file.download_to_drive(custom_path=str(dest))
        proj = await asyncio.to_thread(parse_budget_workbook, dest)
        save_project(proj, activate=True)
        _set_selected_item_no(context, uid, None)
        tpl_note = " (incluye plantilla de hoja de mediciones)" if proj.template_path else ""
        await update.message.reply_text(
            f"✅ <b>Presupuesto cargado y activado</b>{tpl_note}\n\n"
            f"🏗️ <b>Obra:</b> {html.escape(proj.obra[:120])}\n"
            f"📋 <b>Partidas indexadas:</b> <code>{len(proj.items)}</code>\n\n"
            "Ya puedes enviar notas de voz indicando el número o nombre de partida.",
            parse_mode="HTML",
            reply_markup=_main_keyboard(),
        )
    except Exception as exc:
        logger.error("Error cargando presupuesto Excel: %s", exc, exc_info=True)
        await update.message.reply_text(f"❌ No pude leer ese Excel de presupuesto: {exc}")


async def handle_text_message(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle menu buttons, draft edits, budget search, and text measurement entries."""
    if not update.message or not update.message.text:
        return
    uid, _ = _touch_inspector(update.effective_user)
    if not _is_authorized(uid):
        await update.message.reply_text("⛔ Usuario no autorizado.")
        return

    text = update.message.text.strip()
    proj = get_active_project()

    if text == BTN_EXPLORAR:
        await cmd_explorar(update, context)
        return
    if text == BTN_RESUMEN:
        await cmd_resumen(update, context)
        return
    if text == BTN_MIS_MED:
        await cmd_mis_mediciones(update, context)
        return
    if text == BTN_EXCEL:
        await cmd_export_excel(update, context)
        return
    if text == BTN_CARGAR:
        await update.message.reply_text(
            "📂 <b>Cargar Presupuesto / Plantilla</b>\n\n"
            "Adjunta y envía aquí el archivo Excel (`.xlsx`) del presupuesto de la obra. "
            "Si además trae una hoja `HOJA DE MEDICIONES DE OBRA`, la usaré como plantilla.",
            parse_mode="HTML",
        )
        return
    if text in (BTN_BUSCAR, "📋 Buscar Partida"):
        context.user_data["awaiting_search"] = True
        await update.message.reply_text(
            "🔍 Escribe el <b>número de partida</b> (ej. <code>37</code>) o una palabra clave (ej. <code>friso</code>).",
            parse_mode="HTML",
        )
        return
    if text == BTN_DESHACER:
        removed = delete_last_measurement(proj.project_id, user_id=uid)
        if removed:
            await update.message.reply_text(
                f"↩️ Eliminada última medición: <b>Partida #{removed.item_no}</b> · "
                f"{html.escape(removed.ubicacion)} (<code>{removed.total_calc:.2f} {html.escape(removed.unidad)}</code>).",
                parse_mode="HTML",
            )
        else:
            await update.message.reply_text("ℹ️ No tienes mediciones guardadas para deshacer en esta obra.")
        return
    if text == BTN_AYUDA:
        await cmd_start(update, context)
        return

    if context.user_data.pop("awaiting_search", False):
        await _handle_search_items(update, text)
        return

    pending_edit_draft = context.user_data.pop("awaiting_edit_draft", None)
    if pending_edit_draft:
        rec = load_pending_draft(pending_edit_draft)
        if rec:
            extraction: VoiceExtractionResult = rec["extraction"]  # type: ignore[assignment]
            try:
                updated_first = apply_measurement_override(extraction.entries[0], text, proj)
                extraction.entries[0] = updated_first
                save_pending_draft(pending_edit_draft, proj.project_id, uid, update.effective_chat.id, extraction)
                await update.message.reply_text(
                    _format_draft_preview(proj, extraction),
                    parse_mode="HTML",
                    reply_markup=_draft_keyboard(pending_edit_draft),
                )
                return
            except ValueError as val_exc:
                context.user_data["awaiting_edit_draft"] = pending_edit_draft
                await update.message.reply_text(f"⚠️ {html.escape(str(val_exc))}", parse_mode="HTML")
                return

    if text.lower().startswith("buscar "):
        await _handle_search_items(update, text[7:])
        return

    selected_no = _get_valid_selected_item_no(proj, context, uid)
    try:
        extraction = extract_measurements_from_text(text, proj, default_item_no=selected_no)
        if not extraction.entries:
            err_msg, err_kb = _format_rejection_message(proj, extraction, selected_no, is_audio=False)
            await update.message.reply_text(err_msg, parse_mode="HTML", reply_markup=err_kb)
            return
        draft_id = uuid.uuid4().hex[:10]
        chat_id = update.effective_chat.id if update.effective_chat else 0
        save_pending_draft(draft_id, proj.project_id, uid, chat_id, extraction)
        await update.message.reply_text(
            _format_draft_preview(proj, extraction),
            parse_mode="HTML",
            reply_markup=_draft_keyboard(draft_id),
        )
    except ValueError as val_exc:
        await update.message.reply_text(f"⚠️ {html.escape(str(val_exc))}", parse_mode="HTML")


async def _handle_budget_callback(query: object, parts: List[str], context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle interactive budget chapter/item browsing and active partida selection."""
    uid, _ = _touch_inspector(getattr(query, "from_user", None))
    if not _is_authorized(uid):
        await query.answer("⛔ Usuario no autorizado.", show_alert=True)  # type: ignore[attr-defined]
        return
    proj = get_active_project()
    sub = parts[1]

    try:
        if sub == "chaps":
            page = int(parts[2]) if len(parts) > 2 else 0
            sel = _get_valid_selected_item_no(proj, context, uid)
            txt, kb = _render_chapters_view(proj, sel, page=page)
            await query.answer()  # type: ignore[attr-defined]
            await query.edit_message_text(txt, parse_mode="HTML", reply_markup=kb)  # type: ignore[attr-defined]
            return

        if sub == "chap" and len(parts) >= 4:
            ch_idx = int(parts[2])
            page = int(parts[3])
            chapters = _group_chapters(proj)
            if ch_idx < 0 or ch_idx >= len(chapters):
                await query.answer("Capítulo no encontrado.", show_alert=True)  # type: ignore[attr-defined]
                return
            ch_name, ch_items = chapters[ch_idx]
            txt, kb = _render_items_page_view(proj, ch_items, ch_name, page, f"bud:chap:{ch_idx}")
            await query.answer()  # type: ignore[attr-defined]
            await query.edit_message_text(txt, parse_mode="HTML", reply_markup=kb)  # type: ignore[attr-defined]
            return

        if sub == "all":
            page = int(parts[2]) if len(parts) > 2 else 0
            txt, kb = _render_items_page_view(proj, proj.items, "Todas las Partidas", page, "bud:all")
            await query.answer()  # type: ignore[attr-defined]
            await query.edit_message_text(txt, parse_mode="HTML", reply_markup=kb)  # type: ignore[attr-defined]
            return

        if sub == "pick" and len(parts) >= 3:
            item_no = int(parts[2])
            if proj.get_item(item_no) is None:
                await query.answer("Partida no encontrada en la obra activa.", show_alert=True)  # type: ignore[attr-defined]
                return
            _set_selected_item_no(context, uid, item_no)
            txt, kb = _render_selected_item_view(proj, item_no)
            await query.answer(f"Partida #{item_no} seleccionada")  # type: ignore[attr-defined]
            await query.edit_message_text(txt, parse_mode="HTML", reply_markup=kb)  # type: ignore[attr-defined]
            return

        if sub == "clear":
            _set_selected_item_no(context, uid, None)
            txt, kb = _render_chapters_view(proj, None, page=0)
            await query.answer("Selección fija quitada")  # type: ignore[attr-defined]
            await query.edit_message_text(txt, parse_mode="HTML", reply_markup=kb)  # type: ignore[attr-defined]
            return

        if sub == "search":
            context.user_data["awaiting_search"] = True
            await query.answer()  # type: ignore[attr-defined]
            await query.message.reply_text(  # type: ignore[attr-defined]
                "🔍 Escribe el <b>número de partida</b> (ej. <code>37</code>) o una palabra clave (ej. <code>friso</code>).",
                parse_mode="HTML",
            )
            return
    except BadRequest as exc:
        if "message is not modified" not in str(exc).lower():
            raise


async def handle_callback_query(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Handle budget explorer callbacks and confirm/edit/discard buttons for drafts."""
    query = update.callback_query
    if not query or not query.data:
        return
    parts = query.data.split(":")
    if parts[0] == "bud" and len(parts) >= 2:
        await _handle_budget_callback(query, parts, context)
        return
    if len(parts) < 3 or parts[0] != "med":
        await query.answer()
        return

    action, draft_id = parts[1], parts[2]
    uid, uname = _touch_inspector(query.from_user)
    if not _is_authorized(uid):
        await query.answer("⛔ Usuario no autorizado.", show_alert=True)
        return
    rec = load_pending_draft(draft_id)
    if not rec:
        await query.answer("⏳ Este borrador ya expiró o fue procesado.", show_alert=True)
        return
    if int(rec["user_id"]) != uid:
        await query.answer("⛔ Solo el inspector que envió esta medición puede confirmarla o editarla.", show_alert=True)
        return

    proj = get_active_project()
    extraction: VoiceExtractionResult = rec["extraction"]  # type: ignore[assignment]

    if action == "cancel":
        delete_pending_draft(draft_id)
        await query.answer("Descartado")
        await query.edit_message_text("❌ Medición descartada.")
        return

    if action == "edit":
        context.user_data["awaiting_edit_draft"] = draft_id
        await query.answer()
        await query.message.reply_text(
            "✏️ Envía el ajuste en un mensaje, por ejemplo:\n"
            "<code>partida=37 ancho=4.35 alto=2.40 n=-2 ubicacion=Pared sala</code>",
            parse_mode="HTML",
        )
        return

    if action == "save":
        add_measurements(proj.project_id, uid, uname, extraction.entries)
        delete_pending_draft(draft_id)
        await query.answer("Medición guardada")
        saved_lines = [
            f"• <b>Partida #{e.item_no}</b> ({html.escape(e.ubicacion)}): <b>{e.total_calc:.2f} {html.escape(e.unidad)}</b>"
            for e in extraction.entries
        ]
        sel_no = _get_valid_selected_item_no(proj, context, uid)
        active_hint = (
            f"\n\n📌 Partida activa fija: <b>#{sel_no}</b> (puedes seguir enviando notas de voz para esta partida o cambiar abajo)."
            if sel_no is not None
            else "\n\nSigue enviando notas de voz o pulsa <b>📥 Descargar Excel</b> abajo."
        )
        kb = (
            InlineKeyboardMarkup(
                [
                    [
                        InlineKeyboardButton("📖 Cambiar Partida", callback_data="bud:chaps:0"),
                        InlineKeyboardButton("🔓 Quitar Fija", callback_data="bud:clear"),
                    ]
                ]
            )
            if sel_no is not None
            else None
        )
        await query.edit_message_text(
            "✅ <b>MEDICIÓN GUARDADA EN PLANILLA</b>\n\n"
            + "\n".join(saved_lines)
            + active_hint,
            parse_mode="HTML",
            reply_markup=kb,
        )


def build_application() -> Application:
    """Build and configure the Telegram Bot Application for Mediciones."""
    if not BOT_TOKEN:
        raise ValueError("Falta TELEGRAM_MEDICIONES_BOT_TOKEN en mediciones_bot/.env")
    init_db()
    app = Application.builder().token(BOT_TOKEN).build()
    app.add_handler(CommandHandler(["start", "menu", "ayuda"], cmd_start))
    app.add_handler(CommandHandler("presupuesto", cmd_explorar))
    app.add_handler(CommandHandler("resumen", cmd_resumen))
    app.add_handler(CommandHandler("mis_mediciones", cmd_mis_mediciones))
    app.add_handler(CommandHandler("inspectores", cmd_inspectores))
    app.add_handler(CommandHandler("excel", cmd_export_excel))
    app.add_handler(CallbackQueryHandler(handle_callback_query))
    app.add_handler(MessageHandler(filters.VOICE | filters.AUDIO, handle_voice_message))
    app.add_handler(MessageHandler(filters.Document.ALL, handle_document_upload))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_text_message))
    return app


def main() -> None:
    """Entry point for running the Mediciones Telegram Bot."""
    logger.info("Iniciando Bot de Mediciones de Obra...")
    app = build_application()
    app.run_polling(drop_pending_updates=True, bootstrap_retries=5)
