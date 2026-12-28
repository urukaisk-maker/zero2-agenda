// Logger único de la app (sustituye a los console.* desperdigados).
//
// - error/warn: siempre se imprimen (con prefijo [miha]) también en
//   producción, para no perder fallos reales en la consola de la usuaria.
// - info/debug: solo en desarrollo (import.meta.env.DEV), para que la
//   consola en producción quede limpia de ruido.

function emit(method, args) {
  console[method]('[miha]', ...args);
}

export const logger = {
  debug: (...args) => {
    if (import.meta.env.DEV) emit('debug', args);
  },
  info: (...args) => {
    if (import.meta.env.DEV) emit('info', args);
  },
  warn: (...args) => emit('warn', args),
  error: (...args) => emit('error', args),
};

export default logger;
