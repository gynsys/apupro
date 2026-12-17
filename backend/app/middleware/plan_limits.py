from datetime import date
from typing import Any, Dict, Optional
from fastapi import HTTPException
from app.core.config import settings
from app.core.logging import logger
from app.services.redis_cache_service import redis_cache
from app.db.models.budget import Budget, BudgetItem
from app.db.arko_base import ArkoSessionLocal

FREE_AI_APU_LIMIT = 2
GUEST_AI_APU_LIMIT = 2
GUEST_DAILY_GLOBAL_LIMIT = 300

_GUEST_MEM_COUNTS: Dict[str, int] = {}


def _guest_keys(ip_address: str, guest_id: Optional[str]) -> list:
    keys = []
    clean_ip = (ip_address or "unknown").strip()[:64]
    keys.append(f"costbase:guest_ai:ip:{clean_ip}")
    if guest_id and str(guest_id).strip():
        clean_gid = str(guest_id).strip()[:80]
        keys.append(f"costbase:guest_ai:gid:{clean_gid}")
    return keys


def _guest_daily_key() -> str:
    return f"costbase:guest_ai:daily:{date.today().isoformat()}"


def get_guest_ai_quota_status(ip_address: str, guest_id: Optional[str] = None) -> Dict[str, int]:
    """Devuelve el consumo actual y restante de APUs con IA para un visitante no registrado."""
    keys = _guest_keys(ip_address, guest_id)
    used = 0
    redis_client = redis_cache._get_client()
    if redis_client:
        try:
            for k in keys:
                val = redis_client.get(k)
                if val is not None:
                    used = max(used, int(val))
        except Exception as exc:
            logger.warning("No se pudo leer cuota de invitado en Redis: %s", exc)
            for k in keys:
                used = max(used, _GUEST_MEM_COUNTS.get(k, 0))
    else:
        for k in keys:
            used = max(used, _GUEST_MEM_COUNTS.get(k, 0))
    remaining = max(0, GUEST_AI_APU_LIMIT - used)
    return {"used": used, "limit": GUEST_AI_APU_LIMIT, "remaining": remaining}


def check_guest_ai_access(ip_address: str, guest_id: Optional[str] = None) -> Dict[str, int]:
    """Valida si el visitante anónimo aún dispone de sus 2 APUs gratuitos."""
    status = get_guest_ai_quota_status(ip_address, guest_id)
    if status["used"] >= GUEST_AI_APU_LIMIT:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "GUEST_LIMIT_REACHED",
                "message": (
                    f"Has alcanzado el límite de {GUEST_AI_APU_LIMIT} APUs gratuitos sin registro. "
                    "Regístrate gratis para guardar tus partidas y seguir generando."
                ),
                "used": status["used"],
                "limit": GUEST_AI_APU_LIMIT,
            },
        )
    redis_client = redis_cache._get_client()
    daily_key = _guest_daily_key()
    daily_used = 0
    if redis_client:
        try:
            raw_d = redis_client.get(daily_key)
            daily_used = int(raw_d) if raw_d is not None else 0
        except Exception:
            daily_used = _GUEST_MEM_COUNTS.get(daily_key, 0)
    else:
        daily_used = _GUEST_MEM_COUNTS.get(daily_key, 0)
    if daily_used >= GUEST_DAILY_GLOBAL_LIMIT:
        raise HTTPException(
            status_code=429,
            detail="Se alcanzó el límite diario temporal de pruebas gratuitas. Regístrate gratis para continuar.",
        )
    return status


def increment_guest_ai_count(ip_address: str, guest_id: Optional[str] = None) -> Dict[str, int]:
    """Incrementa el consumo de APUs gratuitos del invitado en Redis (o memoria) y devuelve el nuevo estado."""
    keys = _guest_keys(ip_address, guest_id)
    daily_key = _guest_daily_key()
    redis_client = redis_cache._get_client()
    new_used = 0
    if redis_client:
        try:
            for k in keys:
                val = int(redis_client.incr(k))
                redis_client.expire(k, 30 * 86400)
                new_used = max(new_used, val)
            d_val = int(redis_client.incr(daily_key))
            if d_val == 1:
                redis_client.expire(daily_key, 2 * 86400)
        except Exception as exc:
            logger.warning("No se pudo incrementar cuota de invitado en Redis: %s", exc)
            for k in keys:
                _GUEST_MEM_COUNTS[k] = _GUEST_MEM_COUNTS.get(k, 0) + 1
                new_used = max(new_used, _GUEST_MEM_COUNTS[k])
            _GUEST_MEM_COUNTS[daily_key] = _GUEST_MEM_COUNTS.get(daily_key, 0) + 1
    else:
        for k in keys:
            _GUEST_MEM_COUNTS[k] = _GUEST_MEM_COUNTS.get(k, 0) + 1
            new_used = max(new_used, _GUEST_MEM_COUNTS[k])
        _GUEST_MEM_COUNTS[daily_key] = _GUEST_MEM_COUNTS.get(daily_key, 0) + 1
    return {
        "used": new_used,
        "limit": GUEST_AI_APU_LIMIT,
        "remaining": max(0, GUEST_AI_APU_LIMIT - new_used),
    }

def check_budget_limit(current_user: Any) -> None:
    """Verifica autenticación antes de crear presupuestos (sin límite para uso gratuito)."""
    if current_user is None:
        raise HTTPException(status_code=401, detail="Usuario no autenticado")
    return


def check_items_limit(current_user: Any, budget_id: str) -> None:
    """Verifica autenticación antes de agregar partidas (sin límite para uso gratuito)."""
    _ = budget_id
    if current_user is None:
        raise HTTPException(status_code=401, detail="Usuario no autenticado")
    return


def check_ai_access(current_user: Any) -> None:
    """Verifica si el usuario tiene acceso a IA (2 APUs gratis en plan Free, luego requiere Plan IA)."""
    if current_user is None:
        raise HTTPException(status_code=401, detail="Usuario no autenticado")

    is_super = (
        getattr(current_user, 'email', '') in ["admin@arko360.net", settings.ADMIN_EMAIL or ""]
        or bool(getattr(current_user, 'site_config', None) and current_user.site_config.get("is_superadmin"))
        or getattr(current_user, 'plan', '') in ["enterprise", "admin", "unlimited"]
    )
    if is_super:
        return

    generated = getattr(current_user, 'ai_apus_generated', 0) or 0
    has_ai = bool(getattr(current_user, 'has_ai_access', False))

    if not has_ai:
        free_limit = getattr(current_user, 'max_ai_apus', 0) or FREE_AI_APU_LIMIT
        if generated >= free_limit:
            raise HTTPException(
                status_code=403,
                detail=f"Has alcanzado el límite de {free_limit} APUs gratuitos con Inteligencia Artificial. Activa el Plan IA para continuar."
            )
        return

    max_ai = getattr(current_user, 'max_ai_apus', 0) or 0
    if max_ai > 0 and generated >= max_ai:
        raise HTTPException(
            status_code=403,
            detail=f"Has alcanzado el límite de {max_ai} APUs generados con IA de tu Plan IA este mes. Actualiza tu plan para continuar."
        )