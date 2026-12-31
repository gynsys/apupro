"""
Unified LLM Router for GynSys.

Dispatches AI prompts to the configured LLM providers in priority order,
with automatic fallback and an in-memory cache to minimize DB round-trips.

Public API:
    call_llm_text(prompt, use_case)  -> str
    call_llm_json(prompt, use_case)  -> dict
    invalidate_llm_cache()           -> None
"""
import base64
import json
import logging
import re
import threading
import time
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Set, Tuple

try:
    import google.generativeai as genai  # kept for now, SDK updated via requirements
except ImportError:
    genai = None

try:
    from google import genai as genai_new
    from google.genai import types as genai_types
    GENAI_NEW = True
except ImportError:
    GENAI_NEW = False
    genai_new = None
    genai_types = None
import requests

from app.crud.llm import decrypt_api_key, get_active_providers_for_use_case
from app.db.base import SessionLocal
from app.db.models.llm_provider import LLMProvider
from app.services.redis_cache_service import redis_cache

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# In-memory cache & cross-worker cooldown state
# ---------------------------------------------------------------------------

_cache: Optional[List[LLMProvider]] = None
_cache_use_case: Optional[str] = None
_cache_expiry: Optional[datetime] = None
_CACHE_TTL_MINUTES = 5

_cooldown_lock = threading.Lock()
_gemini_config_lock = threading.Lock()
_provider_cooldown_until: Dict[int, datetime] = {}
_COOLDOWN_KEY_PREFIX = "costbase:llm:cooldown:"
_GEMINI_TIMEOUT_SECS = 35


def _cooldown_key(provider_id: int) -> str:
    """Devuelve la clave Redis de enfriamiento para un proveedor LLM."""
    return f"{_COOLDOWN_KEY_PREFIX}{provider_id}"


def _get_redis_cooled_ids(provider_ids: List[int]) -> Set[int]:
    """Consulta en Redis qué proveedores están en enfriamiento entre todos los workers."""
    if not provider_ids:
        return set()
    client = redis_cache._get_client()
    if client is None:
        return set()
    try:
        keys = [_cooldown_key(pid) for pid in provider_ids]
        values = client.mget(keys)
        return {pid for pid, val in zip(provider_ids, values) if val is not None}
    except Exception as exc:
        logger.warning(f"[LLM] No se pudo leer cooldown en Redis: {exc}")
        return set()


def _ordered_available_providers(providers: List[LLMProvider]) -> List[LLMProvider]:
    """Filtra proveedores en enfriamiento (Redis + memoria) manteniendo la prioridad; si todos lo están, devuelve todos."""
    if not providers:
        return []
    now = datetime.utcnow()
    redis_cooled = _get_redis_cooled_ids([p.id for p in providers if getattr(p, "id", None) is not None])
    with _cooldown_lock:
        active = [
            p for p in providers
            if p.id not in redis_cooled
            and (p.id not in _provider_cooldown_until or now >= _provider_cooldown_until[p.id])
        ]
        if active:
            return active
    return list(providers)


def _clear_provider_cooldown(provider: LLMProvider) -> None:
    """Limpia el estado de enfriamiento del proveedor en memoria y Redis tras una llamada exitosa."""
    pid = getattr(provider, "id", None)
    if pid is None:
        return
    with _cooldown_lock:
        _provider_cooldown_until.pop(pid, None)
    client = redis_cache._get_client()
    if client is not None:
        try:
            client.delete(_cooldown_key(pid))
        except Exception as exc:
            logger.warning(f"[LLM] No se pudo limpiar cooldown en Redis para provider {pid}: {exc}")


