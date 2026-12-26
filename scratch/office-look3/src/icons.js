// The game's own line icons (owner, 2026-12-17: "make it look like a modern game"). Drawn for this game on a 24×24 grid,
// 1.8 px round strokes, no outside icon set and nothing fetched at runtime. `svg(name)` gives the markup for an inline
// icon; `maskUrl(name)` gives a CSS url() so a button can wear the icon through mask-image (its text stays untouched,
// which matters: other code rewrites some button labels, and the tests read them).
const P = {
  time: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  tower: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M3 21h18"/><path d="M9.5 7h1.5M13 7h1.5M9.5 10.5h1.5M13 10.5h1.5M9.5 14h1.5M13 14h1.5"/><path d="M10.5 21v-3.5h3V21"/>',
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  places: '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.4v.6"/><circle cx="12" cy="16.9" r=".7" fill="currentColor" stroke="none"/>',
  bag: '<path d="M5.2 11.2a6.8 6.8 0 0 1 13.6 0v7.6a2.4 2.4 0 0 1-2.4 2.4H7.6a2.4 2.4 0 0 1-2.4-2.4z"/><path d="M9 4.9V4a1.6 1.6 0 0 1 1.6-1.6h2.8A1.6 1.6 0 0 1 15 4v.9M8.4 21.2v-5.6a1.4 1.4 0 0 1 1.4-1.4h4.4a1.4 1.4 0 0 1 1.4 1.4v5.6M9.4 9.6h5.2M10.6 17h2.8"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.8 18.6h2.4"/>',
  empire: '<path d="M3.5 8.5 7.8 12 12 5.5l4.2 6.5 4.3-3.5L19 18.5H5z"/><path d="M5.5 21h13"/>',
  households: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20.5c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.2" cy="9" r="2.5"/><path d="M16.6 14.2c2.6.3 4.4 2.5 4.4 5.3"/>',
  life: '<path d="m12 3.2 2.6 5.4 5.9.8-4.3 4.1 1.1 5.8L12 16.5l-5.3 2.8 1.1-5.8-4.3-4.1 5.9-.8z"/>',
  build: '<path d="M13.5 7.5 4.6 16.4a2 2 0 0 0 0 2.8l.2.2a2 2 0 0 0 2.8 0l8.9-8.9"/><path d="M11.5 5.5 14 3h3.5L21 6.5 18.5 13l-7-7.5z"/>',
  car: '<path d="M4.5 15.5V12l2-4.7A2 2 0 0 1 8.3 6h7.4a2 2 0 0 1 1.8 1.3l2 4.7v3.5"/><rect x="3" y="11.5" width="18" height="5.5" rx="1.6"/><path d="M5.5 17v2.2M18.5 17v2.2"/><circle cx="7.3" cy="14.2" r=".9" fill="currentColor" stroke="none"/><circle cx="16.7" cy="14.2" r=".9" fill="currentColor" stroke="none"/>',
  wallsup: '<path d="M3.5 20.5h17"/><path d="M6 20.5V5h12v15.5"/><path d="M6 9.5h12M6 14h12M12 5v4.5M9 9.5V14M15 9.5V14M12 14v6.5"/>',
  wallscut: '<path d="M3.5 20.5h17"/><path d="M6 20.5V5h5.5v15.5"/><path d="M13.5 20.5v-4.5H18v4.5"/><path d="M6 9.5h5.5M6 14h5.5"/>',
  wallsdown: '<path d="M3.5 20.5h17"/><path d="M6 20.5V16h12v4.5"/><path d="M12 16v4.5"/><path d="M9 8l3 3 3-3M12 4v7"/>',
  levelup: '<path d="m5 14.5 7-7 7 7"/>',
  leveldown: '<path d="m5 9.5 7 7 7-7"/>',
  zoomin: '<path d="M12 5v14M5 12h14"/>',
  zoomout: '<path d="M5 12h14"/>',
  rotl: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M3.5 3.5V8h4.5"/>',
  rotr: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.5 3.5V8H16"/>',
  center: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.8v3M12 19.2v3M1.8 12h3M19.2 12h3"/>',
  bhand: '<path d="M8 12.500V5.800a1.500 1.500 0 0 1 3 0v5M11 10.500V4.500a1.500 1.500 0 0 1 3 0v6M14 10.800V6a1.500 1.500 0 0 1 3 0v8.500c0 3.600-2.400 6-5.700 6-2.500 0-4-1.100-5.200-3.200L4 13.500a1.500 1.500 0 0 1 2.500-1.600L8 14"/>',
  bshop: '<path d="M4.500 11V8.500a2.500 2.500 0 0 1 2.500-2.500h10a2.500 2.500 0 0 1 2.500 2.500V11"/><path d="M3 12.500a2 2 0 0 1 4 0V14h10v-1.500a2 2 0 0 1 4 0V18H3zM5.500 18v2M18.500 18v2"/>',
  bcopy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M15.500 5.500v-.500A1.500 1.500 0 0 0 14 3.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500h.500"/>',
  bsell: '<path d="M12 3.500v17M16.500 7.200C15.800 5.800 14.200 5 12 5c-2.600 0-4.500 1.200-4.500 3.300 0 4.700 9.300 2.300 9.300 7.200 0 2.200-2 3.500-4.800 3.500-2.500 0-4.300-1-5-2.700"/>',
  bpaint: '<rect x="4" y="3.500" width="13.500" height="5.500" rx="1.500"/><path d="M17.500 6.200h2.500v5.300h-8V15"/><rect x="10.300" y="15" width="3.400" height="6" rx="1.200"/>',
  bdye: '<path d="M12 3.200c3.200 4 5.800 7 5.800 10.300a5.800 5.800 0 0 1-11.600 0C6.200 10.200 8.800 7.200 12 3.200z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
  bfloor: '<path d="M3.500 15.500 12 10l8.500 5.500L12 21z"/><path d="m7.700 12.700 8.600 5.600M16.300 12.700l-8.600 5.600"/><path d="M12 3v4M10 5.200 12 7l2-1.800"/>',
  bwall: '<path d="M3.500 5.500h17v13h-17zM3.500 9.800h17M3.500 14.200h17M9 5.500v4.300M15 5.500v4.300M6.500 9.800v4.400M12 9.800v4.400M17.500 9.800v4.400M9 14.200v4.300M15 14.200v4.300"/>',
  broom: '<path d="M14 4H4v16h16V10"/><path d="M4 13h6M14 13v7"/><path d="M18.500 2.500v6M15.500 5.500h6"/>',
  bdoor: '<path d="M6 21V4.500A1.500 1.500 0 0 1 7.500 3h9A1.500 1.500 0 0 1 18 4.500V21M3.500 21h17"/><circle cx="14.800" cy="12.500" r=".9" fill="currentColor"/>',
  bundo: '<path d="M8.500 5 4 9.500 8.500 14"/><path d="M4 9.500h10a5.500 5.500 0 0 1 0 11H9"/>',
  bredo: '<path d="M15.500 5 20 9.500 15.500 14"/><path d="M20 9.500H10a5.500 5.500 0 0 0 0 11h5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  wallet: '<path d="M4 7.5h14.5A1.5 1.5 0 0 1 20 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M4 7.5 15 4.2l1 3.3"/><path d="M16 13.8h1.5"/>',
  bank: '<path d="M3 9.2 12 4l9 5.2"/><path d="M5 10v7.5M9.7 10v7.5M14.3 10v7.5M19 10v7.5M3 20.5h18"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="m9 21 2.4-6.2L14 17v4M8 11.5l2-3.3 3.6.6 2.4 3.2 2.5.5M11.4 14.8 13 9"/>',
  simbase: '<circle cx="12" cy="7.5" r="3.6"/><path d="M4.5 20.5c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7"/>',
  simbody: '<circle cx="12" cy="4.6" r="2.1"/><path d="M8 9.3c2.6-1 5.4-1 8 0l-1.3 5.2-.9 6.7h-3.6l-.9-6.7z"/>',
  simface: '<path d="M5.5 10.5a6.5 6.5 0 0 1 13 0c0 5-2.9 10-6.5 10s-6.5-5-6.5-10z"/><path d="M9.2 10.8h.8M14 10.8h.8M12 11v3M9.8 16.6c1.4.9 3 .9 4.4 0"/>',
  simskin: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.500 6-9.5 6-9.5-6-9.500-6z"/><circle cx="12" cy="12" r="2.900"/>',
  simhair: '<path d="M6 20.500c-2-3-2-7.500-1.300-10.500C5.600 6 8.400 3.500 12 3.500s6.400 2.500 7.300 6.500c.7 3 .7 7.500-1.300 10.500"/><path d="M8 13.500c0-2.500 1-3.800 4.500-5 .6 1.800 1.800 2.900 3.500 3.500v2.500a4 4 0 0 1-8 0z"/>',
  simclothes: '<path d="m8.500 3.500-5 3 2 4.200 2-.9v10.700h9V9.800l2 .9 2-4.200-5-3c-.5 1.700-1.800 2.700-3.500 2.700s-3-1-3.500-2.700z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="8.700" cy="8.700" r=".9" fill="currentColor"/><circle cx="15.300" cy="15.300" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>',
};
export const ICONS = Object.keys(P);
export function svg(name, size = 22, extra = '') {
  const p = P[name] || P.help;
  return `<svg class="ic ic-${name}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${p}</svg>`;
}
export function maskUrl(name) {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${(P[name] || P.help).replace(/currentColor/g, '#000')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
}
