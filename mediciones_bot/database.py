"""SQLite persistence for projects, measurements, and pending voice drafts."""

from contextlib import contextmanager
from datetime import datetime
import json
from pathlib import Path
import sqlite3
from typing import Dict, Iterator, List, Optional

from mediciones_bot.config import DB_PATH, logger
from mediciones_bot.default_budget import get_default_project
from mediciones_bot.models import BudgetItem, MeasurementEntry, ProjectConfig, VoiceExtractionResult


@contextmanager
def get_db_session(db_path: Optional[Path] = None) -> Iterator[sqlite3.Connection]:
    """Yield a WAL-mode SQLite connection with automatic commit/rollback and close."""
    target = Path(db_path or DB_PATH)
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=15000")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Optional[Path] = None) -> None:
    """Create database tables if missing and seed default 27 de Febrero project if empty."""
    with get_db_session(db_path) as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS projects (
                project_id TEXT PRIMARY KEY,
                obra TEXT NOT NULL,
                contratista TEXT NOT NULL DEFAULT '',
                rif TEXT NOT NULL DEFAULT '',
                contratante TEXT NOT NULL DEFAULT '',
                ubicacion TEXT NOT NULL DEFAULT '',
                items_json TEXT NOT NULL,
                template_path TEXT,
                is_active INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS measurements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                user_name TEXT NOT NULL,
                item_no INTEGER NOT NULL,
                ubicacion TEXT NOT NULL,
                unidad TEXT NOT NULL,
                cantidad_n REAL NOT NULL DEFAULT 1.0,
                largo REAL,
                alto REAL,
                ancho REAL,
                otro REAL,
                formula_kind TEXT NOT NULL DEFAULT 'product',
                operacion TEXT NOT NULL DEFAULT '',
                total_calc REAL NOT NULL,
                observaciones TEXT NOT NULL DEFAULT '',
                transcript TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY(project_id) REFERENCES projects(project_id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS pending_drafts (
                draft_id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                user_id INTEGER NOT NULL,
                chat_id INTEGER NOT NULL,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS inspectors (
                user_id INTEGER PRIMARY KEY,
                full_name TEXT NOT NULL,
                username TEXT NOT NULL DEFAULT '',
                selected_item_no INTEGER,
                first_seen_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL
            );
            """
        )
        row = db.execute("SELECT COUNT(*) AS cnt FROM projects").fetchone()
        if row and int(row["cnt"]) == 0:
            default_proj = get_default_project()
            _upsert_project_conn(db, default_proj, activate=True)
            logger.info("Seeded default project '%s' with %d budget items.", default_proj.project_id, len(default_proj.items))


def _upsert_project_conn(db: sqlite3.Connection, project: ProjectConfig, activate: bool = True) -> None:
    if activate:
        db.execute("UPDATE projects SET is_active = 0")
    db.execute(
        """
        INSERT INTO projects (
            project_id, obra, contratista, rif, contratante, ubicacion,
            items_json, template_path, is_active, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(project_id) DO UPDATE SET
            obra = excluded.obra,
            contratista = excluded.contratista,
            rif = excluded.rif,
            contratante = excluded.contratante,
            ubicacion = excluded.ubicacion,
            items_json = excluded.items_json,
            template_path = excluded.template_path,
            is_active = excluded.is_active
        """,
        (
            project.project_id,
            project.obra,
            project.contratista,
            project.rif,
            project.contratante,
            project.ubicacion,
            json.dumps([it.model_dump() for it in project.items], ensure_ascii=False),
            project.template_path,
            1 if activate else 0,
            project.created_at,
        ),
    )


def save_project(project: ProjectConfig, activate: bool = True, db_path: Optional[Path] = None) -> None:
    """Persist or update a project budget and optionally make it the active project."""
    if not project.project_id or not project.items:
        raise ValueError("El proyecto debe tener project_id y al menos una partida.")
    init_db(db_path)
    with get_db_session(db_path) as db:
        _upsert_project_conn(db, project, activate=activate)


def _row_to_project(row: sqlite3.Row) -> ProjectConfig:
    items = [BudgetItem.model_validate(d) for d in json.loads(str(row["items_json"]))]
    return ProjectConfig(
        project_id=str(row["project_id"]),
        obra=str(row["obra"]),
        contratista=str(row["contratista"]),
        rif=str(row["rif"]),
        contratante=str(row["contratante"]),
        ubicacion=str(row["ubicacion"]),
        items=items,
        template_path=row["template_path"],
        created_at=str(row["created_at"]),
    )


def get_active_project(db_path: Optional[Path] = None) -> ProjectConfig:
    """Return the currently active project (seeding default if needed)."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        row = db.execute("SELECT * FROM projects WHERE is_active = 1 LIMIT 1").fetchone()
        if row is None:
            row = db.execute("SELECT * FROM projects ORDER BY created_at DESC LIMIT 1").fetchone()
        if row is None:
            raise RuntimeError("No hay proyectos disponibles en la base de datos.")
        return _row_to_project(row)


def list_projects(db_path: Optional[Path] = None) -> List[Dict[str, object]]:
    """List saved projects with item counts and active status."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        rows = db.execute("SELECT project_id, obra, items_json, is_active FROM projects ORDER BY is_active DESC, created_at DESC").fetchall()
        out: List[Dict[str, object]] = []
        for r in rows:
            cnt = len(json.loads(str(r["items_json"])))
            out.append(
                {
                    "project_id": str(r["project_id"]),
                    "obra": str(r["obra"]),
                    "item_count": cnt,
                    "is_active": bool(r["is_active"]),
                }
            )
        return out


def set_active_project(project_id: str, db_path: Optional[Path] = None) -> ProjectConfig:
    """Switch active project by project_id."""
    if not project_id:
        raise ValueError("project_id requerido")
    init_db(db_path)
    with get_db_session(db_path) as db:
        exists = db.execute("SELECT project_id FROM projects WHERE project_id = ?", (project_id,)).fetchone()
        if exists is None:
            raise ValueError(f"Proyecto no encontrado: {project_id}")
        db.execute("UPDATE projects SET is_active = 0")
        db.execute("UPDATE projects SET is_active = 1 WHERE project_id = ?", (project_id,))
    return get_active_project(db_path)


def add_measurements(
    project_id: str,
    user_id: int,
    user_name: str,
    entries: List[MeasurementEntry],
    db_path: Optional[Path] = None,
) -> List[int]:
    """Insert confirmed measurement entries for a project and return their new IDs."""
    if not project_id:
        raise ValueError("project_id requerido")
    if not entries:
        raise ValueError("No hay mediciones para guardar")
    init_db(db_path)
    inserted_ids: List[int] = []
    with get_db_session(db_path) as db:
        for ent in entries:
            cur = db.execute(
                """
                INSERT INTO measurements (
                    project_id, user_id, user_name, item_no, ubicacion, unidad,
                    cantidad_n, largo, alto, ancho, otro, formula_kind,
                    operacion, total_calc, observaciones, transcript, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    project_id,
                    int(user_id),
                    user_name,
                    int(ent.item_no),
                    ent.ubicacion,
                    ent.unidad,
                    float(ent.cantidad_n),
                    ent.largo,
                    ent.alto,
                    ent.ancho,
                    ent.otro,
                    ent.formula_kind,
                    ent.operacion,
                    float(ent.total_calc),
                    ent.observaciones,
                    ent.transcript,
                    ent.created_at,
                ),
            )
            inserted_ids.append(int(cur.lastrowid))
    return inserted_ids


def _row_to_measurement(r: sqlite3.Row) -> MeasurementEntry:
    return MeasurementEntry(
        entry_id=int(r["id"]),
        item_no=int(r["item_no"]),
        ubicacion=str(r["ubicacion"]),
        unidad=str(r["unidad"]),
        cantidad_n=float(r["cantidad_n"]),
        largo=r["largo"],
        alto=r["alto"],
        ancho=r["ancho"],
        otro=r["otro"],
        formula_kind=str(r["formula_kind"]),  # type: ignore[arg-type]
        operacion=str(r["operacion"]),
        total_calc=float(r["total_calc"]),
        observaciones=str(r["observaciones"]),
        transcript=str(r["transcript"]),
        user_id=int(r["user_id"]) if r["user_id"] is not None else None,
        user_name=str(r["user_name"] or ""),
        created_at=str(r["created_at"]),
    )


def list_measurements_for_project(
    project_id: str,
    item_no: Optional[int] = None,
    user_id: Optional[int] = None,
    db_path: Optional[Path] = None,
) -> List[MeasurementEntry]:
    """Return recorded measurements for project_id ordered by item_no then insertion id."""
    init_db(db_path)
    clauses = ["project_id = ?"]
    params: List[object] = [project_id]
    if item_no is not None:
        clauses.append("item_no = ?")
        params.append(int(item_no))
    if user_id is not None:
        clauses.append("user_id = ?")
        params.append(int(user_id))
    where_sql = " AND ".join(clauses)
    order_sql = "id ASC" if item_no is not None else "item_no ASC, id ASC"
    with get_db_session(db_path) as db:
        rows = db.execute(f"SELECT * FROM measurements WHERE {where_sql} ORDER BY {order_sql}", params).fetchall()
        return [_row_to_measurement(r) for r in rows]


def register_inspector(
    user_id: int,
    full_name: str,
    username: str = "",
    db_path: Optional[Path] = None,
) -> None:
    """Register or refresh an inspector profile for multi-user tracking."""
    if not user_id:
        return
    init_db(db_path)
    now_iso = datetime.now().isoformat(timespec="seconds")
    clean_name = (full_name or username or f"Inspector {user_id}").strip()[:80]
    with get_db_session(db_path) as db:
        db.execute(
            """
            INSERT INTO inspectors (user_id, full_name, username, first_seen_at, last_seen_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                full_name = excluded.full_name,
                username = excluded.username,
                last_seen_at = excluded.last_seen_at
            """,
            (int(user_id), clean_name, (username or "").strip()[:60], now_iso, now_iso),
        )


def set_inspector_selected_item(
    user_id: int,
    item_no: Optional[int],
    db_path: Optional[Path] = None,
) -> None:
    """Persist the selected active budget item per inspector across restarts."""
    if not user_id:
        return
    init_db(db_path)
    now_iso = datetime.now().isoformat(timespec="seconds")
    with get_db_session(db_path) as db:
        db.execute(
            """
            INSERT INTO inspectors (user_id, full_name, username, selected_item_no, first_seen_at, last_seen_at)
            VALUES (?, ?, '', ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                selected_item_no = excluded.selected_item_no,
                last_seen_at = excluded.last_seen_at
            """,
            (int(user_id), f"Inspector {user_id}", int(item_no) if item_no is not None else None, now_iso, now_iso),
        )


def get_inspector_selected_item(user_id: int, db_path: Optional[Path] = None) -> Optional[int]:
    """Load the persisted active budget item for one inspector."""
    if not user_id:
        return None
    init_db(db_path)
    with get_db_session(db_path) as db:
        row = db.execute("SELECT selected_item_no FROM inspectors WHERE user_id = ?", (int(user_id),)).fetchone()
        if row and row["selected_item_no"] is not None:
            return int(row["selected_item_no"])
        return None


def list_inspectors_summary(project_id: str, db_path: Optional[Path] = None) -> List[Dict[str, object]]:
    """Return all registered inspectors along with their measurement count on project_id."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        rows = db.execute(
            """
            SELECT i.user_id, i.full_name, i.username, i.selected_item_no, i.last_seen_at,
                   COUNT(m.id) AS meas_count
            FROM inspectors i
            LEFT JOIN measurements m
              ON m.user_id = i.user_id AND m.project_id = ?
            GROUP BY i.user_id
            ORDER BY meas_count DESC, i.last_seen_at DESC
            """,
            (project_id,),
        ).fetchall()
        return [
            {
                "user_id": int(r["user_id"]),
                "full_name": str(r["full_name"]),
                "username": str(r["username"]),
                "selected_item_no": int(r["selected_item_no"]) if r["selected_item_no"] is not None else None,
                "last_seen_at": str(r["last_seen_at"]),
                "meas_count": int(r["meas_count"] or 0),
            }
            for r in rows
        ]


def get_item_accumulated(project_id: str, item_no: int, db_path: Optional[Path] = None) -> float:
    """Return total measured quantity accumulated so far for one budget item."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        row = db.execute(
            "SELECT COALESCE(SUM(total_calc), 0.0) AS tot FROM measurements WHERE project_id = ? AND item_no = ?",
            (project_id, int(item_no)),
        ).fetchone()
        return round(float(row["tot"]) if row else 0.0, 2)


def delete_last_measurement(project_id: str, user_id: Optional[int] = None, db_path: Optional[Path] = None) -> Optional[MeasurementEntry]:
    """Delete the most recent measurement in project_id (optionally filtered by user_id)."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        if user_id is not None:
            row = db.execute(
                "SELECT * FROM measurements WHERE project_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1",
                (project_id, int(user_id)),
            ).fetchone()
        else:
            row = db.execute(
                "SELECT * FROM measurements WHERE project_id = ? ORDER BY id DESC LIMIT 1",
                (project_id,),
            ).fetchone()
        if row is None:
            return None
        ent = _row_to_measurement(row)
        db.execute("DELETE FROM measurements WHERE id = ?", (ent.entry_id,))
        return ent


def clear_project_measurements(project_id: str, db_path: Optional[Path] = None) -> int:
    """Delete all measurements for one project without touching its budget definition."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        cur = db.execute("DELETE FROM measurements WHERE project_id = ?", (project_id,))
        return int(cur.rowcount or 0)


def save_pending_draft(
    draft_id: str,
    project_id: str,
    user_id: int,
    chat_id: int,
    extraction: VoiceExtractionResult,
    db_path: Optional[Path] = None,
) -> None:
    """Persist pending extraction draft awaiting user confirmation."""
    init_db(db_path)
    now_iso = datetime.now().isoformat(timespec="seconds")
    with get_db_session(db_path) as db:
        db.execute(
            """
            INSERT INTO pending_drafts (draft_id, project_id, user_id, chat_id, payload_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(draft_id) DO UPDATE SET payload_json = excluded.payload_json
            """,
            (draft_id, project_id, int(user_id), int(chat_id), extraction.model_dump_json(), now_iso),
        )


def load_pending_draft(draft_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, object]]:
    """Load a pending draft by draft_id."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        row = db.execute("SELECT * FROM pending_drafts WHERE draft_id = ?", (draft_id,)).fetchone()
        if row is None:
            return None
        return {
            "draft_id": str(row["draft_id"]),
            "project_id": str(row["project_id"]),
            "user_id": int(row["user_id"]),
            "chat_id": int(row["chat_id"]),
            "extraction": VoiceExtractionResult.model_validate_json(str(row["payload_json"])),
        }


def delete_pending_draft(draft_id: str, db_path: Optional[Path] = None) -> None:
    """Delete a pending draft after confirm/cancel."""
    init_db(db_path)
    with get_db_session(db_path) as db:
        db.execute("DELETE FROM pending_drafts WHERE draft_id = ?", (draft_id,))
