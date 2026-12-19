// The game is the Empire OS app (owner, 2026-12-13: "the realistic city is Empire OS now… the game is the whole app").
// Inside the app the page runs in a WebView that gives it window.ReactNativeWebView; a building, a persona or a phone app
// asks the app to open one of its screens (src/screens/GameScreen.js routes the message). In a plain browser there is no app
// to open, so the caller says so instead.
export const inApp = () => !!(window.ReactNativeWebView && window.ReactNativeWebView.postMessage);
const post = (m) => window.ReactNativeWebView.postMessage(JSON.stringify(m));
// route: one of the app's screens (HUD, Content, Laboratory, Leads, Analytics, Settings, Command)
export function openRoute(route, params) { if (!inApp()) return false; post({ type: 'open', route, params: params || null }); return true; }
export function openUrl(url) { if (inApp()) post({ type: 'openUrl', url }); else window.open(url, '_blank', 'noopener'); }
// What each place opens, and what it's called in the game.
export const ROUTES = {
  studio: { route: 'Content', name: 'The Studio', what: 'the content queue', label: '🎬 Open the Studio' },
  lab: { route: 'Laboratory', name: 'The Laboratory', what: 'the Laboratory', label: '🔬 Open the Laboratory' },
  leads: { route: 'Leads', name: 'Leads', what: "S.C.O.U.T.'s leads", label: '📈 Show me the leads' },
  analytics: { route: 'Analytics', name: 'Analytics', what: "P.U.L.S.E.'s analytics", label: '📊 Show me the analytics' },
  hud: { route: 'HUD', name: 'The HUD', what: 'the full HUD' },
  settings: { route: 'Settings', name: 'Settings', what: 'Empire OS settings' },
};
export const SITE = 'https://tarellbempire.com';
// The app answers some asks back (GameScreen injects window.__fromApp({id, …})): the mic and the personas' voices (talkbox.js).
const waiting = {}; let seq = 0;
if (typeof window !== 'undefined') window.__fromApp = (m) => { const w = m && waiting[m.id]; if (!w) return; delete waiting[m.id]; clearTimeout(w.t); w.res(m); };
function ask(type, extra, ms) { return new Promise((res) => { const id = ++seq; waiting[id] = { res, t: setTimeout(() => { delete waiting[id]; res({ error: 'The app did not answer (update Empire OS).' }); }, ms) }; post({ type, id, ...extra }); }); }
// record until he goes quiet; resolves {text} or {error}
// long: no time limit and no silence stop (he ends it with stopListening); waits as long as he talks
export function listen(opts = {}) { const long = !!(opts && opts.long); return inApp() ? ask('listen', long ? { long } : {}, long ? 24 * 3600e3 : 150e3) : Promise.resolve({ error: 'The mic works inside the Empire OS app.' }); }
export function stopListening(discard = false) { if (inApp()) post({ type: 'listenStop', discard }); }
// a reply out loud in that persona's own voice (userText = what he said, for A.R.A.'s script pass)
export function say(persona, text, userText = '') { if (inApp()) post({ type: 'speak', persona, text, userText }); }
// Phone calls (call.js). What this app can do: {call} tells when a voice has finished, {people} has voices for people he met.
export function callCaps() { return inApp() ? ask('voiceCaps', {}, 1500).then((r) => (r && r.call ? r : {})) : Promise.resolve({}); }
// the live line (an app with {live}): the app runs the whole call and reports back through window.__appEvent {type:'call', …}
export function callLive(m) { post({ type: 'callStart', ...m }); }
export function callLiveDo(type, on) { if (inApp()) post({ type, on: !!on }); }
export function callListen() { return ask('listen', { call: true }, 150e3); }
// resolves when the reply has been heard (an older app never says so: wait for the voice to be made and said; opening the mic too soon cuts it off)
export function callSay(persona, text, { userText = '', who = null, raw = false, caps = {} } = {}) {
  if (caps && caps.call) return ask('speak', { persona, text, userText, who, raw }, 10e3 + text.length * 200 + 60e3);
  post({ type: 'speak', persona, text, userText }); return new Promise((r) => setTimeout(r, (persona === 'ara' && !raw ? 11000 : 5500) + text.length * 88));
}
export function hush() { if (inApp()) post({ type: 'hush' }); }
// Speak: the app's own chat screen with that persona in a window beside them (GameScreen); it answers with
// window.__appEvent({type:'chatOpened', frac}) / ({type:'chatClosed'}).
// say: something he tapped in the pie menu (a topic, an update): it goes out as his message in that window
export function openChat(persona, say) { if (inApp()) post({ type: 'chat', persona, ...(say ? { say } : {}) }); }
// he is being told their answer on a call: the app's chat doesn't read it out again when he opens it
export function heard(persona) { if (inApp()) post({ type: 'heard', persona }); }
export function closeChat() { if (inApp()) post({ type: 'chatClose' }); }
