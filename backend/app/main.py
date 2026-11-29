import os
import re
import time
import shutil
import asyncio
import logging
from datetime import datetime, timezone
from typing import Callable, Any, Dict, Optional, Tuple

import anyio
import httpx
from fastapi import FastAPI, Request, Response, Depends, HTTPException, Cookie, status
from fastapi.responses import PlainTextResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text, func
from pydantic import BaseModel

from app.api.v1.api import api_router
from app.db.arko_base import ArkoBase, arko_engine, ArkoSessionLocal
from app.db.base import Base, engine
from app.core.config import settings
from app.core.limiter import limiter
from app.core.security import hash_password
from app.services.ai_search import ai_engine
from app.services.redis_cache_service import redis_cache
from app.services.email import (
    get_verification_service_health,
    test_verification_delivery,
    reset_email_telemetry_errors,
    send_verification_email,
)
from app.api.v1.endpoints.users import process_plan_expirations
from app.api.v1.endpoints.arko import get_current_arko_admin
from app.db.models.arko import ArkoAdmin
import app.db.models
from scripts.migrate_market_families_and_leaders import run_migration

logger = logging.getLogger(__name__)

APP_START_TIME: float = time.time()

CRON_HEALTH: Dict[str, Any] = {
    "status": "idle",
    "last_run_at": None,
    "last_run_timestamp": 0.0,
    "last_success_at": None,
    "last_duration_ms": 0.0,
    "total_runs": 0,
    "total_errors": 0,
    "last_error": None,
    "last_result": None,
}


