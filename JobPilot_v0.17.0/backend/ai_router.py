"""Provider-independent JobPilot AI routing.

Keys are read from the local integrations store by the caller and never sent to
the browser. Supports Groq/OpenRouter OpenAI-compatible chat APIs, Gemini's
generateContent API, and optional local Ollama.
"""
from __future__ import annotations
import json, os, urllib.request, urllib.error

class AIProviderError(RuntimeError):
    pass

def _post(url, headers, body, timeout):
    req=urllib.request.Request(url, data=json.dumps(body).encode("utf-8"),
        headers={**headers, "Content-Type":"application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))

def _extract_openai(data):
    choices=data.get("choices") or []
    if choices:
        return ((choices[0].get("message") or {}).get("content") or "").strip()
    return (data.get("output_text") or "").strip()

def _extract_gemini(data):
    return "".join(
        p.get("text","")
        for c in (data.get("candidates") or [])
        for p in ((c.get("content") or {}).get("parts") or [])
    ).strip()

def generate(messages, keys, task="chat", timeout=45, preferred=None):
    """Try configured providers in priority order; return (text, provider, model)."""
    keys=dict(keys or {})
    for field, env_name in {
        "groq_api_key":"GROQ_API_KEY", "gemini_api_key":"GEMINI_API_KEY",
        "openrouter_api_key":"OPENROUTER_API_KEY", "openai_api_key":"OPENAI_API_KEY"
    }.items():
        keys[field] = keys.get(field) or os.getenv(env_name)
    providers=[]
    # Explicit configured priority; missing providers are skipped.
    if keys.get("groq_api_key"):
        providers.append(("Groq", keys["groq_api_key"], keys.get("groq_model") or os.getenv("GROQ_MODEL") or "llama-3.3-70b-versatile"))
    if keys.get("gemini_api_key"):
        providers.append(("Gemini", keys["gemini_api_key"], keys.get("gemini_model") or os.getenv("GEMINI_MODEL") or "gemini-2.5-flash"))
    if keys.get("openrouter_api_key"):
        providers.append(("OpenRouter", keys["openrouter_api_key"], keys.get("openrouter_model") or os.getenv("OPENROUTER_MODEL") or "openai/gpt-oss-20b"))
    # Retain optional legacy OpenAI support after the agreed providers.
    if keys.get("openai_api_key"):
        providers.append(("OpenAI", keys["openai_api_key"], os.getenv("OPENAI_MODEL","gpt-5-mini")))
    ollama_default = os.getenv("JOBPILOT_ENABLE_OLLAMA", "true" if not providers else "false")
    ollama_flag=str(keys.get("ollama_enabled", ollama_default)).lower() in ("1","true","yes","on")
    if ollama_flag or (not providers and keys.get("ollama_base_url")):
        providers.append(("Ollama", None, keys.get("ollama_model") or "qwen3.5:4b"))
    if preferred:
        providers.sort(key=lambda x: 0 if x[0].lower()==preferred.lower() else 1)
    errors=[]
    for provider, key, model in providers:
        try:
            if provider in ("Groq","OpenRouter","OpenAI"):
                url = {
                    "Groq":"https://api.groq.com/openai/v1/chat/completions",
                    "OpenRouter":"https://openrouter.ai/api/v1/chat/completions",
                    "OpenAI":"https://api.openai.com/v1/chat/completions",
                }[provider]
                headers={"Authorization":"Bearer "+key}
                if provider=="OpenRouter":
                    headers.update({"HTTP-Referer":"https://jobpilot.local","X-Title":"JobPilot"})
                data=_post(url,headers,{"model":model,"messages":messages,"temperature":0.2},timeout)
                text=_extract_openai(data)
            elif provider=="Gemini":
                url=f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
                system="\n".join(m["content"] for m in messages if m.get("role")=="system")
                contents=[{"role":"model" if m["role"]=="assistant" else "user",
                           "parts":[{"text":m.get("content","")}]} for m in messages if m.get("role")!="system"]
                body={"contents":contents,"generationConfig":{"temperature":0.2}}
                if system: body["systemInstruction"]={"parts":[{"text":system}]}
                data=_post(url,{},body,timeout)
                text=_extract_gemini(data)
            else:
                base=(keys.get("ollama_base_url") or "http://127.0.0.1:11434").rstrip("/")
                data=_post(base+"/api/chat",{},{"model":model,"stream":False,"think":False,
                    "messages":messages,"options":{"num_ctx":4096}},timeout)
                text=((data.get("message") or {}).get("content") or "").strip()
            if not text: raise AIProviderError("Provider returned an empty response")
            return text, provider, model
        except Exception as exc:
            errors.append(f"{provider}: {str(exc)[:180]}")
    if not providers:
        raise AIProviderError("No AI provider configured. Add a Groq, Gemini or OpenRouter API key, or enable Ollama.")
    raise AIProviderError("All configured AI providers failed. "+" | ".join(errors))
