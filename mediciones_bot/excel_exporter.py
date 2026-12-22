"""Excel exporter cloning the official Valuacion y Mediciones workbook format."""

from copy import copy, deepcopy
from datetime import datetime
import io
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import openpyxl
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Alignment, Border, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

from mediciones_bot.default_budget import ensure_base_measurement_template
from mediciones_bot.models import BudgetItem, MeasurementEntry, ProjectConfig

FILL_DISC = PatternFill("solid", fgColor="FEE2E2")
MOLD_TEMP_NAME = "__MOLD_MEDICION__"


def _build_excel_total_formula(row_idx: int, ent: MeasurementEntry) -> str:
    """Build exact Excel formula in column S matching the entry's dimensions and formula_kind."""
    has_n = abs(ent.cantidad_n - 1.0) > 1e-6
    n_mult = f"D{row_idx}*" if has_n else ""

    dims_cells: List[str] = []
    if ent.largo is not None and ent.largo > 0:
        dims_cells.append(f"E{row_idx}")
    if ent.alto is not None and ent.alto > 0:
        dims_cells.append(f"F{row_idx}")
    if ent.ancho is not None and ent.ancho > 0:
        dims_cells.append(f"G{row_idx}")
    if ent.otro is not None and ent.otro > 0:
        dims_cells.append(f"I{row_idx}")

    if ent.formula_kind == "triangle" and len(dims_cells) >= 2:
        return f"=ROUND({n_mult}({dims_cells[0]}*{dims_cells[1]})/2,2)"
    if ent.formula_kind == "frame" and len(dims_cells) >= 2:
        h_ref = f"F{row_idx}" if ent.alto is not None else dims_cells[0]
        a_ref = f"G{row_idx}" if ent.ancho is not None else dims_cells[1]
        return f"=ROUND({n_mult}((2*{h_ref})+{a_ref}),2)"
    if dims_cells:
        return f"=ROUND({n_mult}{'*'.join(dims_cells)},2)"
    return f"=ROUND(D{row_idx},2)"


def _copy_cell_style(src: Any, dst: Any) -> None:
    """Copy font, fill, border, alignment, and number_format between cells."""
    if not src.has_style:
        return
    dst.font = copy(src.font)
    dst.fill = copy(src.fill)
    dst.border = copy(src.border)
    dst.alignment = copy(src.alignment)
    dst.number_format = src.number_format


def _snapshot_row_styles(ws: Worksheet, row_idx: int, min_col: int, max_col: int) -> Dict[int, Dict[str, Any]]:
    """Snapshot cell style attributes from a template row before clearing."""
    snap: Dict[int, Dict[str, Any]] = {}
    for c in range(min_col, max_col + 1):
        cell = ws.cell(row_idx, c)
        snap[c] = {
            "font": copy(cell.font) if cell.has_style else None,
            "fill": copy(cell.fill) if cell.has_style else None,
            "border": copy(cell.border) if cell.has_style else None,
            "alignment": copy(cell.alignment) if cell.has_style else None,
            "number_format": cell.number_format,
        }
    return snap


def _apply_row_styles(ws: Worksheet, row_idx: int, snap: Dict[int, Dict[str, Any]]) -> None:
    """Apply a previously snapshotted row style dictionary onto row_idx."""
    for c, st in snap.items():
        cell = ws.cell(row_idx, c)
        if st["font"] is not None:
            cell.font = copy(st["font"])
        if st["fill"] is not None:
            cell.fill = copy(st["fill"])
        if st["border"] is not None:
            cell.border = copy(st["border"])
        if st["alignment"] is not None:
            cell.alignment = copy(st["alignment"])
        if st["number_format"] is not None:
            cell.number_format = st["number_format"]


def _clear_rows_from(ws: Worksheet, start_row: int) -> None:
    """Safely unmerge and delete all rows from start_row through ws.max_row."""
    for rng in list(ws.merged_cells.ranges):
        if rng.max_row >= start_row:
            ws.unmerge_cells(str(rng))
    if ws.max_row >= start_row:
        ws.delete_rows(start_row, ws.max_row - start_row + 1)


