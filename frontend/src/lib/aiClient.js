const STORAGE_KEYS = {
  apiKey: 'miha_llm_api_key',
  baseUrl: 'miha_llm_base_url',
  model: 'miha_llm_model',
};

// La API key del LLM SOLO puede venir de lo que la usuaria pegue en Ajustes
// (localStorage de este navegador). Nunca de import.meta.env: Vite hornea las
// VITE_* en el JS público y cualquiera podría extraer la clave del bundle.
export function getAIConfig() {
  const apiKey =
    (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEYS.apiKey)) ||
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

// Consentimiento para el respaldo gratuito de Pollinations (tercero): la
// conversación completa saldría de este navegador. Sin opt-in explícito
// ('yes' guardado por la usuaria) no se llama nunca a ese endpoint.
export const POLLINATIONS_OPTIN_KEY = 'miha_pollinations_optin';

export function getPollinationsOptIn() {
  if (typeof localStorage === 'undefined') return null;
  const v = localStorage.getItem(POLLINATIONS_OPTIN_KEY);
  return v === 'yes' || v === 'no' ? v : null;
}

export function setPollinationsOptIn(value) {
  if (typeof localStorage === 'undefined') return;
  if (value === 'yes' || value === 'no') {
    localStorage.setItem(POLLINATIONS_OPTIN_KEY, value);
  } else {
    localStorage.removeItem(POLLINATIONS_OPTIN_KEY);
  }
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

async function fetchWithTimeout(url, options, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function generateLocalMihaResponse(prompt, section) {
  const text = (prompt || '').toLowerCase();

  // 1. Colorimetría / matiz / balayage
  if (
    /matiz|color|tono|naranja|amarill|cálido|calido|ceniza|balayage|mecha|rubio|reflejo|oxidante|tinte|decolor/i.test(
      text
    )
  ) {
    let focus = 'Para equilibrar tonos cálidos sin apagar el brillo:';
    let formula =
      '• Si el fondo quedó **anaranjado (altura 6-7)**: matiza con base **.1 (ceniza)** o **.12 (ceniza-irisado)** a 6–10 Vol.\n• Si el fondo quedó **amarillo pollo (altura 8-9)**: matiza con **.2 (irisado/violeta)** o **.21** para un beige limpio.\n• Si tira a **rojizo (altura 4-5)**: usa **.7 / mate-verde** para enfriar.';

    if (/naranja|cobrizo/i.test(text)) {
      formula =
        '• El reflejo **naranja** se neutraliza con **azul (.1 ceniza)**.\n• Ejemplo en altura 7: **7.1 + una pizca de 7.2 (3:1)** con revelador **6–10 Vol (1:1.5 o 1:2)**.\n• Vigila visualmente entre **8 y 15 minutos** en lavacabezas sobre cabello húmedo para evitar que vire a gris apagado.';
    } else if (/amarill|pollo|dorado/i.test(text)) {
      formula =
        '• El reflejo **amarillo** se neutraliza con **violeta (.2 irisado)**.\n• Ejemplo en altura 9: **9.21 o 9.2 + 9.0** (si quieres un beige natural) con **6 Vol**.\n• Tiempo de exposición controlado visualmente: **5 a 12 minutos**.';
    }

    return `✂️ **Guía rápida de Colorimetría para Miha**\n\n${focus}\n${formula}\n\n💡 **Consejo de salón:**\n1. Revisa siempre la porosidad de medios y puntas antes de aplicar el matiz.\n2. Si las puntas están muy porosas, aplica un spray nivelador de porosidad o emulsión hidratante ligera.\n3. Sella al final con champú ácido (pH ~4.5) y protector térmico.`;
  }

  // 2. INCI / ingredientes / productos
  if (/inci|pantenol|queratina|sulfato|silicona|ingrediente|champú|champu|mascarilla|hidrataci/i.test(text)) {
    return `🧴 **Guía rápida de Ingredientes & Protocolo Capilar**\n\n• **Pantenol (Provitamina B5):** retiene humedad dentro de la fibra, da elasticidad y suaviza sin aportar peso.\n• **Queratina hidrolizada:** rellena microfisuras en cutículas dañadas por decoloración o planchas (ideal alternar con hidratación para no saturar).\n• **Aceites ligeros (argán, jojoba, escualano):** sellan puntas y aportan brillo espejo.\n• **Para explicar a tu clienta:** *"Estos activos reparan desde dentro y cierran la cutícula para que el color dure más tiempo luminoso y el peinado aguante sin encresparse."*`;
  }

  // 3. Visagismo
  if (/visagismo|rostro|redondo|ovalado|cuadrado|alargado|corazón|corazon|pelo fino|corte/i.test(text)) {
    return `🪞 **Recomendación de Visagismo · Miha**\n\n• **Rostro redondo + pelo fino:** busca verticalidad con capas largas suaves, raya ligeramente ladeada y volumen en coronilla (evita cortes muy pegados a la mandíbula).\n• **Rostro cuadrado:** suaviza ángulos con flequillo cortina desfilado y ondas abiertas desde el pómulo.\n• **Rostro alargado:** favorece el corte clavícula/bob texturizado con volumen lateral y flequillo ligero.\n• **Truco de color:** aporta puntos de luz (*money piece* o babylights) alrededor del rostro donde quieras ensanchar o iluminar.`;
  }

  // 4. Instagram / TikTok / miha.es copy
  if (/instagram|tiktok|copy|redes|caption|post|hashtag|bio|miha\.es/i.test(text)) {
    return `✨ **Ideas de Copy para @miha.es**\n\n**Opción 1 (Cercana y profesional):**\n"Luz natural, transición suave y cabello sano por encima de todo ✨ Cada melena tiene su propia fórmula. Reserva tu diagnóstico personalizado en miha.es 💖\n#MihaEstilista #BalayageNatural #PeluqueriaProfesional #CabelloSano"\n\n**Opción 2 (Corta para Reels/TikTok):**\n"El antes y el después que pedía brillo a gritos ✂️✨ Técnica personalizada + tratamiento sellador. ¿Te atreves con este cambio? 💬👇\n#CambioDeLook #Visagismo #Colorimetria #MihaEs"\n\n**Bio sugerida para miha.es:**\n"✂️ Miha Casimiro Marín · Estilista & Colorista\n✨ Balayage · Visagismo · Cuidado capilar\n📅 Citas y portfolio → miha.es"`;
  }

  // 5. Proyectos / miha.es / organización
  if (/proyecto|lanzar|pasos|promoci|fideliz|organizar|meta|plan/i.test(text) || section === 'proyectos') {
    return `📋 **Plan de Acción Recomendado (Miha.es & Salón)**\n\n1. **Definir 3 servicios estrella:** Color personalizado, Tratamiento reparador + Diagnóstico de visagismo.\n2. **Subir 6 trabajos "Antes y Después"** al Lookbook con buena luz natural y su ficha técnica.\n3. **Activar enlace rápido de citas** en la bio de Instagram apuntando a **miha.es**.\n4. **Tarjeta/detalle de fidelización:** revisión de matiz + hidratación a los 45 días para mantener el color perfecto.\n5. **Bloque semanal de contenido:** grabar 2 clips cortos de 10 segundos al terminar tus trabajos favoritos.`;
  }

  // 6. Cocina
  if (/menú|menu|receta|cena|comer|almuerzo|cocina|saludable|rápid|rapid/i.test(text) || section === 'cocina') {
    return `🍳 **Idea Rápida y Saludable para hoy (15-20 min)**\n\n**Bowl Mediterráneo Express:**\n• **Base:** arroz basmati o quinoa cocida (puedes usar vasito al microondas).\n• **Proteína:** pechuga de pollo a la plancha con limón y orégano (o salmón/atún/garbanzos).\n• **Extras:** tomate cherry, pepino, aguacate y un chorrito de AOVE.\n• **Tip para llevar al salón:** guarda el aliño aparte y mézclalo justo antes de comer para que quede fresco.`;
  }

  // 7. Diario / Bienestar / Agenda / Música
  if (/diario|reflex|gratitud|ánimo|animo|descanso|agenda|horario|música|musica|playlist/i.test(text)) {
    return `🌸 **Momento para ti, Miha**\n\n• **3 preguntas rápidas para tu Diario:**\n  1. ¿Qué pequeño detalle de hoy te hizo sonreír?\n  2. ¿Qué lograste hoy (por pequeño que parezca) de lo que te sientas orgullosa?\n  3. ¿Qué necesitas mañana para cuidarte un poquito más?\n\n• **Tip de bienestar:** recuerda hidratarte entre citas, estirar hombros y cuello 2 minutos y poner tu música favorita al cerrar el día.`;
  }

  // 8. Respuesta general amigable
  return `✨ **Aquí estoy para ayudarte, Miha**\n\nPuedo ayudarte ahora mismo sin necesidad de configurar nada con:\n• ✂️ **Colorimetría y fórmulas** (neutralizaciones, alturas, oxidantes y matices)\n• 🧴 **Productos e INCI** (qué hace cada ingrediente y cómo explicarlo)\n• 🪞 **Visagismo** (corte y color según rostro y textura)\n• 📱 **Textos para Instagram / miha.es** y organización de tus **Proyectos**\n• 🍳 **Menús rápidos**, **Agenda** y **Diario**\n\nCuéntame un poco más sobre lo que necesitas y te doy una respuesta detallada.`;
}

export async function sendMihaAIChat({
  messages,
  section = 'dashboard',
  // Por defecto NO se usa el respaldo gratuito de terceros: la UI debe pasar
  // allowCloudFree=true solo tras el opt-in explícito de la usuaria.
  allowCloudFree = false,
}) {
  const { apiKey, baseUrl, model } = getAIConfig();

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

  const fullMessages = [systemMessage, ...messages];

  // 1. Si hay clave propia guardada en este navegador, probar servidor propio primero
  if (apiKey) {
    try {
      const endpoint = baseUrl.endsWith('/chat/completions')
        ? baseUrl
        : `${baseUrl}/chat/completions`;
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model, messages: fullMessages }),
        },
        12000
      );

      if (res.ok) {
        const data = await res.json();
        const reply =
          data?.choices?.[0]?.message?.content ||
          data?.choices?.[0]?.text ||
          data?.reply ||
          '';
        if (reply) {
          return { content: reply, modelUsed: data?.model || model, source: 'custom' };
        }
      }
    } catch {
      // Sin respuesta del servidor propio: seguir al respaldo opt-in o al integrado
    }
  }

  // 2. Respaldo gratuito en la nube sin API key (Pollinations OpenAI-compatible)
  //    Solo con opt-in explícito: envía TODO el historial a un tercero.
  if (allowCloudFree) try {
    const res = await fetchWithTimeout(
      'https://text.pollinations.ai/openai',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'openai',
          messages: fullMessages,
        }),
      },
      12000
    );

    if (res.ok) {
      const data = await res.json();
      const reply = data?.choices?.[0]?.message?.content || '';
      if (reply) {
        return { content: reply, modelUsed: 'Miha IA Cloud', source: 'cloud-free' };
      }
    }
  } catch {
    // Continuar automáticamente al motor integrado offline
  }

  // 3. Respaldo garantizado 100% integrado (funciona siempre, incluso sin internet ni claves)
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  return {
    content: generateLocalMihaResponse(lastUserMsg, section),
    modelUsed: 'Miha IA Integrada',
    source: 'local-builtin',
  };
}
