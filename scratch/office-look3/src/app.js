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
