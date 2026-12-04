const STORAGE_KEYS = {
  apiKey: 'miha_llm_api_key',
  baseUrl: 'miha_llm_base_url',
  model: 'miha_llm_model',
};

export function getAIConfig() {
  const apiKey =
    (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEYS.apiKey)) ||
    import.meta.env.VITE_LLM_API_KEY ||
    '';
  const baseUrl =
    (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEYS.baseUrl)) ||
    import.meta.env.VITE_LLM_API_URL ||
    '/v1';
  const model =
    (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEYS.model)) ||
    import.meta.env.VITE_LLM_MODEL ||
    'auto';

  return {
    apiKey: apiKey.trim(),
    baseUrl: baseUrl.trim().replace(/\/+$/, '') || '/v1',
    model: model.trim() || 'auto',
  };
}

export function saveAIConfig({ apiKey, baseUrl, model }) {
  if (typeof localStorage === 'undefined') return;
  if (apiKey !== undefined) {
    if (apiKey.trim()) localStorage.setItem(STORAGE_KEYS.apiKey, apiKey.trim());
    else localStorage.removeItem(STORAGE_KEYS.apiKey);
  }
  if (baseUrl !== undefined) {
    if (baseUrl.trim()) localStorage.setItem(STORAGE_KEYS.baseUrl, baseUrl.trim());
    else localStorage.removeItem(STORAGE_KEYS.baseUrl);
  }
  if (model !== undefined) {
    if (model.trim()) localStorage.setItem(STORAGE_KEYS.model, model.trim());
    else localStorage.removeItem(STORAGE_KEYS.model);
  }
  window.dispatchEvent(new CustomEvent('miha-ai-config-updated'));
}

export function openMihaAIWithPrompt(prompt, autoSend = true) {
  window.dispatchEvent(
    new CustomEvent('miha-ai-open', {
      detail: { prompt, autoSend },
    })
  );
}

const SECTION_CONTEXTS = {
  peluqueria:
    'Ahora mismo está en su sección de Peluquería Profesional (diagnóstico capilar, colorimetría, formulaciones, INCI y fichas de clientas).',
  lookbook:
    'Ahora mismo está en Lookbook & Visagismo (portfolio de trabajos, asesoría de rostro y textura, textos para Instagram/TikTok y marca miha.es).',
  proyectos:
    'Ahora mismo está en Proyectos (organización de objetivos del salón, lanzamiento web miha.es y metas personales).',
  cocina:
    'Ahora mismo está en Cocina (recetas, planificación semanal y lista de compras).',
  diario:
    'Ahora mismo está en Diario (reflexión personal, bienestar y escritura creativa).',
  agenda:
    'Ahora mismo está en Agenda (planificación de citas, horarios y recordatorios).',
  musica:
    'Ahora mismo está en el Estudio Musical (listas, ambiente para el salón o relajación).',
  dashboard:
    'Ahora mismo está en su Panel de Inicio.',
};

export async function sendMihaAIChat({ messages, section = 'dashboard' }) {
  const { apiKey, baseUrl, model } = getAIConfig();

  if (!apiKey) {
    const err = new Error('NO_API_KEY');
    err.userMessage =
      'Falta tu clave de API (por ejemplo freellmapi-...). Pulsa ⚙️ Configurar IA arriba para guardarla en tu navegador.';
    throw err;
  }

  const endpoint = baseUrl.endsWith('/chat/completions')
    ? baseUrl
    : `${baseUrl}/chat/completions`;

  const systemMessage = {
    role: 'system',
    content: [
      'Eres "Miha IA", la asistente personal y creativa dentro de la agenda de Miha Casimiro Marín (peluquera profesional, estilista y creadora de miha.es).',
      'Responde siempre en español natural, claro, cercano y práctico.',
      'Cuando te pregunten sobre peluquería, colorimetría, visagismo, ingredientes INCI, redes sociales del salón, proyectos o cocina, da consejos accionables y bien estructurados.',
      SECTION_CONTEXTS[section] || '',
    ]
      .filter(Boolean)
      .join(' '),
  };

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: [systemMessage, ...messages],
      }),
    });
  } catch (networkErr) {
    const err = new Error('NETWORK_ERROR');
    err.userMessage = `No se pudo conectar con ${endpoint}. Verifica que tu servidor FreeLLMAPI esté activo en el puerto 3001 (o revisa la URL en ⚙️ Configurar IA).`;
    throw err;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const rawMsg = data?.error?.message || `HTTP ${res.status}`;
    const err = new Error(rawMsg);
    if (res.status === 401 || /invalid api key/i.test(rawMsg)) {
      err.userMessage =
        'Clave de API inválida o caducada (401). Revísala en ⚙️ Configurar IA.';
    } else {
      err.userMessage = `Error del servidor IA (${res.status}): ${rawMsg}`;
    }
    throw err;
  }

  const reply =
    data?.choices?.[0]?.message?.content ||
    data?.choices?.[0]?.text ||
    data?.reply ||
    '';

  if (!reply) {
    const err = new Error('EMPTY_REPLY');
    err.userMessage = 'El servidor respondió sin texto. Prueba de nuevo o cambia el modelo.';
    throw err;
  }

  return {
    content: reply,
    modelUsed: data?.model || model,
  };
}
