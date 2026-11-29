// Which OpenAI image model to use, picked at runtime (gpt-image-1 was retired 2026-11-28:
// "The model 'gpt-image-1' does not exist"). Order: env OPENAI_IMAGE_MODEL, then
// app_settings.openai_image_model, then GET /v1/models filtered to image models (newest /
// best first, cached 24 h), then DEFAULT_MODEL. OpenAI only.
const DEFAULT_MODEL = 'gpt-image-2.6-sunburst';
const TTL_MS = 24 * 3600 * 1000;
let cache = { at: 0, id: null };

// Higher = better. gpt-image-<major>.<minor>-<name>; sunburst before flare; mini/nano last.
function rank(id) {
  const m = /^gpt-image-(\d+)(?:\.(\d+))?(?:-([a-z0-9-]+))?/.exec(id);
  if (!m) return -1;
  const v = Number(m[1]) * 1000 + Number(m[2] || 0);
  const name = m[3] || '';
  const tier = /mini|nano|lite/.test(name) ? 0 : name === 'flare' ? 1 : 2;
  return v * 10 + tier;
}
const isImageModel = (id) => /^gpt-image-/.test(id) && !/(preview|snapshot|\d{4}-\d{2}-\d{2})$/.test(id);
function pickNewest(ids) {
  const list = ids.filter(isImageModel).sort((a, b) => rank(b) - rank(a));
  return list[0] || null;
}

async function listModels(key, doFetch) {
  const res = await doFetch('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`models ${res.status}`);
  const j = await res.json();
  return (j.data || []).map((m) => m.id);
}

async function savedSetting() {
  try { return String((await require('./syncStore').getSetting('openai_image_model', '')) || '').trim(); } catch { return ''; }
}

// opts: { fetch, refresh } — refresh ignores the cache and the saved choices.
async function imageModel(opts = {}) {
  const doFetch = opts.fetch || fetch;
  if (!opts.refresh) {
    if (process.env.OPENAI_IMAGE_MODEL) return process.env.OPENAI_IMAGE_MODEL.trim();
    const s = opts.setting !== undefined ? opts.setting : await savedSetting();
    if (s) return s;
    if (cache.id && Date.now() - cache.at < TTL_MS) return cache.id;
  }
  try {
    const id = pickNewest(await listModels(process.env.OPENAI_API_KEY, doFetch));
    if (id) { cache = { at: Date.now(), id }; return id; }
  } catch (e) { console.warn(`artwork model list failed: ${e.message}`); }
  return cache.id || DEFAULT_MODEL;
}

const modelMissing = (status, msg) => (status === 404 || status === 400) && /does not exist|not found|no such model|unknown model/i.test(msg || '');
const resetCache = () => { cache = { at: 0, id: null }; };

// Rough per-image cost (USD) for the estimate in receipts: GPT-Image-2 high 1024x1024 was
// $0.211 (low .006, medium .053); output is $30 / 1M tokens, so bigger sizes scale by area.
function costEstimate(quality = 'high', size = '1024x1024') {
  const base = { low: 0.006, medium: 0.053, high: 0.211 }[quality] || 0.211;
  const [w, h] = String(size).split('x').map(Number);
  const area = w && h ? (w * h) / (1024 * 1024) : 1;
  return Math.round(base * area * 1000) / 1000;
}

module.exports = { DEFAULT_MODEL, imageModel, pickNewest, modelMissing, resetCache, costEstimate, rank };
