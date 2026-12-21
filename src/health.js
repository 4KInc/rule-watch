// Last success, last error and rate-limit state for each outside source, stored in KVS so the
// Get started page can show whether the background work is healthy. Recording never throws:
// a failure to write health must not stop the work itself.
import { kvs } from '@forge/kvs';

// Forge can reuse a warm runtime between runs, so this is a time, not a flag: at most one success
// write per source every five minutes.
const lastWrite = new Map();

export async function healthOk(source) {
  if (Date.now() - (lastWrite.get(source) || 0) < 5 * 60 * 1000) return;
  lastWrite.set(source, Date.now());
  try {
    const h = (await kvs.get(`health:${source}`)) || {};
    await kvs.set(`health:${source}`, { ...h, lastOk: new Date().toISOString(), limitedAt: null });
  } catch (e) { console.warn(`health ${source}: ${e.message}`); }
}

export async function healthError(source, err, { limited = false } = {}) {
  lastWrite.delete(source);
  try {
    const h = (await kvs.get(`health:${source}`)) || {};
    const at = new Date().toISOString();
    await kvs.set(`health:${source}`, { ...h, lastError: { at, text: String(err?.message || err).slice(0, 160) }, limitedAt: limited ? at : (h.limitedAt || null) });
  } catch (e) { console.warn(`health ${source}: ${e.message}`); }
}

export async function getHealth(sources) {
  const out = {};
  for (const s of sources) out[s] = (await kvs.get(`health:${s}`)) || null;
  return out;
}
