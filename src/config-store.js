// On-site configuration: the text, pictures and timings the client can change through the hidden
// settings dialog (Ctrl+Alt+D). The defaults are content.js and the bundled images.
//
// Where a saved configuration lives:
// - Opened through serve_exhibit.py (http://localhost:4187/): config/exhibit-config.json in the
//   exhibit folder, which survives browser resets and can be copied to another machine; plus a copy
//   in the browser.
// - index.html opened straight from disk: in the browser only (IndexedDB). Export a backup from the
//   dialog in that case.
// When both exist, the folder copy wins.
import { TITLE, SUBTITLE, THEMES } from './content.js';

export const CONFIG_VERSION = 1;
export const DEFAULT_TIMING = { idleSeconds: 30, demoSeconds: 6 };
const SERVER_URL = 'api/config';
const DB_NAME = 'exhibit-config', STORE = 'config', KEY = 'current';
const served = location.protocol === 'http:' || location.protocol === 'https:';

export function defaultConfig() {
  return {
    version: CONFIG_VERSION,
    title: TITLE,
    subtitle: SUBTITLE,
    background: null, // null = the bundled background; otherwise an image data URL
    timing: { ...DEFAULT_TIMING },
    themes: THEMES.map(theme => ({ ...structuredClone(theme), cubeIcon: null })), // cubeIcon: null = bundled icon
  };
}

// A configuration is used only if it has the expected shape; anything missing is filled from the defaults.
export function normalizeConfig(config) {
  if (!config || typeof config !== 'object' || config.version !== CONFIG_VERSION) return null;
  if (!Array.isArray(config.themes) || config.themes.length !== THEMES.length) return null;
  if (!config.themes.every(theme => theme && Array.isArray(theme.blocks))) return null;
  const fallback = defaultConfig();
  const seconds = (value, min, max, otherwise) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : otherwise;
  };
  return {
    ...fallback,
    ...config,
    title: String(config.title ?? fallback.title),
    subtitle: String(config.subtitle ?? fallback.subtitle),
    timing: {
      idleSeconds: seconds(config.timing?.idleSeconds, 5, 3600, DEFAULT_TIMING.idleSeconds),
      demoSeconds: seconds(config.timing?.demoSeconds, 4, 600, DEFAULT_TIMING.demoSeconds),
    },
    themes: config.themes.map((theme, index) => ({
      ...fallback.themes[index],
      ...theme,
      id: fallback.themes[index].id,
      cubeIcon: theme.cubeIcon || null,
    })),
  };
}

// ---- browser copy (IndexedDB) ----
function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function dbRun(mode, action) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}
const dbGet = () => dbRun('readonly', store => store.get(KEY));
const dbPut = config => dbRun('readwrite', store => store.put(config, KEY));
const dbDelete = () => dbRun('readwrite', store => store.delete(KEY));

// ---- folder copy (through serve_exhibit.py) ----
async function serverGet() {
  if (!served) return null;
  const response = await fetch(SERVER_URL, { cache: 'no-store' });
  return response.ok ? response.json() : null;
}
async function serverSend(method, config) {
  if (!served) return false;
  const response = await fetch(SERVER_URL, {
    method,
    headers: config ? { 'Content-Type': 'application/json' } : {},
    body: config ? JSON.stringify(config) : undefined,
  });
  if (!response.ok) throw new Error(`服务器返回 ${response.status}`);
  return true;
}

// Returns { config, source }, source being 'folder', 'browser' or 'default'.
export async function loadConfig() {
  try {
    const config = normalizeConfig(await serverGet());
    if (config) return { config, source: 'folder' };
  } catch { /* no server, or an unreadable file: try the browser copy */ }
  try {
    const config = normalizeConfig(await dbGet());
    if (config) return { config, source: 'browser' };
  } catch { /* storage unavailable */ }
  return { config: defaultConfig(), source: 'default' };
}

// Saves to every place available. Returns { folder, browser } (true = saved, false = not
// available, or an Error). Throws if nothing could be saved.
export async function saveConfig(config) {
  const result = { folder: false, browser: false };
  try { result.folder = await serverSend('POST', config); } catch (error) { result.folder = error; }
  try { await dbPut(config); result.browser = true; } catch (error) { result.browser = error; }
  if (result.folder !== true && result.browser !== true) {
    throw (result.folder instanceof Error ? result.folder : result.browser) || new Error('无法保存');
  }
  return result;
}

export async function resetConfig() {
  const errors = [];
  try { await serverSend('DELETE'); } catch (error) { errors.push(error); }
  try { await dbDelete(); } catch (error) { errors.push(error); }
  if (errors.length === 2) throw errors[0];
}