def _clone_worksheet_with_images(wb: openpyxl.Workbook, src_ws: Worksheet, new_title: str) -> Worksheet:
    """Clone src_ws preserving embedded logos/images safely across openpyxl save."""
    raw_imgs: List[Tuple[bytes, int, int, Any]] = []
    for img in list(getattr(src_ws, "_images", [])):
        img_bytes = img._data()
        img.ref = io.BytesIO(img_bytes)
        raw_imgs.append((img_bytes, img.width, img.height, deepcopy(img.anchor)))

    dst_ws = wb.copy_worksheet(src_ws)
    dst_ws.title = new_title[:31]
    for img_bytes, width, height, anchor in raw_imgs:
        cloned = XLImage(io.BytesIO(img_bytes))
        cloned.width = width
        cloned.height = height
        cloned.anchor = anchor
        dst_ws.add_image(cloned)
    return dst_ws


def _safe_set_cell(ws: Worksheet, coord: str, value: Any) -> None:
    """Set a cell value only if the coordinate is not a non-anchor MergedCell."""
    cell = ws[coord]
    if not isinstance(cell, openpyxl.cell.cell.MergedCell):
        cell.value = value


def _populate_presupuesto_sheet(ws: Worksheet, project: ProjectConfig) -> Dict[int, int]:
    """Populate the official Presupuesto sheet (cols B..H) and return row index by item_no."""
    today_str = datetime.now().strftime("%d/%m/%Y")
    _safe_set_cell(ws, "B2", f"Obra: {project.obra}")
    _safe_set_cell(ws, "B3", f"Ubicación: {project.ubicacion}")
    contratante_line = f"Contratante: {project.contratante}"
    if project.contratista:
        contratante_line += f" | Contratista: {project.contratista}"
        if project.rif:
            contratante_line += f" ({project.rif})"
    _safe_set_cell(ws, "B4", contratante_line)
    _safe_set_cell(ws, "B5", f"Fecha: {today_str}")

    # Snapshot template styles before clearing old rows
    chap_row_ref = 10
    item_row_ref = 11 if ws.max_row >= 11 else 10
    sub_row_ref = next(
        (r for r in range(ws.max_row, 9, -1) if "subtotal" in str(ws.cell(r, 2).value or "").lower()),
        max(10, ws.max_row - 2),
    )
    chap_snap = _snapshot_row_styles(ws, chap_row_ref, 2, 8)
    item_snap = _snapshot_row_styles(ws, item_row_ref, 2, 8)
    sub_snap = _snapshot_row_styles(ws, sub_row_ref, 2, 8)
    iva_snap = _snapshot_row_styles(ws, min(ws.max_row, sub_row_ref + 1), 2, 8)
    tot_snap = _snapshot_row_styles(ws, min(ws.max_row, sub_row_ref + 2), 2, 8)

    _clear_rows_from(ws, 10)

    r = 10
    last_chap = ""
    budget_row_by_item: Dict[int, int] = {}
    for it in project.items:
        if it.chapter and it.chapter != last_chap:
            _apply_row_styles(ws, r, chap_snap)
            ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=8)
            ws.cell(r, 2, it.chapter)
            ws.row_dimensions[r].height = 24.0
            last_chap = it.chapter
            r += 1

        _apply_row_styles(ws, r, item_snap)
        ws.cell(r, 2, it.item_no)
        ws.cell(r, 3, it.code or "S/C")
        c_desc = ws.cell(r, 4, it.description)
        c_desc.alignment = Alignment(
            horizontal=c_desc.alignment.horizontal or "left",
            vertical="center",
            wrap_text=True,
        )
        ws.cell(r, 5, it.unit)
        c_qty = ws.cell(r, 6, it.quantity)
        c_qty.number_format = "#,##0.00"
        c_pu = ws.cell(r, 7, it.unit_price)
        c_pu.number_format = "#,##0.00"
        c_tot = ws.cell(r, 8, f"=ROUND(F{r}*G{r}, 2)")
        c_tot.number_format = "#,##0.00"

        line_count = max(1, (len(it.description or "") // 58) + 1)
        ws.row_dimensions[r].height = float(max(24, min(115, line_count * 15 + 6)))
        budget_row_by_item[it.item_no] = r
        r += 1

    last_item_row = max(10, r - 1)
    footer_specs = [
        (sub_snap, "Subtotal (USD):", f"=SUM(H10:H{last_item_row})"),
        (iva_snap, "IVA 16% (USD):", f"=ROUND(H{r}*(16/100), 2)"),
        (tot_snap, "Total Presupuesto (USD):", f"=H{r}+H{r + 1}"),
    ]
    for idx, (snap, label, formula) in enumerate(footer_specs):
        fr = r + idx
        _apply_row_styles(ws, fr, snap)
        ws.merge_cells(start_row=fr, start_column=2, end_row=fr, end_column=7)
        ws.cell(fr, 2, label)
        c_val = ws.cell(fr, 8, formula)
        c_val.number_format = "#,##0.00"
        ws.row_dimensions[fr].height = 22.0

    return budget_row_by_item


def _find_row_containing(ws: Worksheet, needle: str, default: int) -> int:
    low = needle.lower()
    for r in range(1, ws.max_row + 1):
        for c in range(1, ws.max_column + 1):
            val = str(ws.cell(r, c).value or "").lower()
            if low in val:
                return r
    return default


def _populate_item_measurement_sheet(
    ws: Worksheet,
    project: ProjectConfig,
    item: BudgetItem,
    entries: List[MeasurementEntry],
    budget_row: Optional[int],
) -> int:
    """Populate a cloned official HOJA DE MEDICIONES DE OBRA sheet and return total row index."""
    today_str = datetime.now().strftime("%d/%m/%Y")
    _safe_set_cell(ws, "D3", project.contratista)
    _safe_set_cell(ws, "D4", project.obra)
    _safe_set_cell(ws, "T4", today_str)
    _safe_set_cell(ws, "A5", f"Partida N° {item.item_no} ({item.code}) — {item.description}")
    ws.row_dimensions[5].height = float(max(22, min(60, ((len(item.description or "") // 110) + 1) * 15)))

    sum_ref_row = _find_row_containing(ws, "=SUM(", 17)
    sig_ref_row = _find_row_containing(ws, "INGENIERO RESIDENTE", sum_ref_row + 2)
    sample_data_row = 8 if ws.max_row >= 8 else 7

    data_snap = _snapshot_row_styles(ws, sample_data_row, 1, 21)
    tot_snap = _snapshot_row_styles(ws, sum_ref_row, 1, 21)
    sig_snaps = [
        _snapshot_row_styles(ws, sig_ref_row + offset, 1, 21)
        for offset in range(4)
        if sig_ref_row + offset <= ws.max_row
    ]

    _clear_rows_from(ws, 7)

    slot_count = max(10, len(entries))
    for i in range(slot_count):
        row_idx = 7 + i
        _apply_row_styles(ws, row_idx, data_snap)
        ws.merge_cells(start_row=row_idx, start_column=11, end_row=row_idx, end_column=18)

        # Normalize text vs numeric formats cleanly
        for text_col in (1, 2, 3, 11, 21):
            ws.cell(row_idx, text_col).number_format = "General"
        ws.cell(row_idx, 4).number_format = "#,##0.##"
        for num_col in (5, 6, 7, 9, 19):
            ws.cell(row_idx, num_col).number_format = "#,##0.00"

        if i < len(entries):
            ent = entries[i]
            if i == 0:
                ws.cell(row_idx, 1, item.item_no)
                ws.cell(row_idx, 3, f"=+Presupuesto!E{budget_row}" if budget_row else item.unit)
            c_ub = ws.cell(row_idx, 2, ent.ubicacion)
            c_ub.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

            ws.cell(row_idx, 4, ent.cantidad_n)
            if ent.largo is not None:
                ws.cell(row_idx, 5, ent.largo)
            if ent.alto is not None:
                ws.cell(row_idx, 6, ent.alto)
            if ent.ancho is not None:
                ws.cell(row_idx, 7, ent.ancho)
            if ent.otro is not None:
                ws.cell(row_idx, 9, ent.otro)
            c_op = ws.cell(row_idx, 11, ent.operacion)
            c_op.alignment = Alignment(horizontal="center", vertical="center")
            c_tot = ws.cell(row_idx, 19, _build_excel_total_formula(row_idx, ent))
            c_tot.number_format = "#,##0.00"
            obs_val = (ent.observaciones or "").strip()
            c_obs = ws.cell(row_idx, 21, obs_val or None)
            c_obs.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

            if ent.cantidad_n < 0:
                for col in range(1, 22):
                    ws.cell(row_idx, col).fill = FILL_DISC

            max_lines = max(1, (len(ent.ubicacion or "") // 24) + 1, (len(obs_val) // 28) + 1)
            ws.row_dimensions[row_idx].height = float(max(18, max_lines * 14))
        else:
            ws.row_dimensions[row_idx].height = 16.5

    total_row = 7 + slot_count
    _apply_row_styles(ws, total_row, tot_snap)
    ws.merge_cells(start_row=total_row, start_column=11, end_row=total_row, end_column=18)
    ws.merge_cells(start_row=total_row, start_column=20, end_row=total_row, end_column=21)
    c_sum = ws.cell(total_row, 19, f"=SUM(S7:S{total_row - 1})")
    c_sum.number_format = "#,##0.00"
    ws.row_dimensions[total_row].height = 18.0

    spacer_row = total_row + 1
    ws.merge_cells(start_row=spacer_row, start_column=1, end_row=spacer_row, end_column=21)
    ws.row_dimensions[spacer_row].height = 15.0

    sig_start = total_row + 2
    labels = ("NOMBRE Y APELLIDO:", "CEDULA:", "C.I.V:")
    for offset in range(4):
        sr = sig_start + offset
        if offset < len(sig_snaps):
            _apply_row_styles(ws, sr, sig_snaps[offset])
        if offset == 0:
            ws.merge_cells(start_row=sr, start_column=1, end_row=sr, end_column=11)
            ws.merge_cells(start_row=sr, start_column=12, end_row=sr, end_column=21)
            ws.cell(sr, 1, "INGENIERO RESIDENTE")
            ws.cell(sr, 12, "INGENIERO INSPECTOR")
        else:
            ws.merge_cells(start_row=sr, start_column=1, end_row=sr, end_column=2)
            ws.merge_cells(start_row=sr, start_column=12, end_row=sr, end_column=15)
            ws.cell(sr, 1, labels[offset - 1])
            ws.cell(sr, 12, labels[offset - 1])
        ws.row_dimensions[sr].height = 15.0

    return total_row


def _update_resumen_actividades(
    ws: Worksheet,
    measured_items: List[BudgetItem],
    total_rows_by_item: Dict[int, int],
    budget_row_by_item: Dict[int, int],
) -> None:
    """Update official RESUMEN ACTIVIDADES (cols A..E) linked to Presupuesto and item sheets."""
    row_snap = _snapshot_row_styles(ws, 6, 1, 5)
    sig_row_ref = _find_row_containing(ws, "INGENIERO RESIDENTE", 33)
    sig_snaps = [
        _snapshot_row_styles(ws, sig_row_ref + offset, 1, 5)
        for offset in range(4)
        if sig_row_ref + offset <= ws.max_row
    ]

    _clear_rows_from(ws, 6)

    slot_count = max(8, len(measured_items))
    for i in range(slot_count):
        r = 6 + i
        _apply_row_styles(ws, r, row_snap)
        ws.cell(r, 1).number_format = "General"
        ws.cell(r, 2).number_format = "General"
        ws.cell(r, 3).number_format = "General"
        ws.cell(r, 4).number_format = "General"
        ws.cell(r, 5).number_format = "#,##0.00"

        if i < len(measured_items):
            it = measured_items[i]
            sname = str(it.item_no)
            b_row = budget_row_by_item[it.item_no]
            tot_r = total_rows_by_item[it.item_no]
            ws.cell(r, 1, f"=+'{sname}'!A7")
            ws.cell(r, 2, f"=+Presupuesto!C{b_row}")
            c_desc = ws.cell(r, 3, f"=+Presupuesto!D{b_row}")
            c_desc.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
            ws.cell(r, 4, f"=+'{sname}'!C7")
            ws.cell(r, 5, f"=+'{sname}'!S{tot_r}")
            lines = max(1, (len(it.description or "") // 65) + 1)
            ws.row_dimensions[r].height = float(max(15, lines * 14))
        else:
            ws.row_dimensions[r].height = 15.0

    spacer = 6 + slot_count
    ws.row_dimensions[spacer].height = 15.0

    sig_start = spacer + 1
    labels = ("NOMBRE Y APELLIDO:", "CEDULA:", "C.I.V:")
    for offset in range(4):
        sr = sig_start + offset
        if offset < len(sig_snaps):
            _apply_row_styles(ws, sr, sig_snaps[offset])
        if offset == 0:
            ws.merge_cells(start_row=sr, start_column=1, end_row=sr, end_column=5)
            ws.cell(sr, 1, "INGENIERO RESIDENTE")
        else:
            ws.merge_cells(start_row=sr, start_column=1, end_row=sr, end_column=4)
            ws.cell(sr, 1, labels[offset - 1])
        ws.row_dimensions[sr].height = 15.8


def _update_relacion_obra(
    ws: Worksheet,
    project: ProjectConfig,
    measured_items: List[BudgetItem],
    total_rows_by_item: Dict[int, int],
    budget_row_by_item: Dict[int, int],
) -> None:
    """Update official RELACION DE OBRA sheet linked to Presupuesto and item sheets."""
    _safe_set_cell(ws, "D3", project.contratista)
    _safe_set_cell(ws, "D4", project.obra)

    row_snap = _snapshot_row_styles(ws, 9, 1, 13)
    sub_ref = _find_row_containing(ws, "SUB-TOTAL", 36)
    sub_snaps = [
        _snapshot_row_styles(ws, sub_ref + offset, 1, 13)
        for offset in range(3)
        if sub_ref + offset <= ws.max_row
    ]
    sig_ref = _find_row_containing(ws, "INGENIERO RESIDENTE", sub_ref + 3)
    sig_snaps = [
        _snapshot_row_styles(ws, sig_ref + offset, 1, 13)
        for offset in range(4)
        if sig_ref + offset <= ws.max_row
    ]

    _clear_rows_from(ws, 9)

    slot_count = max(10, len(measured_items))
    for i in range(slot_count):
        r = 9 + i
        _apply_row_styles(ws, r, row_snap)
        if i < len(measured_items):
            it = measured_items[i]
            sname = str(it.item_no)
            b_row = budget_row_by_item[it.item_no]
            tot_r = total_rows_by_item[it.item_no]
            ws.cell(r, 1, f"=+'{sname}'!A7")
            ws.cell(r, 2, f"=+'{sname}'!C7")
            ws.cell(r, 3, f"=+Presupuesto!G{b_row}")
            ws.cell(r, 4, f"=+'{sname}'!S{tot_r}")
            ws.cell(r, 5, f"=+D{r}*C{r}")
            ws.cell(r, 8, f"=+'{sname}'!S{tot_r}")
            ws.cell(r, 9, f"=+H{r}*C{r}")
            ws.cell(r, 10, f"=+F{r}+H{r}")
            ws.cell(r, 11, f"=+G{r}+I{r}")
            ws.cell(r, 12, f"=+D{r}-J{r}")
            ws.cell(r, 13, f"=+E{r}-K{r}")
        ws.row_dimensions[r].height = 15.0

    last_data_row = 9 + slot_count - 1
    sub_row = 9 + slot_count
    sum_cols = ("E", "G", "I", "K", "M")
    footer_titles = ("SUB-TOTAL", "I.V.A", "TOTAL")

    for offset, title in enumerate(footer_titles):
        fr = sub_row + offset
        if offset < len(sub_snaps):
            _apply_row_styles(ws, fr, sub_snaps[offset])
        ws.merge_cells(start_row=fr, start_column=1, end_row=fr, end_column=4)
        ws.cell(fr, 1, title)
        for col_ltr in sum_cols:
            c_idx = openpyxl.utils.column_index_from_string(col_ltr)
            if offset == 0:
                ws.cell(fr, c_idx, f"=SUM({col_ltr}9:{col_ltr}{last_data_row})")
            elif offset == 1:
                ws.cell(fr, c_idx, f"=ROUND({col_ltr}{sub_row}*(16/100),2)")
            else:
                ws.cell(fr, c_idx, f"={col_ltr}{sub_row}+{col_ltr}{sub_row + 1}")
        ws.row_dimensions[fr].height = 15.0

    sig_start = sub_row + 3
    labels = ("NOMBRE Y APELLIDO:", "CEDULA:", "C.I.V:")
    for offset in range(4):
        sr = sig_start + offset
        if offset < len(sig_snaps):
            _apply_row_styles(ws, sr, sig_snaps[offset])
        if offset == 0:
            ws.merge_cells(start_row=sr, start_column=1, end_row=sr, end_column=6)
            ws.merge_cells(start_row=sr, start_column=7, end_row=sr, end_column=12)
            ws.merge_cells(start_row=sr, start_column=13, end_row=sr + 1, end_column=13)
            ws.cell(sr, 1, "INGENIERO RESIDENTE")
            ws.cell(sr, 7, "INGENIERO INSPECTOR")
            ws.cell(sr, 13, "PAGINA")
        else:
            ws.merge_cells(start_row=sr, start_column=1, end_row=sr, end_column=2)
            ws.merge_cells(start_row=sr, start_column=7, end_row=sr, end_column=8)
            ws.cell(sr, 1, labels[offset - 1])
            ws.cell(sr, 7, labels[offset - 1])
            if offset == 2:
                ws.merge_cells(start_row=sr, start_column=13, end_row=sr + 1, end_column=13)
                ws.cell(sr, 13, 1)
        ws.row_dimensions[sr].height = 15.0


def _update_valuation_headers(wb: openpyxl.Workbook, project: ProjectConfig) -> None:
    """Populate contractor/obra metadata on valuation and photographic sheets and clear test placeholders."""
    today_str = datetime.now().strftime("%d/%m/%Y")
    if "ACTA DE INICIO" in wb.sheetnames:
        ws = wb["ACTA DE INICIO"]
        _safe_set_cell(ws, "A4", project.contratista)
        _safe_set_cell(ws, "B5", project.obra)
        _safe_set_cell(ws, "B6", project.ubicacion)
    if "CARATULA DE VALUACIONES" in wb.sheetnames:
        ws = wb["CARATULA DE VALUACIONES"]
        _safe_set_cell(ws, "D6", project.contratista)
        _safe_set_cell(ws, "D7", project.rif)
        _safe_set_cell(ws, "E12", project.obra)
    if "CONTROL FINANCIERO" in wb.sheetnames:
        ws = wb["CONTROL FINANCIERO"]
        _safe_set_cell(ws, "C6", project.contratista)
        _safe_set_cell(ws, "C9", project.obra)
    if "CUADRO DE CIERRE DE OBRA" in wb.sheetnames:
        ws = wb["CUADRO DE CIERRE DE OBRA"]
        _safe_set_cell(ws, "D3", project.contratista)
        _safe_set_cell(ws, "D4", project.obra)
        _safe_set_cell(ws, "M4", today_str)
    if "INFORME FOTOGRAFICO" in wb.sheetnames:
        ws = wb["INFORME FOTOGRAFICO"]
        _safe_set_cell(ws, "D3", project.contratista)
        _safe_set_cell(ws, "D4", project.obra)
        _safe_set_cell(ws, "S4", today_str)
        # Clear Ukatira placeholder test text if present
        for r_idx in (7, 8):
            if str(ws.cell(r_idx, 2).value or "").strip() in ("kjhfdshjfdfhjk", "rfrrfre"):
                ws.cell(r_idx, 1, None)
                ws.cell(r_idx, 2, None)


def _resolve_template_workbook(project: ProjectConfig) -> Path:
    """Resolve the official Valuacion y Mediciones template workbook path."""
    if project.template_path:
        cand = Path(project.template_path)
        if cand.exists() and cand.name != "base_mediciones.xlsx":
            return cand
    return ensure_base_measurement_template()


def export_measurements_workbook(
    project: ProjectConfig,
    measurements: List[MeasurementEntry],
    output_path: Path,
) -> Path:
    """Export complete official Valuacion & Mediciones workbook preserving logos, layout, and formulas."""
    if not project.items:
        raise ValueError("El proyecto no tiene partidas para exportar.")

    tpl_path = _resolve_template_workbook(project)
    wb = openpyxl.load_workbook(tpl_path)

    # Identify mold sheet ('18' in official template, or first sheet containing HOJA DE MEDICIONES)
    mold_src_name: Optional[str] = "18" if "18" in wb.sheetnames else None
    if mold_src_name is None:
        for sname in wb.sheetnames:
            a2 = str(wb[sname]["A2"].value or "").upper()
            if "HOJA DE MEDICIONES" in a2:
                mold_src_name = sname
                break
    if mold_src_name is None:
        raise ValueError(f"La plantilla '{tpl_path}' no contiene una hoja 'HOJA DE MEDICIONES DE OBRA'.")

    wb[mold_src_name].title = MOLD_TEMP_NAME
    mold_ws = wb[MOLD_TEMP_NAME]

    ws_pres = wb["Presupuesto"] if "Presupuesto" in wb.sheetnames else wb.active
    budget_row_by_item = _populate_presupuesto_sheet(ws_pres, project)

    grouped: Dict[int, List[MeasurementEntry]] = {}
    for ent in measurements:
        grouped.setdefault(ent.item_no, []).append(ent)

    measured_items: List[BudgetItem] = []
    total_rows_by_item: Dict[int, int] = {}
    created_item_sheets: List[str] = []

    for item_no in sorted(grouped.keys()):
        item_obj = project.get_item(item_no)
        if item_obj is None:
            continue
        sname = str(item_no)
        if sname in wb.sheetnames:
            del wb[sname]
        ws_item = _clone_worksheet_with_images(wb, mold_ws, sname)
        tot_r = _populate_item_measurement_sheet(
            ws_item,
            project,
            item_obj,
            grouped[item_no],
            budget_row_by_item.get(item_no),
        )
        measured_items.append(item_obj)
        total_rows_by_item[item_no] = tot_r
        created_item_sheets.append(sname)

    # Remove all old sample measurement sheets and the temporary mold
    keep_fixed = {
        "Presupuesto",
        "ACTA DE INICIO",
        "CARATULA DE VALUACIONES",
        "CONTROL FINANCIERO",
        "RELACION DE OBRA",
        "RESUMEN ACTIVIDADES",
        "CUADRO DE CIERRE DE OBRA",
        "INFORME FOTOGRAFICO",
        *created_item_sheets,
    }
    for sname in list(wb.sheetnames):
        if sname not in keep_fixed:
            del wb[sname]

    if "RESUMEN ACTIVIDADES" in wb.sheetnames:
        _update_resumen_actividades(wb["RESUMEN ACTIVIDADES"], measured_items, total_rows_by_item, budget_row_by_item)
    if "RELACION DE OBRA" in wb.sheetnames:
        _update_relacion_obra(wb["RELACION DE OBRA"], project, measured_items, total_rows_by_item, budget_row_by_item)
    _update_valuation_headers(wb, project)

    # Order sheets identically to the official template
    desired_order = [
        "Presupuesto",
        "ACTA DE INICIO",
        "CARATULA DE VALUACIONES",
        "CONTROL FINANCIERO",
        "RELACION DE OBRA",
        "RESUMEN ACTIVIDADES",
        *created_item_sheets,
        "CUADRO DE CIERRE DE OBRA",
        "INFORME FOTOGRAFICO",
    ]
    ordered_sheets = [wb[name] for name in desired_order if name in wb.sheetnames]
    for ws_extra in list(wb._sheets):
        if ws_extra not in ordered_sheets:
            ordered_sheets.append(ws_extra)
    wb._sheets = ordered_sheets

    output_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(output_path)
    return output_path
