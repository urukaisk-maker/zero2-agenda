import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  getAIConfig,
  saveAIConfig,
  sendMihaAIChat,
  getPollinationsOptIn,
  setPollinationsOptIn,
} from '../lib/aiClient';

const QUICK_PROMPTS_BY_SECTION = {
  peluqueria: [
    'Cómo matizar un balayage con reflejos naranjas no deseados',
    'Explica de forma sencilla para una clienta qué hace el pantenol y la queratina',
    'Ideas de protocolo hidratación profunda en salón paso a paso',
  ],
  lookbook: [
    'Escribe 3 textos para Instagram sobre un cambio de look balayage caramelo para @miha.es',
    'Qué corte y color favorecen más a un rostro redondo con pelo fino',
    'Ideas de fotos antes/después con buena luz natural en el salón',
  ],
  proyectos: [
    'Dame un plan en 5 pasos para lanzar la web de reservas miha.es',
    'Ideas de promociones de fidelización para clientas del salón',
    'Cómo organizar la semana entre citas de peluquería y creación de contenido',
  ],
  cocina: [
    'Menú rápido y saludable para llevar al trabajo en 15 minutos',
    'Cena ligera alta en proteínas con ingredientes básicos',
  ],
  diario: [
    'Dame 3 preguntas bonitas de reflexión para cerrar el día con gratitud',
    'Mensaje de ánimo corto para empezar la semana con energía',
  ],
  agenda: [
    'Ayúdame a estructurar bloques de tiempo en mi agenda para citas y descanso',
  ],
  musica: [
    'Recomienda 5 estilos musicales relajantes para ambientar una sesión de coloración',
  ],
  dashboard: [
    'Dame 3 ideas rápidas para inspirar mi día de hoy en el salón',
    'Ayúdame a redactar una bio profesional corta para miha.es',
  ],
};

function getSectionKey(pathname) {
  if (pathname.includes('peluqueria')) return 'peluqueria';
  if (pathname.includes('lookbook')) return 'lookbook';
  if (pathname.includes('proyectos')) return 'proyectos';
  if (pathname.includes('cocina')) return 'cocina';
  if (pathname.includes('diario')) return 'diario';
  if (pathname.includes('agenda')) return 'agenda';
  if (pathname.includes('musica')) return 'musica';
  return 'dashboard';
}