def _record_provider_failure(provider: LLMProvider, exc: Exception) -> None:
    """Pone en enfriamiento compartido (Redis + memoria) al proveedor cuando falla por saldo/cuota/rate-limit/timeout."""
    pid = getattr(provider, "id", None)
    if pid is None:
        return
    err_lower = str(exc or "").lower()
    cooldown_secs = 0
    if any(tok in err_lower for tok in ("402", "payment required", "insufficient", "quota", "resource_exhausted", "401", "403", "api key not valid")):
        cooldown_secs = 600
    elif any(tok in err_lower for tok in ("429", "rate limit", "too many requests", "503", "unavailable")):
        cooldown_secs = 90
    elif any(tok in err_lower for tok in ("timed out", "timeout", "deadline")):
        cooldown_secs = 120

    if cooldown_secs > 0:
        until = datetime.utcnow() + timedelta(seconds=cooldown_secs)
        with _cooldown_lock:
            _provider_cooldown_until[pid] = until
        client = redis_cache._get_client()
        if client is not None:
            try:
                client.setex(_cooldown_key(pid), cooldown_secs, "1")
            except Exception as redis_exc:
                logger.warning(f"[LLM] No se pudo guardar cooldown en Redis para provider {pid}: {redis_exc}")
        logger.warning(
            "[LLM] '%s' (priority=%s) en enfriamiento por %ds tras error; las próximas llamadas saltarán directo a la siguiente prioridad.",
            provider.display_name,
            provider.priority,
            cooldown_secs,
        )


def _load_providers(use_case: str = "all") -> List[LLMProvider]:
    """
    Load active providers from DB ordered by priority.
    Uses an in-memory cache (TTL = 5 min) to avoid hitting DB on every inference call.
    """
    global _cache, _cache_use_case, _cache_expiry

    now = datetime.utcnow()
    if (
        _cache is not None
        and _cache_use_case == use_case
        and _cache_expiry is not None
        and now < _cache_expiry
    ):
        return _cache

    db = SessionLocal()
    try:
        providers = get_active_providers_for_use_case(db, use_case)
        _cache = providers
        _cache_use_case = use_case
        _cache_expiry = now + timedelta(minutes=_CACHE_TTL_MINUTES)
        logger.info(f"[LLM] Cache refreshed: {len(providers)} providers for use_case='{use_case}'")
        return providers
    finally:
        db.close()


def invalidate_llm_cache() -> None:
    """Call this after any CRUD operation on llm_providers to force cache and cooldown refresh."""
    global _cache, _cache_use_case, _cache_expiry
    _cache = None
    _cache_use_case = None
    _cache_expiry = None
    with _cooldown_lock:
        _provider_cooldown_until.clear()
    client = redis_cache._get_client()
    if client is not None:
        try:
            keys = list(client.scan_iter(match=f"{_COOLDOWN_KEY_PREFIX}*"))
            if keys:
                client.delete(*keys)
        except Exception as exc:
            logger.warning(f"[LLM] No se pudieron limpiar cooldowns en Redis: {exc}")
    logger.info("[LLM] Cache and cooldowns invalidated.")


# ---------------------------------------------------------------------------
# Provider-specific dispatch functions
# ---------------------------------------------------------------------------

