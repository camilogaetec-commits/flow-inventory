export function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Copia solo los campos permitidos (evita que el cliente escriba stock u otros campos protegidos). */
export function pick(obj = {}, fields) {
  const out = {};
  for (const f of fields) if (obj[f] !== undefined) out[f] = obj[f];
  return out;
}