export default function MihaAIChat({ isOpen, onClose, onOpen }) {
  const location = useLocation();
  const section = getSectionKey(location.pathname);

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        '¡Hola Miha! ✨ Soy tu asistente personal y ya estoy lista para ayudarte sin que tengas que configurar nada. Pregúntame sobre peluquería, colorimetría, visagismo, textos para miha.es, proyectos o tu día a día.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);

  const initialConfig = getAIConfig();
  const [apiKey, setApiKey] = useState(initialConfig.apiKey);
  const [baseUrl, setBaseUrl] = useState(initialConfig.baseUrl);
  const [model, setModel] = useState(initialConfig.model);
  const [hasCustomKey, setHasCustomKey] = useState(Boolean(initialConfig.apiKey));
  const [testStatus, setTestStatus] = useState('');
  // Consentimiento del respaldo gratuito de terceros (Pollinations):
  // null = aún sin decidir (se preguntará la primera vez), 'yes' | 'no'.
  const [cloudOptIn, setCloudOptIn] = useState(() => getPollinationsOptIn());
  const [showCloudConsent, setShowCloudConsent] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState(null);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, isOpen]);

  useEffect(() => {
    const syncConfig = () => {
      const cfg = getAIConfig();
      setApiKey(cfg.apiKey);
      setBaseUrl(cfg.baseUrl);
      setModel(cfg.model);
      setHasCustomKey(Boolean(cfg.apiKey));
    };
    window.addEventListener('miha-ai-config-updated', syncConfig);
    return () => window.removeEventListener('miha-ai-config-updated', syncConfig);
  }, []);

  const runPrompt = async (promptText, opts = {}) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    // Sin clave propia y sin decisión sobre el respaldo gratuito, se pide
    // consentimiento la primera vez ANTES de enviar nada a un tercero.
    const cfg = getAIConfig();
    if (!cfg.apiKey && cloudOptIn === null && opts.allowCloudFree === undefined) {
      setPendingPrompt(clean);
      setShowCloudConsent(true);
      return;
    }

    const nextHistory = [...messages, { role: 'user', content: clean }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const apiMessages = nextHistory
        .filter((m, idx) => !(idx === 0 && m.role === 'assistant'))
        .slice(-10)
        .map(({ role, content }) => ({ role, content }));

      const { content, modelUsed } = await sendMihaAIChat({
        messages: apiMessages,
        section,
        allowCloudFree: opts.allowCloudFree ?? cloudOptIn === 'yes',
      });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content, modelUsed },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const resolveCloudConsent = (accept) => {
    const value = accept ? 'yes' : 'no';
    setPollinationsOptIn(value);
    setCloudOptIn(value);
    setShowCloudConsent(false);
    const pending = pendingPrompt;
    setPendingPrompt(null);
    if (pending) runPrompt(pending, { allowCloudFree: accept });
  };

  useEffect(() => {
    const handleOpenEvent = (e) => {
      const { prompt, autoSend } = e.detail || {};
      onOpen?.();
      if (prompt) {
        if (autoSend) {
          setTimeout(() => runPrompt(prompt), 80);
        } else {
          setInput(prompt);
        }
      }
    };
    window.addEventListener('miha-ai-open', handleOpenEvent);
    return () => window.removeEventListener('miha-ai-open', handleOpenEvent);
  });

  const handleSaveSettings = (e) => {
    e.preventDefault();
    saveAIConfig({ apiKey, baseUrl, model });
    setHasCustomKey(Boolean(apiKey.trim()));
    setTestStatus('Preferencias guardadas en este navegador ✅');
    setTimeout(() => setShowSettings(false), 700);
  };

  const handleTestConnection = async () => {
    saveAIConfig({ apiKey, baseUrl, model });
    setHasCustomKey(Boolean(apiKey.trim()));
    setTestStatus('Probando respuesta...');
    const { content, modelUsed } = await sendMihaAIChat({
      messages: [{ role: 'user', content: 'Responde solo: "Lista para ayudar a Miha ✨"' }],
      section,
      allowCloudFree: cloudOptIn === 'yes',
    });
    setTestStatus(`OK (${modelUsed}): ${content.slice(0, 60)}`);
  };

  if (!isOpen) return null;

  const quickPrompts = QUICK_PROMPTS_BY_SECTION[section] || QUICK_PROMPTS_BY_SECTION.dashboard;

  return (
    <div className="fixed inset-0 z-[9999] flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md h-full bg-gradient-to-b from-[#0F0A1A] via-[#1a102b] to-[#0F0A1A] border-l border-rosa/40 shadow-2xl flex flex-col">
        {/* Cabecera */}
        <div className="p-4 border-b border-mint/20 flex items-center justify-between gap-2 bg-[#1a1a2e]/80">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-mint to-rosa flex items-center justify-center text-lg shadow-lg">
              ✨
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                Miha IA
                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-mint/20 text-mint border border-mint/40">
                  {hasCustomKey ? 'IA Propia ✨' : 'Siempre lista ✨'}
                </span>
              </h2>
              <p className="text-[11px] text-gray-400">
                Asistente personal · sección {section}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowSettings((v) => !v)}
              title="Opciones avanzadas de servidor IA (opcional)"
              className={`px-2 py-1.5 rounded-lg text-xs border transition-all ${
                showSettings
                  ? 'bg-lilac/25 border-lilac text-white'
                  : 'bg-[#0F0A1A]/70 border-lilac/30 text-gray-400 hover:text-white'
              }`}
            >
              ⚙️
            </button>
            <button
              onClick={() =>
                setMessages([
                  {
                    role: 'assistant',
                    content: 'Chat reiniciado. ¿En qué te ayudo ahora, Miha?',
                  },
                ])
              }
              title="Limpiar chat"
              className="px-2.5 py-1.5 rounded-lg text-xs bg-[#0F0A1A]/70 border border-mint/20 text-gray-300 hover:text-white"
            >
              🧹
            </button>
            <button
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-[#0F0A1A]/70 border border-rosa/30 text-rosa hover:bg-rosa/20"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Panel de configuración opcional */}
        {showSettings && (
          <form
            onSubmit={handleSaveSettings}
            className="p-4 bg-[#1a1a2e]/95 border-b border-lilac/30 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-mint">Servidor IA propio (opcional)</span>
              <span className="text-[10px] text-gray-400">Sin clave usa modo gratis</span>
            </div>
            <div>
              <label className="block text-gray-300 mb-1">
                API Key opcional (`freellmapi-...`) — se guarda solo en este navegador
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Opcional: déjalo vacío para modo automático"
                className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-lilac/40 text-white focus:outline-none focus:border-mint"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-gray-300 mb-1">Endpoint base</label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="/v1"
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-lilac/40 text-white focus:outline-none focus:border-mint"
                />
              </div>
              <div>
                <label className="block text-gray-300 mb-1">Modelo</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="auto"
                  className="w-full px-3 py-2 rounded-lg bg-[#0F0A1A] border border-lilac/40 text-white focus:outline-none focus:border-mint"
                />
              </div>
            </div>
            {testStatus && <p className="text-mint text-[11px]">{testStatus}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={handleTestConnection}
                className="px-3 py-2 rounded-lg bg-[#0F0A1A] border border-mint/40 text-mint font-semibold hover:bg-mint/10"
              >
                Probar
              </button>
            </div>
          </form>
        )}

        {/* Sugerencias rápidas por sección */}
        <div className="px-4 py-2.5 border-b border-mint/10 flex gap-2 overflow-x-auto">
          {quickPrompts.map((q) => (
            <button
              key={q}
              onClick={() => runPrompt(q)}
              disabled={loading}
              className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-[#1a1a2e] border border-lilac/30 text-lilac hover:border-mint hover:text-mint transition-all"
            >
              ✨ {q.length > 42 ? `${q.slice(0, 42)}…` : q}
            </button>
          ))}
        </div>

        {/* Mensajes */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-mint/25 to-rosa/25 border border-rosa/40 text-white'
                    : 'bg-[#1a1a2e]/90 border border-mint/25 text-gray-100'
                }`}
              >
                {msg.content}
              </div>
              {msg.role === 'assistant' && idx > 0 && (
                <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-gray-400">
                  {msg.modelUsed && <span>{msg.modelUsed}</span>}
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(msg.content);
                      setCopiedIdx(idx);
                      setTimeout(() => setCopiedIdx(null), 1500);
                    }}
                    className="hover:text-mint"
                  >
                    {copiedIdx === idx ? 'Copiado ✓' : 'Copiar'}
                  </button>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="px-3.5 py-2.5 rounded-2xl bg-[#1a1a2e]/90 border border-mint/25 text-xs text-mint animate-pulse">
                Miha IA está pensando… ✨
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runPrompt(input);
          }}
          className="p-3 border-t border-mint/20 bg-[#1a1a2e]/80 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pregúntame lo que quieras, Miha ✨"
            className="flex-1 px-3 py-2.5 rounded-xl bg-[#0F0A1A] border border-lilac/40 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-mint"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold text-sm disabled:opacity-40"
          >
            Enviar
          </button>
        </form>

        {/* Consentimiento del respaldo gratuito (primera vez, sin clave propia) */}
        {showCloudConsent && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/70 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cloud-consent-title"
          >
            <div className="max-w-sm w-full rounded-2xl bg-[#1a1a2e] border border-lilac/40 p-5 text-sm text-gray-200 space-y-3">
              <h3 id="cloud-consent-title" className="font-bold text-white">
                Respaldo gratuito de terceros
              </h3>
              <p>
                Sin clave propia, Miha IA puede usar un respaldo gratuito que envía la
                conversación completa a <strong>text.pollinations.ai</strong> (un tercero).
                Si prefieres, usa solo el motor integrado en este navegador: funciona
                siempre, sin enviar nada fuera.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => resolveCloudConsent(true)}
                  className="flex-1 py-2 rounded-lg bg-gradient-to-r from-mint to-rosa text-[#0F0A1A] font-bold"
                >
                  Sí, usar respaldo gratuito
                </button>
                <button
                  type="button"
                  onClick={() => resolveCloudConsent(false)}
                  className="flex-1 py-2 rounded-lg bg-[#0F0A1A] border border-lilac/40 text-gray-200 font-semibold"
                >
                  No, solo integrado
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