def _call_gemini(
    provider: LLMProvider,
    prompt: str,
    expect_json: bool,
    system_prompt: Optional[str] = None,
    images: Optional[List[Tuple[bytes, str]]] = None,
) -> str:
    """Call Google Gemini using the new google.genai SDK (supports optional multimodal images)."""
    api_key = decrypt_api_key(provider.api_key_enc)
    model_name = provider.model_name

    system_instruction = (
        system_prompt if system_prompt else (
            "Eres un ingeniero civil experto. Responde SIEMPRE en JSON válido cuando se te pida. "
            "NUNCA alucines. RESPONDE SIEMPRE EN ESPAÑOL."
            if expect_json else
            "Eres un experto en arquitectura e ingeniería. RESPONDE SIEMPRE EN ESPAÑOL."
        )
    )

    # Prefer new SDK (supports AQ. key format)
    if GENAI_NEW:
        if not prompt or not isinstance(prompt, str):
            raise ValueError("El prompt para Gemini es obligatorio.")
        client_kwargs: Dict[str, object] = {"api_key": api_key}
        if hasattr(genai_types, "HttpOptions"):
            client_kwargs["http_options"] = genai_types.HttpOptions(timeout=_GEMINI_TIMEOUT_SECS * 1000)
        client = genai_new.Client(**client_kwargs)
        config = genai_types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json" if expect_json else "text/plain",
            temperature=0.0,
            max_output_tokens=8192,
        )
        contents: object = prompt
        if images:
            contents = [
                prompt,
                *[genai_types.Part.from_bytes(data=img_bytes, mime_type=mime) for img_bytes, mime in images],
            ]
        for attempt in range(1, 4):
            try:
                response = client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config
                )
                if not response or not response.text:
                    raise ValueError("Gemini returned empty or blocked response.")
                return response.text.strip()
            except Exception as e:
                err_msg = str(e)
                err_lower = err_msg.lower()
                is_quota_exhausted = "quota" in err_lower or "resource_exhausted" in err_lower
                if not is_quota_exhausted and ("503" in err_msg or "UNAVAILABLE" in err_msg or "429" in err_msg) and attempt < 3:
                    sleep_time = attempt * 3
                    logger.warning(f"[LLM] Gemini transitorio (intento {attempt}/3). Reintentando en {sleep_time}s...")
                    time.sleep(sleep_time)
                else:
                    raise
        raise ValueError("Gemini falló tras 3 intentos por congestión del proveedor.")
    elif genai is not None:
        if not prompt or not isinstance(prompt, str):
            raise ValueError("El prompt para Gemini es obligatorio.")
        gen_config_kwargs = {
            "temperature": 0.0,
            "max_output_tokens": 8192,
        }
        if expect_json:
            gen_config_kwargs["response_mime_type"] = "application/json"
        with _gemini_config_lock:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel(
                model_name,
                system_instruction=system_instruction,
                generation_config=genai.GenerationConfig(**gen_config_kwargs),
            )
        legacy_contents: object = prompt
        if images:
            legacy_contents = [
                prompt,
                *[{"mime_type": mime, "data": img_bytes} for img_bytes, mime in images],
            ]
        response = model.generate_content(
            legacy_contents,
            request_options={"timeout": _GEMINI_TIMEOUT_SECS},
        )
        if not response or not hasattr(response, "text") or not response.text:
            raise ValueError("Gemini returned empty or blocked response.")
        return response.text.strip()
    else:
        raise ImportError("Ni google-genai ni google-generativeai están disponibles en el entorno.")