def clean_fcas_description(desc: str) -> str:
    if not desc:
        return ""
    cleaned = desc
    cleaned = re.sub(r'Precio Unitario\s+Bs\.?\s*[\d.,]+', ' ', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'Rendimiento\s+[\d.,]+', ' ', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'[\d.,]+\s*%', ' ', cleaned)
    cleaned = re.sub(r'\bF\.?\s*C\.?\s*A\.?\s*S\.?\b|\bFCAS\b|F\.C\.A\.S\.?', ' ', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'Calculos por\s+Rendimiento', ' ', cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    cleaned = re.sub(r'^[.\s,;:\-]+', '', cleaned).strip()
    return cleaned

# Configurar Base de Datos para Arko (protegido por advisory lock para arranque multi-worker seguro)
logger.info("Initializing Arko360 database tables...")
try:
    _is_pg_engine = "sqlite" not in settings.DATABASE_URL
    _migration_lock_conn = None
    _has_migration_lock = True
    if _is_pg_engine:
        try:
            _migration_lock_conn = engine.connect()
            _has_migration_lock = bool(
                _migration_lock_conn.execute(text("SELECT pg_try_advisory_lock(849201)")).scalar()
            )
        except Exception as _lock_exc:
            logger.warning(f"Advisory lock check fallback: {_lock_exc}")
            _has_migration_lock = True

    if _has_migration_lock:
        ArkoBase.metadata.create_all(bind=arko_engine)
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables verified/created successfully.")

        # Auto-migración segura de columnas de planes en arko_admins si no existen
        with arko_engine.connect() as conn:
            schema_statements = [
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS plan VARCHAR(50) DEFAULT 'free';",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS max_budgets INTEGER DEFAULT 1;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS max_items_per_budget INTEGER DEFAULT 2;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS has_ai_access BOOLEAN DEFAULT FALSE;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS plan_started_at TIMESTAMP;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS plan_expires_at TIMESTAMP;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS max_ai_apus INTEGER DEFAULT 0;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS ai_apus_generated INTEGER DEFAULT 0;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS costos_config JSONB;",
                "ALTER TABLE arko_admins ADD COLUMN IF NOT EXISTS username VARCHAR(100);",
                "CREATE INDEX IF NOT EXISTS idx_arko_admins_plan ON arko_admins(plan);",
                "CREATE INDEX IF NOT EXISTS idx_arko_admins_plan_expires ON arko_admins(plan_expires_at);",
                "UPDATE arko_admins SET username = LOWER(TRIM(full_name)) WHERE (username IS NULL OR username = '') AND full_name IS NOT NULL AND TRIM(full_name) != '';",
                "UPDATE arko_admins SET username = LOWER(SPLIT_PART(email, '@', 1)) WHERE (username IS NULL OR username = '') AND email IS NOT NULL;",
                "CREATE INDEX IF NOT EXISTS idx_arko_admins_username ON arko_admins(LOWER(username));",
                "UPDATE arko_admins SET max_ai_apus = 20 WHERE plan IN ('Básico', 'basico', 'basic') AND (max_ai_apus = 10 OR max_ai_apus IS NULL);",
                "UPDATE arko_admins SET max_ai_apus = 50 WHERE plan IN ('Profesional', 'profesional', 'pro') AND (max_ai_apus = 25 OR max_ai_apus IS NULL);",
                "UPDATE arko_admins SET max_ai_apus = 100 WHERE plan IN ('Experto', 'experto', 'expert') AND (max_ai_apus = 50 OR max_ai_apus IS NULL);",
                "UPDATE arko_admins SET max_ai_apus = 0 WHERE plan IN ('enterprise', 'corporativo', 'admin');"
            ]
            for stmt in schema_statements:
                try:
                    conn.execute(text(stmt))
                except Exception as ex:
                    logger.warning(f"Aviso en auto-migración de esquema: {ex}")
            conn.commit()

        # Migración única (2026-11-29): respaldar y eliminar duplicados por CovPar en cost360_items
        # y desactivar forceOnlyCodedMaster para listar todo el catálogo (16,859 partidas).
        if _is_pg_engine:
            try:
                with engine.begin() as mconn:
                    bkp_exists = mconn.execute(
                        text("SELECT to_regclass('public.cost360_items_bkp_20261129')")
                    ).scalar()
                    if bkp_exists is None:
                        mconn.execute(text("CREATE TABLE cost360_items_bkp_20261129 AS SELECT * FROM cost360_items"))
                        mconn.execute(text("CREATE TABLE IF NOT EXISTS cost360_apu_materials_bkp_20261129 AS SELECT * FROM cost360_apu_materials"))
                        mconn.execute(text("CREATE TABLE IF NOT EXISTS cost360_apu_equipment_bkp_20261129 AS SELECT * FROM cost360_apu_equipment"))
                        mconn.execute(text("CREATE TABLE IF NOT EXISTS cost360_apu_labor_bkp_20261129 AS SELECT * FROM cost360_apu_labor"))

                        dup_rows = mconn.execute(text('''
                            WITH ranked AS (
                                SELECT "CodPar",
                                       ROW_NUMBER() OVER (
                                           PARTITION BY CASE
                                               WHEN "CovPar" IS NOT NULL AND trim("CovPar") != ''
                                                    AND upper("CovPar") NOT LIKE '%S/C%'
                                                    AND upper("CovPar") NOT LIKE '%S/N%'
                                                    AND upper("CovPar") NOT LIKE '%SIN COD%'
                                               THEN upper(trim("CovPar"))
                                               ELSE "CodPar"
                                           END
                                           ORDER BY
                                               CASE WHEN upper(trim(coalesce("CovPar", ''))) = upper(trim("CodPar")) THEN 0 ELSE 1 END,
                                               CASE WHEN coalesce("PreUni", 0) > 0 THEN 0 ELSE 1 END,
                                               coalesce("PreUni", 0) DESC,
                                               "CodPar" ASC
                                       ) AS rn
                                FROM cost360_items
                            )
                            SELECT "CodPar" FROM ranked WHERE rn > 1
                        ''')).fetchall()
                        dup_codes = [r[0] for r in dup_rows]
                        if dup_codes:
                            mconn.execute(text('DELETE FROM cost360_apu_materials WHERE "CodPar" = ANY(:codes)'), {"codes": dup_codes})
                            mconn.execute(text('DELETE FROM cost360_apu_equipment WHERE "CodPar" = ANY(:codes)'), {"codes": dup_codes})
                            mconn.execute(text('DELETE FROM cost360_apu_labor WHERE "CodPar" = ANY(:codes)'), {"codes": dup_codes})
                            mconn.execute(text('DELETE FROM cost360_items WHERE "CodPar" = ANY(:codes)'), {"codes": dup_codes})
                            logger.info(f"Migración 2026-11-29: eliminadas {len(dup_codes)} partidas duplicadas de cost360_items")

                        with arko_engine.begin() as aconn:
                            aconn.execute(text("""
                                UPDATE arko_admins
                                SET site_config = jsonb_set(site_config::jsonb, '{forceOnlyCodedMaster}', 'false'::jsonb, true)
                                WHERE email = 'admin@arko360.net' AND site_config IS NOT NULL
                            """))
            except Exception as _dup_exc:
                logger.warning(f"Aviso en limpieza de duplicados cost360_items: {_dup_exc}")
        logger.info("Schema migrations for arko_admins verified successfully.")

        with engine.connect() as conn:
            budget_schema_statements = [
                "ALTER TABLE budgets ADD COLUMN IF NOT EXISTS user_id VARCHAR(255);",
                "ALTER TABLE budgets ADD COLUMN IF NOT EXISTS notes TEXT;",
                "ALTER TABLE budgets ADD COLUMN IF NOT EXISTS share_token VARCHAR(255);",
                "ALTER TABLE budgets ADD COLUMN IF NOT EXISTS is_public_share BOOLEAN DEFAULT FALSE;",
                "ALTER TABLE budgets ADD COLUMN IF NOT EXISTS ubicacion VARCHAR(255);",
                "UPDATE budgets SET user_id = '1' WHERE user_id IS NULL;",
                "ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS embedding TEXT;",
                "ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS shared_with_user_id INTEGER;",
                "ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS shared_by_user_id INTEGER;",
                "ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS shared_note TEXT;",
                "ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS shared_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();",
                "ALTER TABLE cost360_custom_items ADD COLUMN IF NOT EXISTS source_budget_item_id VARCHAR(255);",
                "CREATE INDEX IF NOT EXISTS ix_cost360_custom_items_shared_with ON cost360_custom_items(shared_with_user_id);",
                "CREATE INDEX IF NOT EXISTS idx_budget_items_budget_id ON budget_items(budget_id);",
                "CREATE INDEX IF NOT EXISTS idx_budget_apu_materials_item_id ON budget_apu_materials(budget_item_id);",
                "CREATE INDEX IF NOT EXISTS idx_budget_apu_equipments_item_id ON budget_apu_equipments(budget_item_id);",
                "CREATE INDEX IF NOT EXISTS idx_budget_apu_labors_item_id ON budget_apu_labors(budget_item_id);",
                "CREATE INDEX IF NOT EXISTS idx_notifications_user_id_id ON notifications(user_id, id DESC);",
                "ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link VARCHAR(500);",
                """
                CREATE TABLE IF NOT EXISTS llm_providers (
                    id SERIAL PRIMARY KEY,
                    provider_key VARCHAR NOT NULL,
                    display_name VARCHAR NOT NULL,
                    api_key_enc TEXT NOT NULL,
                    model_name VARCHAR NOT NULL,
                    base_url VARCHAR,
                    is_active BOOLEAN NOT NULL DEFAULT TRUE,
                    priority INTEGER NOT NULL DEFAULT 1,
                    use_case VARCHAR NOT NULL DEFAULT 'all',
                    extra_params JSONB,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                    updated_at TIMESTAMP WITH TIME ZONE
                );
                """
            ]
            for stmt in budget_schema_statements:
                try:
                    conn.execute(text(stmt))
                except Exception as ex:
                    logger.warning(f"Aviso en auto-migración de esquema: {ex}")
            conn.commit()

            # Limpieza automatica en produccion de descripciones parasitarias (F.C.A.S., etc.)
            try:
                dirty_items = conn.execute(text("""
                    SELECT "CodPar", "Descri", "desc_limpia"
                    FROM cost360_items
                    WHERE "Descri" ILIKE '%F.C.A.S%' 
                       OR "Descri" ILIKE '%FCAS%' 
                       OR "Descri" ILIKE '%Calculos por Rendimiento%'
                       OR "Descri" ~ '^[.\\s,;:\\-]+'
                       OR "desc_limpia" ILIKE '%F.C.A.S%'
                       OR "desc_limpia" ILIKE '%FCAS%'
                       OR "desc_limpia" ~ '^[.\\s,;:\\-]+'
                """)).fetchall()
                
                if dirty_items:
                    for row in dirty_items:
                        cod = row[0]
                        new_desc = clean_fcas_description(row[1] or "")
                        new_limpia = clean_fcas_description(row[2] or "") if row[2] else new_desc
                        conn.execute(
                            text('UPDATE cost360_items SET "Descri" = :d, "desc_limpia" = :l WHERE "CodPar" = :c'),
                            {"d": new_desc, "l": new_limpia, "c": cod}
                        )
                    conn.commit()
                    logger.info(f"Limpieza automatica de {len(dirty_items)} partidas con F.C.A.S. completada con exito.")
            except Exception as ex_fcas:
                logger.error(f"Error en auto-limpieza de descripciones F.C.A.S.: {ex_fcas}", exc_info=True)

            # Auto-migracion de codigos de Redes Aereas (RA1000 -> 1000RA)
            try:
                res_ra = conn.execute(text("""
                    UPDATE cost360_items
                    SET "CovPar" = SUBSTRING("CovPar" FROM 3) || 'RA'
                    WHERE "CovPar" ~ '^RA[0-9]+'
                """))
                conn.commit()
                if res_ra.rowcount > 0:
                    logger.info(f"Auto-migracion de {res_ra.rowcount} partidas de Redes Aereas a formato [numero]RA completada.")
            except Exception as ex_ra:
                logger.error(f"Error en auto-migracion de codigos RA: {ex_ra}", exc_info=True)

            # Auto-migracion segura de familias Yeso/Anime y cobertura 100% de insumos lideres
            try:
                dw_exists = conn.execute(text("SELECT count(*) FROM cost360_material_families WHERE id = 'FAM-DRYWALL'")).scalar()
                orphan_count = conn.execute(text("SELECT count(*) FROM cost360_materials WHERE family_id IS NULL OR family_id = ''")).scalar()
                if not dw_exists or (orphan_count and orphan_count > 0):
                    logger.info(f"Detectada base de datos sin migración completa de mercado (huérfanos: {orphan_count}, Drywall: {dw_exists}). Ejecutando auto-migración...")
                    run_migration()
                    logger.info("Auto-migración de familias de mercado e insumos líderes completada.")
            except Exception as ex_fam:
                logger.error(f"Aviso en auto-migración de familias de mercado: {ex_fam}", exc_info=True)

        logger.info("Schema and data migrations for cost360 verified successfully.")
    else:
        logger.info("Worker secundario detectó migración en curso por worker principal; omitiendo DDL duplicado.")
    if _migration_lock_conn is not None:
        try:
            if _has_migration_lock:
                _migration_lock_conn.execute(text("SELECT pg_advisory_unlock(849201)"))
            _migration_lock_conn.close()
        except Exception as _unlock_exc:
            logger.warning(f"Aviso liberando advisory lock de migración: {_unlock_exc}")
except Exception as e:
    logger.error(f"Error creating Arko360 database tables: {e}", exc_info=True)

app = FastAPI(
    title="Arko360 Admin API",
    description="API for Arko360 Administration",
    version="1.0.0",
    debug=settings.DEBUG,
    docs_url="/api/v1/arko/docs",
    openapi_url="/api/v1/arko/openapi.json",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

@app.middleware("http")
async def add_security_headers(request: Request, call_next: Callable[[Request], Any]) -> Response:
    """Inyecta cabeceras HTTP de seguridad estándar y Content Security Policy (CSP)."""
    response: Response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self' https:; "
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; "
        "style-src 'self' 'unsafe-inline' https:; "
        "img-src 'self' data: blob: https:; "
        "font-src 'self' data: https:; "
        "connect-src 'self' https: wss: ws: http://127.0.0.1:8765 http://localhost:8765; "
        "frame-ancestors 'none';"
    )
    return response

async def run_expiration_cron() -> None:
    """Cron asíncrono para verificar vencimientos de suscripciones y alertar a Healthchecks.io."""
    class FakeUser:
        email = "system@costbase.net"

    while True:
        cycle_start = time.time()
        now_iso = datetime.now(timezone.utc).isoformat()
        CRON_HEALTH["status"] = "running"
        CRON_HEALTH["last_run_at"] = now_iso
        CRON_HEALTH["last_run_timestamp"] = cycle_start
        CRON_HEALTH["total_runs"] += 1

        try:
            logger.info("Corriendo cron de vencimientos de suscripciones...")
            result = process_plan_expirations(current_user=FakeUser())
            duration_ms = round((time.time() - cycle_start) * 1000, 2)
            CRON_HEALTH["status"] = "healthy"
            CRON_HEALTH["last_success_at"] = datetime.now(timezone.utc).isoformat()
            CRON_HEALTH["last_duration_ms"] = duration_ms
            CRON_HEALTH["last_result"] = result
            CRON_HEALTH["last_error"] = None

            # Ping heartbeat a Healthchecks.io si está configurado
            if settings.HEALTHCHECKS_PING_URL:
                try:
                    async with httpx.AsyncClient(timeout=5.0) as client:
                        await client.get(settings.HEALTHCHECKS_PING_URL)
                except Exception as ping_ex:
                    logger.error(f"Error al enviar ping a Healthchecks.io: {ping_ex}", exc_info=True)

        except Exception as e:
            duration_ms = round((time.time() - cycle_start) * 1000, 2)
            CRON_HEALTH["status"] = "error"
            CRON_HEALTH["total_errors"] += 1
            CRON_HEALTH["last_error"] = str(e)
            CRON_HEALTH["last_duration_ms"] = duration_ms
            logger.error(f"Error en el cron de vencimientos: {e}", exc_info=True)

            # Ping fail a Healthchecks.io si está configurado
            if settings.HEALTHCHECKS_PING_URL:
                try:
                    fail_url = f"{settings.HEALTHCHECKS_PING_URL.rstrip('/')}/fail"
                    async with httpx.AsyncClient(timeout=5.0) as client:
                        await client.post(fail_url, content=str(e)[:200])
                except Exception as ping_ex:
                    logger.error(f"Error al enviar ping de fallo a Healthchecks.io: {ping_ex}", exc_info=True)

        # Run every 5 minutes
        await asyncio.sleep(300)

@app.on_event("startup")
async def startup_event() -> None:
    try:
        limiter_tokens = anyio.to_thread.current_default_thread_limiter()
        limiter_tokens.total_tokens = settings.ANYIO_THREADPOOL_TOKENS
        logger.info(f"AnyIO threadpool configurado a {settings.ANYIO_THREADPOOL_TOKENS} tokens por worker.")
    except Exception as ex_tp:
        logger.warning(f"No se pudo ajustar AnyIO threadpool tokens: {ex_tp}")
    logger.info("Application starting up... Loading AI brain")
    ai_engine.load_brain()
    # Iniciar Cron Job ligero en segundo plano
    asyncio.create_task(run_expiration_cron())

# Set all CORS enabled origins
if settings.CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(api_router, prefix="/api/v1")

class SecureStaticFiles(StaticFiles):
    """
    Subclase de StaticFiles que inyecta cabeceras de seguridad estrictas
    (X-Content-Type-Options, X-Frame-Options) y Cache-Control en archivos servidos.
    """
    async def get_response(self, path: str, scope: Any) -> Response:
        response: Response = await super().get_response(path, scope)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Cache-Control"] = "public, max-age=86400"
        return response


upload_dir = settings.UPLOAD_DIR
if not os.path.exists(upload_dir):
    os.makedirs(upload_dir, exist_ok=True)
app.mount("/uploads", SecureStaticFiles(directory=upload_dir), name="uploads")
app.mount("/api/v1/uploads", SecureStaticFiles(directory=upload_dir), name="api_uploads")


_HEALTH_CACHE: Dict[str, Any] = {"ts": 0.0, "data": None, "code": 200}
_HEALTH_CACHE_TTL_SEC: float = 3.0


def check_system_health() -> Tuple[Dict[str, Any], int]:
    """
    Evalúa la salud de los componentes críticos del sistema (con caché en memoria de 3s
    para absorber picos de concurrencia sin saturar DB/Redis):
    - Base de datos primaria (PostgreSQL)
    - Base de datos Arko (PostgreSQL)
    - Conectividad con Redis
    - Estado en RAM del Motor de Búsqueda Vectorial (AI Engine)
    - Estado de ejecución del Cron Job de suscripciones
    - Capacidad de almacenamiento en disco
    """
    now_mono = time.monotonic()
    cached_data = _HEALTH_CACHE.get("data")
    if cached_data is not None and (now_mono - float(_HEALTH_CACHE.get("ts", 0.0))) < _HEALTH_CACHE_TTL_SEC:
        return cached_data, int(_HEALTH_CACHE.get("code", 200))

    now = datetime.now(timezone.utc)
    uptime_sec = round(time.time() - APP_START_TIME, 1)

    # 1. Base de datos primaria
    db_primary_status = "connected"
    db_primary_latency = 0.0
    db_primary_ok = True
    t0 = time.time()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_primary_latency = round((time.time() - t0) * 1000, 2)
    except Exception as ex:
        db_primary_latency = round((time.time() - t0) * 1000, 2)
        db_primary_status = f"error: {str(ex)[:100]}"
        db_primary_ok = False
        logger.error(f"Healthcheck: Error en DB primaria: {ex}", exc_info=True)

    # 2. Base de datos Arko
    db_arko_status = "connected"
    db_arko_latency = 0.0
    db_arko_ok = True
    t0 = time.time()
    try:
        with arko_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        db_arko_latency = round((time.time() - t0) * 1000, 2)
    except Exception as ex:
        db_arko_latency = round((time.time() - t0) * 1000, 2)
        db_arko_status = f"error: {str(ex)[:100]}"
        db_arko_ok = False
        logger.error(f"Healthcheck: Error en DB Arko: {ex}", exc_info=True)

    # 3. Redis
    redis_status = "disconnected"
    redis_latency = 0.0
    t0 = time.time()
    try:
        if redis_cache.redis_client is None:
            redis_cache._connect()
        if redis_cache.redis_client is not None:
            redis_cache.redis_client.ping()
            redis_latency = round((time.time() - t0) * 1000, 2)
            redis_status = "connected"
    except Exception as ex:
        redis_latency = round((time.time() - t0) * 1000, 2)
        redis_status = f"error: {str(ex)[:100]}"
        logger.error(f"Healthcheck: Error en Redis: {ex}", exc_info=True)

    # 4. Motor de IA
    ai_loaded = bool(getattr(ai_engine, "is_loaded", False))
    embeddings_count = (
        len(ai_engine.ids_mapping)
        if (ai_loaded and hasattr(ai_engine, "ids_mapping") and ai_engine.ids_mapping is not None)
        else 0
    )
    ai_status = "ready" if ai_loaded else "not_loaded"

    # 5. Cron Job
    cron_status = CRON_HEALTH.get("status", "idle")
    last_ts = CRON_HEALTH.get("last_run_timestamp", 0.0)
    minutes_since_run = round((time.time() - last_ts) / 60, 1) if last_ts > 0 else None

    if last_ts > 0 and minutes_since_run is not None and minutes_since_run > 15:
        cron_status = "stalled"
    elif CRON_HEALTH.get("total_runs", 0) == 0:
        cron_status = "initializing"

    # 6. Almacenamiento en Disco
    disk_total_gb = 0.0
    disk_used_gb = 0.0
    disk_free_gb = 0.0
    disk_percent = 0.0
    disk_status = "healthy"
    try:
        root_dir = os.path.abspath(os.sep)
        usage = shutil.disk_usage(root_dir)
        disk_total_gb = round(usage.total / (1024**3), 2)
        disk_used_gb = round(usage.used / (1024**3), 2)
        disk_free_gb = round(usage.free / (1024**3), 2)
        disk_percent = round((usage.used / usage.total) * 100, 1)
        if disk_percent >= 95:
            disk_status = "critical"
        elif disk_percent >= 85:
            disk_status = "warning"
        else:
            disk_status = "healthy"
    except Exception as ex:
        disk_status = f"error: {str(ex)[:100]}"
        logger.error(f"Healthcheck: Error al consultar uso de disco: {ex}", exc_info=True)

    # 7. Sistema de Entrega de Códigos de Verificación (Auth / Registro)
    email_health = get_verification_service_health()
    pending_verifications = redis_cache.get_pending_verifications_summary()
    email_health["pending_count"] = len(pending_verifications)
    email_health["pending_verifications"] = pending_verifications

    # Estado Global y Código HTTP
    critical_failures = not db_primary_ok or not db_arko_ok
    degraded_conditions = (
        not ai_loaded
        or redis_status != "connected"
        or disk_status in ("warning", "critical")
        or cron_status in ("stalled", "error")
        or email_health.get("status") in ("error", "simulated")
    )

    if critical_failures:
        overall_status = "unhealthy"
        http_code = status.HTTP_503_SERVICE_UNAVAILABLE
    elif degraded_conditions:
        overall_status = "degraded"
        http_code = status.HTTP_200_OK
    else:
        overall_status = "healthy"
        http_code = status.HTTP_200_OK

    health_data: Dict[str, Any] = {
        "status": overall_status,
        "timestamp": now.isoformat(),
        "uptime_seconds": uptime_sec,
        "environment": settings.ENVIRONMENT,
        "components": {
            "database_primary": {
                "status": db_primary_status,
                "latency_ms": db_primary_latency,
            },
            "database_arko": {
                "status": db_arko_status,
                "latency_ms": db_arko_latency,
            },
            "redis": {
                "status": redis_status,
                "latency_ms": redis_latency,
            },
            "ai_engine": {
                "status": ai_status,
                "is_loaded": ai_loaded,
                "embeddings_count": embeddings_count,
            },
            "cron_subscription_expirations": {
                "status": cron_status,
                "last_run_at": CRON_HEALTH.get("last_run_at"),
                "minutes_since_last_run": minutes_since_run,
                "total_runs": CRON_HEALTH.get("total_runs", 0),
                "total_errors": CRON_HEALTH.get("total_errors", 0),
                "last_error": CRON_HEALTH.get("last_error"),
                "last_result": CRON_HEALTH.get("last_result"),
                "healthchecks_ping_enabled": bool(settings.HEALTHCHECKS_PING_URL),
            },
            "verification_email_service": email_health,
            "system_resources": {
                "disk": {
                    "status": disk_status,
                    "total_gb": disk_total_gb,
                    "used_gb": disk_used_gb,
                    "free_gb": disk_free_gb,
                    "percent_used": disk_percent,
                }
            }
        }
    }
    _HEALTH_CACHE["ts"] = time.monotonic()
    _HEALTH_CACHE["data"] = health_data
    _HEALTH_CACHE["code"] = http_code
    return health_data, http_code


@app.get("/health", tags=["Monitoring"])
@app.get("/api/v1/health", tags=["Monitoring"])
@app.get("/api/v1/system/health", tags=["Monitoring"])
def get_system_health() -> Response:
    """
    Endpoint integral de salud del sistema para observabilidad y monitores externos
    (UptimeRobot, Better Uptime, Healthchecks.io).
    Retorna HTTP 200 si el sistema está operativo, o HTTP 503 si la base de datos no responde.
    """
    data, http_code = check_system_health()
    return JSONResponse(status_code=http_code, content=data)


@app.post("/api/v1/system/recover/cron", tags=["Monitoring"])
async def recover_cron(
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Fuerza una ejecución inmediata del Cron de Suscripciones y reinicia el ciclo de 5 minutos.
    Requiere sesión de administrador activa.
    """
    logger.info(f"🔧 Admin {current_user.email} solicitó recuperación del Cron Job de suscripciones")
    start = time.time()

    try:
        class FakeUser:
            email: str = current_user.email

        result = process_plan_expirations(current_user=FakeUser())
        duration_ms = round((time.time() - start) * 1000, 2)

        CRON_HEALTH["status"] = "healthy"
        CRON_HEALTH["last_run_at"] = datetime.now(timezone.utc).isoformat()
        CRON_HEALTH["last_run_timestamp"] = time.time()
        CRON_HEALTH["last_success_at"] = datetime.now(timezone.utc).isoformat()
        CRON_HEALTH["last_duration_ms"] = duration_ms
        CRON_HEALTH["last_result"] = result
        CRON_HEALTH["last_error"] = None
        CRON_HEALTH["total_runs"] += 1

        logger.info(f"✅ Cron Job recuperado exitosamente en {duration_ms} ms")
        return {
            "status": "recovered",
            "message": "Cron de suscripciones ejecutado exitosamente y ciclo reiniciado.",
            "duration_ms": duration_ms,
            "result": result,
        }
    except Exception as exc:
        CRON_HEALTH["status"] = "error"
        CRON_HEALTH["total_errors"] += 1
        CRON_HEALTH["last_error"] = str(exc)
        logger.error(f"Error al recuperar el Cron Job: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error al ejecutar el Cron: {str(exc)[:200]}")


@app.post("/api/v1/system/recover/ai-brain", tags=["Monitoring"])
def recover_ai_brain(
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Recarga el Cerebro de IA (SentenceTransformer + embeddings) en memoria RAM.
    Útil si el modelo no se cargó al iniciar o fue liberado por OOM.
    Requiere sesión de administrador activa.
    """
    logger.info(f"🔧 Admin {current_user.email} solicitó recarga del Cerebro de IA")
    start = time.time()

    try:
        ai_engine.load_brain()
        duration_ms = round((time.time() - start) * 1000, 2)
        embeddings_count = (
            len(ai_engine.ids_mapping)
            if (ai_engine.is_loaded and ai_engine.ids_mapping is not None)
            else 0
        )
        logger.info(f"✅ Cerebro de IA recargado en {duration_ms} ms — {embeddings_count} embeddings")
        return {
            "status": "recovered",
            "message": f"Motor de IA recargado exitosamente con {embeddings_count} embeddings.",
            "duration_ms": duration_ms,
            "embeddings_count": embeddings_count,
        }
    except Exception as exc:
        logger.error(f"Error al recargar el Cerebro de IA: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error al recargar IA: {str(exc)[:200]}")


@app.post("/api/v1/system/recover/connections", tags=["Monitoring"])
def recover_connections(
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Purga el pool de conexiones de ambas bases de datos PostgreSQL y reconecta Redis.
    Útil cuando hay conexiones zombies o Redis se desconectó y volvió a subir.
    Requiere sesión de administrador activa.
    """
    logger.info(f"🔧 Admin {current_user.email} solicitó restablecimiento de conexiones DB y Redis")
    results: Dict[str, Any] = {}

    try:
        engine.dispose()
        results["database_primary"] = "pool_purgado"
    except Exception as exc:
        results["database_primary"] = f"error: {str(exc)[:100]}"
        logger.error(f"Error al purgar pool DB primaria: {exc}", exc_info=True)

    try:
        arko_engine.dispose()
        results["database_arko"] = "pool_purgado"
    except Exception as exc:
        results["database_arko"] = f"error: {str(exc)[:100]}"
        logger.error(f"Error al purgar pool DB Arko: {exc}", exc_info=True)

    try:
        redis_cache._connect()
        results["redis"] = "reconectado" if redis_cache.redis_client else "desconectado"
    except Exception as exc:
        results["redis"] = f"error: {str(exc)[:100]}"
        logger.error(f"Error al reconectar Redis: {exc}", exc_info=True)

    logger.info(f"✅ Restablecimiento de conexiones completado: {results}")
    return {
        "status": "recovered",
        "message": "Pools de conexiones purgados y Redis reconectado.",
        "details": results,
    }


@app.post("/api/v1/system/recover/all", tags=["Monitoring"])
async def recover_all(
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Auto-Reparación Integral: Recarga el Cerebro de IA, purga pools de DB,
    reconecta Redis y ejecuta el Cron de suscripciones en un solo paso.
    Requiere sesión de administrador activa.
    """
    logger.info(f"🔧 Admin {current_user.email} solicitó Auto-Reparación Integral del sistema")
    start = time.time()
    steps: Dict[str, str] = {}

    # 1. Purgar pools DB
    try:
        engine.dispose()
        arko_engine.dispose()
        steps["database_pools"] = "purgados"
    except Exception as exc:
        steps["database_pools"] = f"error: {str(exc)[:80]}"
        logger.error(f"Error al purgar pools DB: {exc}", exc_info=True)

    # 2. Reconectar Redis
    try:
        redis_cache._connect()
        steps["redis"] = "reconectado" if redis_cache.redis_client else "sin_respuesta"
    except Exception as exc:
        steps["redis"] = f"error: {str(exc)[:80]}"
        logger.error(f"Error al reconectar Redis: {exc}", exc_info=True)

    # 3. Recargar Cerebro de IA
    try:
        if not getattr(ai_engine, "is_loaded", False):
            ai_engine.load_brain()
        steps["ai_brain"] = f"cargado ({len(ai_engine.ids_mapping) if ai_engine.ids_mapping else 0} embeddings)"
    except Exception as exc:
        steps["ai_brain"] = f"error: {str(exc)[:80]}"
        logger.error(f"Error al recargar IA: {exc}", exc_info=True)

    # 4. Ejecutar Cron
    try:
        class FakeUser:
            email: str = current_user.email

        cron_result = process_plan_expirations(current_user=FakeUser())
        CRON_HEALTH["status"] = "healthy"
        CRON_HEALTH["last_run_at"] = datetime.now(timezone.utc).isoformat()
        CRON_HEALTH["last_run_timestamp"] = time.time()
        CRON_HEALTH["last_success_at"] = datetime.now(timezone.utc).isoformat()
        CRON_HEALTH["total_runs"] += 1
        CRON_HEALTH["last_result"] = cron_result
        CRON_HEALTH["last_error"] = None
        steps["cron"] = "ejecutado_ok"
    except Exception as exc:
        CRON_HEALTH["status"] = "error"
        CRON_HEALTH["total_errors"] += 1
        CRON_HEALTH["last_error"] = str(exc)
        steps["cron"] = f"error: {str(exc)[:80]}"
        logger.error(f"Error al ejecutar cron durante auto-reparación: {exc}", exc_info=True)

    # 5. Restablecer Servicio de Verificación de Correos
    try:
        reset_email_telemetry_errors()
        v_health = get_verification_service_health()
        steps["verification_service"] = f"restablecido ({v_health['active_provider']} - {v_health['status']})"
    except Exception as exc:
        steps["verification_service"] = f"error: {str(exc)[:80]}"
        logger.error(f"Error al restablecer servicio de verificación en auto-reparación: {exc}", exc_info=True)

    total_ms = round((time.time() - start) * 1000, 2)
    all_ok = all("error" not in v for v in steps.values())
    logger.info(f"✅ Auto-Reparación Integral completada en {total_ms} ms — {steps}")

    return {
        "status": "recovered" if all_ok else "partial",
        "message": "Auto-Reparación Integral completada." if all_ok else "Reparación completada con errores parciales.",
        "duration_ms": total_ms,
        "steps": steps,
    }


# ============================================================================
# DIAGNÓSTICO Y RECUPERACIÓN DEL SISTEMA DE VERIFICACIÓN (AUTH / REGISTRO)
# ============================================================================

class TestVerificationEmailRequest(BaseModel):
    email: Optional[str] = None


class ManualVerifyUserRequest(BaseModel):
    email: str


class ResendVerificationAdminRequest(BaseModel):
    email: str


@app.post("/api/v1/system/recover/verification-service", tags=["Monitoring"])
def recover_verification_service(
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Diagnostica y restablece el servicio de entrega de códigos de verificación.
    Verifica conexión con Redis, reinicia contadores de error de telemetría y valida configuración.
    Requiere sesión de administrador activa.
    """
    logger.info(f"🔧 Admin {current_user.email} solicitó recuperación del servicio de verificación de emails")
    results: Dict[str, Any] = {}

    try:
        if redis_cache.redis_client is None:
            redis_cache._connect()
        if redis_cache.redis_client:
            redis_cache.redis_client.ping()
            results["redis_store"] = "conectado_ok"
        else:
            results["redis_store"] = "desconectado"
    except Exception as exc:
        results["redis_store"] = f"error: {str(exc)[:100]}"
        logger.error(f"Error al verificar Redis para códigos de verificación: {exc}", exc_info=True)

    reset_email_telemetry_errors()
    results["telemetry"] = "restablecida"

    health = get_verification_service_health()
    pending = redis_cache.get_pending_verifications_summary()
    results["provider"] = health.get("active_provider")
    results["status"] = health.get("status")
    results["pending_count"] = len(pending)

    return {
        "status": "recovered",
        "message": f"Servicio de verificación restablecido (Proveedor: {results['provider']}, Estado: {results['status']}).",
        "details": results,
    }


@app.post("/api/v1/system/verification/test-send", tags=["Monitoring"])
def test_send_verification_email(
    data: TestVerificationEmailRequest,
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Envía un código de prueba para validar el transporte y entrega de correos de verificación.
    Retorna métricas detalladas de latencia y diagnóstico de errores en tiempo real.
    """
    target = (data.email or current_user.email).strip().lower()
    if not target or "@" not in target:
        raise HTTPException(status_code=400, detail="Dirección de correo inválida para prueba")

    logger.info(f"🔧 Admin {current_user.email} solicitó prueba de envío de verificación a {target}")
    result = test_verification_delivery(target)
    return result


@app.get("/api/v1/system/verification/pending", tags=["Monitoring"])
def get_pending_verifications(
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Retorna la lista de registros pendientes de verificación en Redis.
    Permite al superadmin ver códigos generados y ayudar a usuarios atascados.
    """
    summary = redis_cache.get_pending_verifications_summary()
    return {
        "count": len(summary),
        "pending": summary,
    }


@app.post("/api/v1/system/verification/manual-verify", tags=["Monitoring"])
def manual_verify_user(
    data: ManualVerifyUserRequest,
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Verifica y activa manualmente a un usuario atascado que no pudo recibir su código por correo.
    Crea o activa el registro en PostgreSQL y purga la cola temporal de Redis.
    """
    if not data.email or "@" not in data.email:
        raise HTTPException(status_code=400, detail="Dirección de correo inválida")

    clean_email = data.email.strip().lower()
    logger.info(f"🔧 Admin {current_user.email} activó manualmente al usuario {clean_email}")

    db = ArkoSessionLocal()
    try:
        user = db.query(ArkoAdmin).filter(func.lower(ArkoAdmin.email) == clean_email).first()
        registration_data = redis_cache.get_pending_registration(clean_email)

        action_taken = ""
        if user:
            user.is_email_verified = True
            user.is_active = True
            user.verification_code = None
            db.commit()
            action_taken = "usuario_existente_activado"
        elif registration_data:
            username_val = registration_data.get("username") or registration_data.get("full_name") or clean_email.split('@')[0]
            new_user = ArkoAdmin(
                email=registration_data["email"],
                username=username_val,
                hashed_password=registration_data.get("hashed_password") or hash_password(registration_data.get("password", "")),
                full_name=registration_data.get("full_name") or username_val,
                is_active=True,
                is_email_verified=True,
                verification_code=None
            )
            db.add(new_user)
            db.commit()
            action_taken = "usuario_creado_y_activado"
        else:
            raise HTTPException(
                status_code=404,
                detail=f"No se encontraron datos en Redis ni en BD para {clean_email}. El usuario debe registrarse nuevamente."
            )

        redis_cache.delete_pending_registration(clean_email)
        redis_cache.delete_verification_code(clean_email)

        return {
            "status": "success",
            "message": f"Usuario {clean_email} verificado y activado exitosamente ({action_taken}).",
            "email": clean_email,
            "action": action_taken,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        logger.error(f"Error al verificar manualmente al usuario {clean_email}: {exc}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error al activar usuario: {str(exc)[:150]}")
    finally:
        db.close()


@app.post("/api/v1/system/verification/resend-code", tags=["Monitoring"])
def resend_verification_code_admin(
    data: ResendVerificationAdminRequest,
    current_user: ArkoAdmin = Depends(get_current_arko_admin),
) -> Dict[str, Any]:
    """
    Reenvía el código de verificación existente para un usuario en espera.
    Retorna el estado de entrega y el diagnóstico si falla.
    """
    if not data.email or "@" not in data.email:
        raise HTTPException(status_code=400, detail="Dirección de correo inválida")

    clean_email = data.email.strip().lower()
    code = redis_cache.get_verification_code(clean_email)
    if not code:
        raise HTTPException(
            status_code=404,
            detail=f"No hay código activo en Redis para {clean_email}. El registro pudo haber expirado (TTL 15 min)."
        )

    logger.info(f"🔧 Admin {current_user.email} solicitó reenvío del código a {clean_email}")
    sent = send_verification_email(clean_email, code)
    if not sent:
        health = get_verification_service_health()
        last_err = health.get("last_error") or {}
        err_detail = last_err.get("error_detail") or "Fallo de transporte en el proveedor de correos"
        raise HTTPException(
            status_code=500,
            detail=f"No se pudo enviar el correo a {clean_email}. {err_detail}"
        )

    return {
        "status": "success",
        "message": f"Código de verificación reenviado exitosamente a {clean_email}.",
        "email": clean_email,
    }


@app.get("/api/v1/arko/health", tags=["Monitoring"])
def arko_health_check() -> Dict[str, Any]:
    """Endpoint de compatibilidad previa para chequeo rápido de arko_backend."""
    return {"status": "ok", "service": "arko_backend"}


@app.get("/robots.txt", response_class=PlainTextResponse)
def get_robots_txt() -> str:
    """Disallow search engine crawlers on backend API domain."""
    return "User-agent: *\nDisallow: /\n"


@app.get("/.well-known/security.txt", response_class=PlainTextResponse)
@app.get("/security.txt", response_class=PlainTextResponse)
def get_security_txt() -> str:
    """RFC 9116 security vulnerability reporting contact information."""
    return (
        "# Security Contact Information for Kostos360 & Arko360\n"
        "# RFC 9116 - A File Format to Aid in Security Vulnerability Disclosure\n\n"
        "Contact: mailto:security@costbase.net\n"
        "Contact: mailto:admin@arko360.net\n"
        "Expires: 2027-12-31T23:59:59.000Z\n"
        "Preferred-Languages: es, en\n"
        "Canonical: https://www.kostos360.com/.well-known/security.txt\n"
        "Policy: https://www.kostos360.com/security\n"
    )
