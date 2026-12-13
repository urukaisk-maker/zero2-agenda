import DOMPurify from 'dompurify';

// Sanitiza HTML antes de renderizarlo con dangerouslySetInnerHTML.
// Usado para contenido de terceros (Wikipedia, Spoonacular) y para el HTML
// del editor del usuario (diario, cápsulas de tiempo) — evita XSS almacenado.
// Conserva las etiquetas/atributos estándar de HTML (incluido style/class de
// Quill) y elimina scripts, handlers (onerror...) y URL javascript:.
export function sanitizeHtml(html) {
  if (html == null) return '';
  return DOMPurify.sanitize(String(html), { USE_PROFILES: { html: true } });
}

export default sanitizeHtml;