def _call_openai_compatible(
    provider: LLMProvider,
    prompt: str,
    expect_json: bool,
    system_prompt: Optional[str] = None,
    images: Optional[List[Tuple[bytes, str]]] = None,
) -> str:
    """
    Call any OpenAI-compatible API (Groq, OpenAI, DeepSeek, Mistral, Ollama, etc.).
    Uses base_url from the provider record. Supports multimodal image_url when images are given.
    """
    api_key = decrypt_api_key(provider.api_key_enc)
    key = provider.provider_key.lower()
    default_base_url = "https://ap-southeast-1.maas.qwencloudapi.com/compatible-mode/v1" if key == "qwen" else "https://api.openai.com/v1"
    base_url = (provider.base_url or default_base_url).rstrip("/")
    url = f"{base_url}/chat/completions"

    if images and key == "deepseek" and "flash" not in provider.model_name.lower() and "vl" not in provider.model_name.lower():
        raise ValueError(f"Provider '{provider.display_name}' ({provider.model_name}) is text-only; skipping for vision.")

    extra = provider.extra_params or {}
    # extra_params puede llegar como string JSON desde la BD en lugar de dict
    if isinstance(extra, str):
        try:
            extra = json.loads(extra)
        except (json.JSONDecodeError, TypeError):
            extra = {}

    if system_prompt:
        system_content = system_prompt
    elif expect_json:
        system_content = (
            "Eres un Ingeniero Civil especialista en Análisis de Precios Unitarios (APU) venezolano. "
            "Responde ÚNICAMENTE con JSON válido y completo, sin texto extra ni bloques markdown. "
            "NUNCA truncues la respuesta. RESPONDE SIEMPRE EN ESPAÑOL."
        )
    else:
        system_content = "Eres un experto en ingeniería civil y construcción. Responde en español."

    # APU JSON requiere ~3000-4000 tokens de salida; default 8192 para no truncar
    default_max_tokens = 8192 if key in ("deepseek", "qwen") else 4096
    # Timeout calibrado según doc §11.7 (90s para deepseek/qwen con max_tokens=8192) (VER-7)
    timeout_secs = 90 if key in ("deepseek", "qwen") else 60

    user_content: object = prompt
    if images:
        parts: List[dict] = [{"type": "text", "text": prompt}]
        for img_bytes, mime in images:
            b64 = base64.b64encode(img_bytes).decode("ascii")
            parts.append({"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}})
        user_content = parts

    payload: dict = {
        "model": provider.model_name,
        "messages": [
            {"role": "system", "content": system_content},
            {"role": "user", "content": user_content},
        ],
        "temperature": extra.get("temperature", 0.3),
        "max_tokens": extra.get("max_tokens", default_max_tokens),
    }

    # DeepSeek v3, OpenAI y Qwen soportan response_format json_object; evita JSON truncado o con markdown
    if expect_json and key in ("openai", "deepseek", "qwen"):
        payload["response_format"] = {"type": "json_object"}

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    response = requests.post(url, headers=headers, json=payload, timeout=timeout_secs)
    response.raise_for_status()
    res_data = response.json()
    if not isinstance(res_data, dict) or "choices" not in res_data or not res_data["choices"]:
        raise ValueError(f"Respuesta inesperada del proveedor '{provider.display_name}': {str(res_data)[:200]}")
    return res_data["choices"][0]["message"]["content"]


def _dispatch(
    provider: LLMProvider,
    prompt: str,
    expect_json: bool,
    system_prompt: Optional[str] = None,
    images: Optional[List[Tuple[bytes, str]]] = None,
) -> str:
    """Route to the correct backend function based on provider_key."""
    key = provider.provider_key.lower()
    if key == "gemini":
        return _call_gemini(provider, prompt, expect_json, system_prompt=system_prompt, images=images)
    elif key in ("groq", "openai", "custom", "mistral", "ollama", "deepseek", "qwen"):
        return _call_openai_compatible(provider, prompt, expect_json, system_prompt=system_prompt, images=images)
    else:
        raise ValueError(f"Unknown provider_key: '{key}'. Supported: gemini, groq, openai, custom, deepseek, qwen.")


def _extract_json_payload(raw: str, provider_name: str) -> dict:
    """Limpia cercos markdown y parsea un dict/list JSON devuelto por un LLM."""
    cleaned = re.sub(r"^```(?:json)?\s*", "", raw.strip(), flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned.strip())

    try:
        data = json.loads(cleaned)
        if isinstance(data, str):
            data = json.loads(data)
        if isinstance(data, (dict, list)):
            return data
        raise ValueError(f"JSON parsed to unexpected type: {type(data).__name__}")
    except (json.JSONDecodeError, ValueError) as parse_err:
        logger.debug(f"[LLM] Direct JSON parse failed for '{provider_name}': {parse_err}, attempting regex extraction.")

    for pattern in (r"(\{.*\})", r"(\[.*\])"):
        match = re.search(pattern, cleaned, re.DOTALL)
        if match:
            try:
                data = json.loads(match.group(1))
                if isinstance(data, str):
                    data = json.loads(data)
                if isinstance(data, (dict, list)):
                    return data
            except json.JSONDecodeError:
                continue

    raise ValueError("Response was not valid JSON dict/list.")


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def call_llm_text(prompt: str, use_case: str = "all", system_prompt: Optional[str] = None) -> str:
    """
    Generate free-text using the configured LLM providers in priority order.
    Raises ValueError if all providers fail.
    """
    providers = _ordered_available_providers(_load_providers(use_case))
    if not providers:
        raise ValueError("No active LLM providers configured. Set them at /admin/llm-providers.")

    last_error: Optional[Exception] = None
    for provider in providers:
        try:
            logger.info(f"[LLM] Trying '{provider.display_name}' (priority={provider.priority})...")
            result = _dispatch(provider, prompt, expect_json=False, system_prompt=system_prompt)
            _clear_provider_cooldown(provider)
            logger.info(f"[LLM] '{provider.display_name}' succeeded.")
            return result
        except Exception as e:
            logger.warning(f"[LLM] '{provider.display_name}' failed: {e}")
            _record_provider_failure(provider, e)
            last_error = e

    raise ValueError(
        f"All LLM providers failed. Last error: {last_error}. "
        "Check /admin/llm-providers or verify API key quotas."
    )


def call_llm_json(prompt: str, use_case: str = "all", system_prompt: Optional[str] = None) -> dict:
    """
    Generate and parse JSON using the configured LLM providers in priority order.
    Raises ValueError if all providers fail or no valid JSON is returned.
    """
    providers = _ordered_available_providers(_load_providers(use_case))
    if not providers:
        raise ValueError("No active LLM providers configured. Set them at /admin/llm-providers.")

    last_error: Optional[Exception] = None
    for provider in providers:
        try:
            logger.info(f"[LLM] Trying '{provider.display_name}' (priority={provider.priority})...")
            raw = _dispatch(provider, prompt, expect_json=True, system_prompt=system_prompt)
            data = _extract_json_payload(raw, provider.display_name)
            _clear_provider_cooldown(provider)
            logger.info(f"[LLM] '{provider.display_name}' succeeded.")
            return data
        except Exception as e:
            logger.warning(f"[LLM] '{provider.display_name}' failed: {e}")
            _record_provider_failure(provider, e)
            last_error = e

    raise ValueError(
        f"All LLM providers failed. Last error: {last_error}. "
        "Check /admin/llm-providers or verify API key quotas."
    )


def call_llm_vision_json(
    prompt: str,
    images: List[Tuple[bytes, str]],
    use_case: str = "all",
    system_prompt: Optional[str] = None,
) -> dict:
    """
    Generate and parse JSON from text + images using multimodal providers (Gemini / Vision).
    Text-only providers are skipped cleanly without triggering text cooldown.
    """
    if not images:
        return call_llm_json(prompt=prompt, use_case=use_case, system_prompt=system_prompt)

    providers = _ordered_available_providers(_load_providers(use_case))
    if not providers:
        raise ValueError("No active LLM providers configured. Set them at /admin/llm-providers.")

    vision_first = sorted(
        providers,
        key=lambda p: (0 if (p.provider_key or "").lower() in {"gemini", "openai"} else 1, p.priority or 99),
    )

    last_error: Optional[Exception] = None
    for provider in vision_first:
        try:
            logger.info(f"[LLM-Vision] Trying '{provider.display_name}' with {len(images)} image(s)...")
            raw = _dispatch(
                provider,
                prompt,
                expect_json=True,
                system_prompt=system_prompt,
                images=images,
            )
            data = _extract_json_payload(raw, provider.display_name)
            _clear_provider_cooldown(provider)
            logger.info(f"[LLM-Vision] '{provider.display_name}' succeeded.")
            return data
        except Exception as e:
            msg_low = str(e).lower()
            logger.warning(f"[LLM-Vision] '{provider.display_name}' skipped/failed: {e}")
            if "text-only" not in msg_low:
                _record_provider_failure(provider, e)
            last_error = e

    raise ValueError(
        f"No multimodal LLM provider succeeded for images. Last error: {last_error}."
    )


def test_provider(provider: LLMProvider) -> dict:
    """
    Make a minimal real API call to verify the provider works.
    Returns latency in ms and a short response preview.
    """
    prompt = "Di exactamente: 'GynSys OK' y nada más."
    start = time.time()
    try:
        result = _dispatch(provider, prompt, expect_json=False)
        latency_ms = int((time.time() - start) * 1000)
        preview = result[:80] if result else "(respuesta vacía)"
        return {"success": True, "latency_ms": latency_ms, "response_preview": preview, "error": None}
    except Exception as e:
        return {"success": False, "latency_ms": None, "response_preview": None, "error": str(e)}
