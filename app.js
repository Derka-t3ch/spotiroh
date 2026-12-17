/* Spotiroh v4 — l'app des Roh (modules V4 : js/v4/*.js) */
(() => {
'use strict';
const CFG = window.SPOTIROH_CONFIG || {};
const sb = (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase) ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey) : null;
const BUCKET = 'music';

/* ---------- petits outils ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const num = n => { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' M' : n >= 1e4 ? Math.round(n / 1e3) + ' k' : n.toLocaleString('fr-FR'); };
const ago = d => { const s = (Date.now() - new Date(d)) / 1000; if (s < 60) return "à l'instant"; if (s < 3600) return 'il y a ' + Math.floor(s / 60) + ' min'; if (s < 86400) return 'il y a ' + Math.floor(s / 3600) + ' h'; return 'il y a ' + Math.floor(s / 86400) + ' j'; };
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const slugify = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'son';
const loadJSON = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage plein ou privé */ } };
// lien venant d'une notification : seulement une page de l'app (jamais javascript: ni un site externe)
const safeLink = u => { const s = String(u || ''); if (/^#\//.test(s)) return s; try { const x = new URL(s, location.href); if (x.origin === location.origin && /^#\//.test(x.hash)) return x.hash; } catch (e) { /* lien invalide */ } return '#/'; };
const P = d => `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const S2 = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  home: S2('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  top: S2('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  search: S2('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  lib: S2('<path d="M4 4v16M9 4v16M14 4l6 16"/>'),
  up: S2('<path d="M12 16V4M6 10l6-6 6 6M4 20h16"/>'),
  admin: S2('<path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  gear: S2('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  play: P('<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>'),
  pause: P('<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor"/>'),
  next: P('<path d="M16 5h2v14h-2zM5 5l9.5 7L5 19z" fill="currentColor"/>'),
  prev: P('<path d="M6 5h2v14H6zm3.5 7L19 5v14z" fill="currentColor"/>'),
  shuf: S2('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  rep: S2('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'),
  rep1: S2('<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/><path d="M11 10h1v5"/>'),
  heart: S2('<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>'),
  heartF: P('<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z" fill="currentColor"/>'),
  more: P('<circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/>'),
  queue: S2('<path d="M3 6h13M3 12h13M3 18h8M18 14v7l4-3.5z"/>'),
  vol: S2('<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'),
  mute: S2('<path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6"/>'),
  down: S2('<path d="m6 9 6 6 6-6"/>'),
  x: S2('<path d="M18 6 6 18M6 6l12 12"/>'),
  plus: S2('<path d="M12 5v14M5 12h14"/>'),
  share: S2('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>'),
  trash: S2('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'),
  arrUp: S2('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  arrDown: S2('<path d="M12 5v14M19 12l-7 7-7-7"/>'),
  mp3: S2('<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
  edit: S2('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  clock: S2('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  user: S2('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  next2: S2('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  users: S2('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>'),
  userPlus: S2('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>'),
  mic: S2('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>'),
  disc: S2('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/>'),
  bell: S2('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
  radio: S2('<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>'),
  chart: S2('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
  award: S2('<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>'),
  star: S2('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),
  crown: S2('<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>'),
  panel: S2('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>'),
  gift: S2('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>'),
  live: S2('<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 16.2a6 6 0 0 0 0-8.4"/>'),
  spark: S2('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  flow: S2('<path d="M7 8a4 4 0 1 0 0 8c3 0 7-8 10-8a4 4 0 1 1 0 8c-3 0-7-8-10-8z"/>'),
  wave: S2('<path d="M2 12h2l2-6 3 12 3-15 3 15 3-9 2 3h2"/>'),
  fire: S2('<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7z"/>'),
  link: S2('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  focus: S2('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3"/>'),
  pip: S2('<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="7" height="5" rx="1" fill="currentColor"/>'),
  target: S2('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>'),
  kbd: S2('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>'),
};
/* icônes possibles pour les distinctions */
const BICONS = {
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  rocket: '<path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M9 13l2 2M14.5 4.5C17 2 21 3 21 3s1 4-1.5 6.5L13 16l-5-5z"/><circle cx="15.5" cy="8.5" r="1.5"/>',
  wave: '<path d="M2 12h2l2-6 3 12 3-15 3 15 3-9 2 3h2"/>',
  pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  fire: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
  heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
};
const bIcon = (k, size = 16) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BICONS[k] || BICONS.star}</svg>`;
/* un disque (or, platine…) dessiné dans sa couleur */
const discSvg = (c, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="dg${size}${String(c).replace(/\W/g, '')}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".75"/></radialGradient></defs><circle cx="12" cy="12" r="11" fill="url(#dg${size}${String(c).replace(/\W/g, '')})" stroke="rgba(0,0,0,.25)"/><circle cx="12" cy="12" r="7.5" fill="none" stroke="rgba(0,0,0,.18)"/><circle cx="12" cy="12" r="5" fill="none" stroke="rgba(0,0,0,.14)"/><circle cx="12" cy="12" r="2.2" fill="#111"/></svg>`;
const EQ = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>';

/* ---------- état ---------- */
const S = {
  tracks: [], byId: new Map(), week: new Map(), likes: new Set(), playlists: [], pending: 0,
  user: null, profile: null, isAdmin: false, isCreator: false, creatorExists: true,
  badges: [], badgeById: new Map(), pbadges: new Map(), tiers: [], awards: new Map(), likeN: new Map(),
  prevWeek: new Map(), awardAt: new Map(), notifs: [], radio: false, radioItem: null, history: [], scheduled: [], upcoming: [], following: new Set(), sharedPl: [],
  ctx: new Map(), queue: [], qi: -1, upNext: [], curId: null,
  shuffle: false, repeat: 'off', counted: false, sleep: null, loaded: false, publicPl: null,
  fr: { friends: [], incoming: [], outgoing: new Set(), rel: new Map() },
  albums: [], albumById: new Map(), artists: new Map(), mixes: [], home: {},
  // V4
  queueOrig: null, ctxKey: null, flow: null, flowOff: null, flowWhy: new Map(), flowPivot: false,
  bt: null, focus: false, topGenre: '', routeExtra: null,
};
/* ---------- V4 : moteur audio (deux platines, crossfade, gapless, normalisation) ---------- */
const V4 = { G: window.SpotirohListenGuard, T: window.SpotirohTaste, B: window.SpotirohBlindTest, AE: window.SpotirohAudioEngine, AA: window.SpotirohAudioAnalysis, R: window.SpotirohRooms, P: window.SpotirohParty, K: window.SpotirohKaraoke };
const engine = new V4.AE.AudioEngine({
  onTime: (c, d) => onEngineTime(c, d),
  onState: () => onEngineState(),
  onBuffering: b => document.documentElement.classList.toggle('buffering', b),
  onEnded: () => onTrackEnded(),
  onError: () => onTrackError(),
  peekNext: () => { const n = peekNext(); const t = n && S.byId.get(n); return t && t.audio_url ? engineTrack(t) : null; },
  onAdvance: (et, kind) => onAutoAdvance(et.id, kind),
  transition: () => transitionFor(),
  onLoudness: (id, lufs, secs) => rememberLoudness(id, lufs, secs),
  onBlocked: () => { updateControls(); toast('Touche ▶ pour lancer la lecture'); },
});
// façade pour le code V3 qui parle encore à « audio » (paroles, radio…)
const audio = {
  get paused() { return engine.paused; }, get currentTime() { return engine.currentTime; }, set currentTime(v) { engine.seek(v); },
  get duration() { return engine.duration; }, get muted() { return engine.muted; },
  play() { engine.play(); return Promise.resolve(); }, pause() { engine.pause(); },
};

/* ---------- préférences d'interface ---------- */
const DEF = { theme: 'dark', accent: '#ff5b2e', tint: true, compact: false, motion: true, shareListening: true, panel: true,
  xf: 0, gapless: true, albumGapless: true, normalize: true, lufs: -14, trim: true, skipFade: true };
let prefs = { ...DEF };
try { const st = JSON.parse(localStorage.getItem('spotiroh.prefs') || '{}'); prefs = { ...DEF, ...st }; if (st.xf == null && (st.dj || st.fade)) prefs.xf = Number(st.dj || st.fade) || 0; } catch (e) {}
const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return [255, 91, 46]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lum = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
function applyPrefs() {
  const d = document.documentElement;
  d.dataset.theme = prefs.theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : prefs.theme;
  d.style.setProperty('--acc', prefs.accent);
  d.style.setProperty('--accInk', lum(hexRgb(prefs.accent)) > 0.55 ? '#1d0a03' : '#ffffff');
  d.dataset.compact = prefs.compact ? 'on' : 'off';
  d.dataset.motion = prefs.motion ? 'on' : 'off';
  document.querySelector('meta[name=theme-color]').content = d.dataset.theme === 'light' ? '#f7f2ed' : '#100d0c';
  applyTint();
}
const syncPrefs = debounce(() => { if (sb && S.profile) sb.from('profiles').update({ prefs }).eq('id', S.profile.id).then(() => {}); }, 1200);
function setPref(k, v) { prefs[k] = v; try { localStorage.setItem('spotiroh.prefs', JSON.stringify(prefs)); } catch (e) {} applyPrefs(); syncPrefs(); if (AUDIO_PREFS.includes(k)) applyAudioPrefs(); }
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => prefs.theme === 'auto' && applyPrefs());

/* couleur de la pochette */
const tints = new Map();
function applyTint() {
  const t = cur() || featured();
  const v = prefs.tint && t && tints.get(t.cover_url);
  document.documentElement.style.setProperty('--tint', v || hexRgb(prefs.accent).join(','));
  if (prefs.tint && t && t.cover_url && !tints.has(t.cover_url)) {
    tints.set(t.cover_url, null);
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 12, 12); const d = x.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; tints.set(t.cover_url, [r / n, g / n, b / n].map(Math.round).join(',')); applyTint(); } catch (e) {} };
    img.src = t.cover_url;
  }
}

/* ---------- interface : toasts, menus, fenêtres ---------- */
function toast(m, opt) {
  const t = document.createElement('div'); t.className = 'toast';
  const s = document.createElement('span'); s.textContent = m; t.appendChild(s);
  if (opt && opt.action) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-act'; b.textContent = opt.action; b.onclick = () => { t.remove(); try { opt.fn(); } catch (e) { /* action déjà caduque */ } }; t.appendChild(b); t.classList.add('has-act'); }
  const box = $('toasts'); while (box.children.length > 2) box.firstChild.remove();
  box.appendChild(t); setTimeout(() => t.remove(), opt && opt.duration ? opt.duration : opt && opt.action ? 5500 : 3000);
}
let menuClose = null;
function openMenu(anchor, items) {
  const m = $('menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : `<button role="menuitem" data-i="${i}"${it.danger ? ' style="color:#e74c3c"' : ''}>${it.icon || ''}<span>${esc(it.label)}</span></button>`).join('');
  m.hidden = false;
  const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
  let x = Math.min(r.right - mw, innerWidth - mw - 8); x = Math.max(8, x);
  let y = r.bottom + 6; if (y + mh > innerHeight - 8) y = Math.max(8, r.top - mh - 6);
  m.style.left = x + 'px'; m.style.top = y + 'px';
  m.onclick = e => { const b = e.target.closest('button[data-i]'); if (!b) return; const it = items[+b.dataset.i]; closeMenu(); it.fn && it.fn(anchor); };
  m.querySelector('button')?.focus();
  setTimeout(() => { menuClose = e => { if (!m.contains(e.target)) closeMenu(); }; document.addEventListener('pointerdown', menuClose); }, 0);
}
function closeMenu() { $('menu').hidden = true; if (menuClose) document.removeEventListener('pointerdown', menuClose); menuClose = null; }
let modalResolve = null, modalFocus = null;
const isTouch = matchMedia('(pointer: coarse)').matches;
function openModal(html, mount) {
  modalFocus = document.activeElement;
  $('modalBody').innerHTML = `<button class="sheet-x" type="button" data-sheetx aria-label="Fermer">${I.x}</button>` + html; $('modal').hidden = false;
  $('modalBody').scrollTop = 0;
  $('modalBody').querySelector('[data-sheetx]').onclick = () => closeModal(null);
  mount && mount($('modalBody'));
  // sur téléphone on n'ouvre pas le clavier d'office : il cachait la fenêtre
  if (isTouch) { $('modalBody').setAttribute('tabindex', '-1'); $('modalBody').focus({ preventScroll: true }); }
  else ($('modalBody').querySelector('input,textarea,button.pill') || $('modalBody')).focus();
}
function closeModal(v) { $('modal').hidden = true; $('modalBody').innerHTML = ''; $('modalBody').className = 'sheet'; const r = modalResolve; modalResolve = null; r && r(v); modalFocus && modalFocus.focus && modalFocus.focus(); }
$('modal').addEventListener('pointerdown', e => { if (e.target === $('modal')) closeModal(null); });
function ask(title, text, ok = 'Confirmer', danger = false) {
  return new Promise(res => { modalResolve = res; openModal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="pill ${danger ? 'danger' : ''}" data-ok>${esc(ok)}</button><button class="pill ghost" data-no>Annuler</button></div>`, b => { b.querySelector('[data-ok]').onclick = () => closeModal(true); b.querySelector('[data-no]').onclick = () => closeModal(false); }); });
}
function promptText(title, label, value = '', ok = 'Valider') {
  return new Promise(res => { modalResolve = res; openModal(`<h2>${esc(title)}</h2><form class="form" style="margin-top:12px"><div class="field"><label for="pt">${esc(label)}</label><input class="input" id="pt" maxlength="60" value="${esc(value)}" required></div><div class="row"><button class="pill">${esc(ok)}</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => { b.querySelector('form').onsubmit = e => { e.preventDefault(); const v = b.querySelector('#pt').value.trim(); if (v) closeModal(v); }; b.querySelector('[data-no]').onclick = () => closeModal(null); }); });
}

/* ---------- données ---------- */
const cur = () => S.byId.get(S.curId) || null;
const artistsOf = t => (t && S.artists.get(t.id)) || [];
const artistText = t => { const a = artistsOf(t); return a.length ? a.map(p => p.username).join(', ') : (t?.artist || 'Les Roh'); };
const artistLinks = t => { const a = artistsOf(t); return a.length ? a.map(p => `<a class="alink" href="#/u/${esc(p.id)}">${esc(p.username)}</a>${cert(p, 14)}`).join(', ') : esc(t?.artist || 'Les Roh'); };
const CERT_SVG = c => `<svg width="SZ" height="SZ" viewBox="0 0 24 24" aria-hidden="true"><path fill="${c}" d="M12 1.5l2.4 1.8 3-.2 1 2.8 2.6 1.6-.6 2.9 1.2 2.8-2.2 2 .1 3-2.9.8-1.5 2.6-2.9-.8L12 22.5l-2.2-2-2.9.8-1.5-2.6-2.9-.8.1-3-2.2-2 1.2-2.8-.6-2.9 2.6-1.6 1-2.8 3 .2z"/><path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/* certifications : 3 niveaux — bleue, or, holo. Rosette à 12 lobes, relief, reflet, coche ombrée */
const CERTS = {
  blue: { name: 'Certifié', c: [['0', '#8fd0ff'], ['.45', '#2f86ff'], ['1', '#1240b8']], color: '#2f86ff' },
  gold: { name: 'Certifié or', c: [['0', '#fff4b8'], ['.3', '#ffd24a'], ['.55', '#e9a400'], ['.8', '#b36b00'], ['1', '#ffd770']], color: '#f5b400', shine: 9 },
  holo: { name: 'Certifié holo', c: [['0', '#ff5b2e'], ['.2', '#ffd166'], ['.4', '#06d6a0'], ['.6', '#3a86ff'], ['.8', '#8338ec'], ['1', '#ff2e93']], color: '#ff2e93', shine: 4 },
};
const ROSETTE = (() => {
  const n = 12, R = 11.6, r = 9.7, f = v => v.toFixed(2); let d = '';
  for (let i = 0; i < n; i++) {
    const a = k => ((i + k) / n) * 2 * Math.PI - Math.PI / 2;
    const p0 = [12 + r * Math.cos(a(0)), 12 + r * Math.sin(a(0))], c = [12 + R * 1.08 * Math.cos(a(.5)), 12 + R * 1.08 * Math.sin(a(.5))], p2 = [12 + r * Math.cos(a(1)), 12 + r * Math.sin(a(1))];
    d += (i ? '' : `M${f(p0[0])} ${f(p0[1])}`) + ` Q${f(c[0])} ${f(c[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
})();
let certUid = 0;
function certSvg(kind, size) {
  const k = CERTS[kind] || CERTS.blue, id = 'ct' + kind + (certUid++);
  const stops = k.c.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  const anim = k.shine ? `<animateTransform attributeName="gradientTransform" type="rotate" values="0 .5 .5;360 .5 .5" dur="${k.shine}s" repeatCount="indefinite"/>` : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" class="certsvg"><defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1">${stops}${anim}</linearGradient>
    <radialGradient id="${id}d" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset=".75" stop-color="#000" stop-opacity=".0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
    <clipPath id="${id}c"><path d="${ROSETTE}"/></clipPath></defs>
    <path d="${ROSETTE}" fill="url(#${id}g)"/>
    <path d="${ROSETTE}" fill="url(#${id}d)"/>
    <circle cx="12" cy="12" r="7.3" fill="none" stroke="rgba(255,255,255,.42)" stroke-width=".7"/>
    <g clip-path="url(#${id}c)"><ellipse cx="8.2" cy="5.6" rx="7" ry="3.1" transform="rotate(-28 8.2 5.6)" fill="#fff" opacity="${kind === 'holo' ? .3 : .38}"/></g>
    <path d="${ROSETTE}" fill="none" stroke="rgba(0,0,0,.22)" stroke-width=".5"/>
    <path d="M7.6 12.6l2.9 2.9 6-6.4" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 .55)"/>
    <path d="M7.6 12.6l2.9 2.9 6-6.4" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const certOnly = (p, size = 18) => p && CERTS[p.verified] ? `<span class="cert c-${p.verified}" title="${CERTS[p.verified].name}" role="img" aria-label="${CERTS[p.verified].name}">${certSvg(p.verified, size)}</span>` : '';
const CROWN = size => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd76a"/><stop offset=".5" stop-color="#ff2e93"/><stop offset="1" stop-color="#7b2ff7"/></linearGradient></defs><path fill="url(#cg)" d="M2.5 7.5 7 11l5-7 5 7 4.5-3.5L19.5 19h-15z"/><rect x="4.5" y="19.5" width="15" height="2.5" rx="1" fill="url(#cg)"/></svg>`;
/* certif + couronne du créateur, partout où un pseudo s'affiche */
const cert = (p, size = 18) => certOnly(p, size) + (p && p.is_creator ? `<span class="cert crown" title="Créateur de Spotiroh" role="img" aria-label="Créateur de Spotiroh">${CROWN(Math.round(size * .95))}</span>` : '');
/* distinctions de rôle (grandes étiquettes) */
const roleBadge = p => !p ? '' : p.is_creator ? `<span class="rbadge creator">${CROWN(15)}Créateur</span>` : p.role === 'admin' ? `<span class="rbadge admin">${I.admin}Admin</span>` : '';
/* disques */
const trackAwards = t => (t && S.awards.get(t.id)) || [];
const awardMini = t => { const a = trackAwards(t)[0]; return a ? `<span class="dmini" title="${esc(a.name)}">${discSvg(a.color, 16)}</span>` : ''; };
const tierOk = (tr, p, l) => tr.active && (tr.min_plays != null || tr.min_likes != null) && (tr.mode === 'and'
  ? (tr.min_plays == null || p >= tr.min_plays) && (tr.min_likes == null || l >= tr.min_likes)
  : (tr.min_plays != null && p >= tr.min_plays) || (tr.min_likes != null && l >= tr.min_likes));
function nextTier(t) {
  const have = new Set(trackAwards(t).map(a => a.id)), p = t.plays || 0, l = S.likeN.get(t.id) || 0;
  const tr = S.tiers.filter(x => x.active && !have.has(x.id) && !tierOk(x, p, l)).sort((a, b) => a.position - b.position)[0];
  if (!tr) return null;
  const parts = [];
  if (tr.min_plays != null) parts.push({ k: 'écoutes', cur: p, goal: tr.min_plays });
  if (tr.min_likes != null) parts.push({ k: 'likes', cur: l, goal: tr.min_likes });
  const ratios = parts.map(x => Math.min(1, x.cur / x.goal));
  const pct = Math.round((tr.mode === 'and' ? Math.min(...ratios) : Math.max(...ratios)) * 100);
  return { tier: tr, parts, pct };
}
/* tout ce qu'un profil a gagné : rôle, distinctions données par l'admin, disques de ses sons */
function earnedOf(p, own) {
  const out = [];
  if (p.is_creator) out.push({ key: 'role:creator', name: 'Créateur', sub: 'Fondateur de Spotiroh', kind: 'role', color: '#ff2e93' });
  else if (p.role === 'admin') out.push({ key: 'role:admin', name: 'Admin', sub: 'Équipe Spotiroh', kind: 'role', color: '#3b82f6' });
  if (CERTS[p.verified]) out.push({ key: 'cert', name: CERTS[p.verified].name, sub: 'Compte vérifié', kind: 'cert', color: CERTS[p.verified].color, cert: p.verified });
  (S.pbadges.get(p.id) || []).forEach(b => out.push({ key: 'badge:' + b.id, name: b.name, sub: b.description || 'Distinction Spotiroh', kind: 'badge', color: b.color, icon: b.icon }));
  (own || []).forEach(t => trackAwards(t).forEach(a => out.push({ key: 'award:' + t.id + ':' + a.id, name: a.name, sub: t.title, kind: 'award', color: a.color, track: t.id })));
  return out;
}
function distIcon(it, size = 22) {
  if (it.kind === 'award') return discSvg(it.color, size);
  if (it.kind === 'role') return it.key === 'role:creator' ? CROWN(size) : `<span style="color:${esc(it.color)}">${I.admin}</span>`;
  if (it.kind === 'cert') return certSvg(it.cert || 'blue', size);
  return `<span style="color:${esc(it.color)}">${bIcon(it.icon, size)}</span>`;
}
const distChipOld = (it, big) => `<${it.track ? `a href="#/track/${esc(it.track)}"` : 'span'} class="dist ${big ? 'big' : ''} k-${it.kind}" style="--dc:${esc(it.color)}" title="${esc(it.name + ' · ' + it.sub)}"><i>${distIcon(it, big ? 34 : 22)}</i><span><b>${esc(it.name)}</b><small>${esc(it.sub)}</small></span></${it.track ? 'a' : 'span'}>`;
/* rareté : Légendaire > Épique > Rare (donne le style de la médaille et l'aura du profil) */
function rarity(it) {
  if (it.key === 'role:creator') return { k: 'leg', l: 'Légendaire' };
  if (it.kind === 'role') return { k: 'epic', l: 'Épique' };
  if (it.kind === 'cert') return it.cert === 'holo' ? { k: 'leg', l: 'Légendaire' } : it.cert === 'gold' ? { k: 'epic', l: 'Épique' } : { k: 'rare', l: 'Rare' };
  if (it.kind === 'award') {
    const tiers = S.tiers.filter(t => t.active).sort((a, b) => (a.min_plays ?? a.min_likes * 3 ?? 0) - (b.min_plays ?? b.min_likes * 3 ?? 0));
    const i = tiers.findIndex(t => it.key.endsWith(':' + t.id)), n = tiers.length;
    return i === n - 1 && n > 1 ? { k: 'leg', l: 'Légendaire' } : i === n - 2 && n > 2 ? { k: 'epic', l: 'Épique' } : { k: 'rare', l: 'Rare' };
  }
  return { k: 'epic', l: 'Épique' };
}
const RANK = { leg: 3, epic: 2, rare: 1 };
// médaille : grande (vitrine) ou petite (liste des distinctions)
function medal(it, size) {
  const r = rarity(it), big = size !== 'sm', tag = it.track ? 'a' : 'div';
  return `<${tag} ${it.track ? `href="#/track/${esc(it.track)}"` : ''} class="medal ${big ? 'lg' : 'sm'} r-${r.k} k-${it.kind}" style="--dc:${esc(it.color)}" title="${esc(it.name + ' · ' + it.sub)}">
    <span class="md-halo"></span><span class="md-sheen"></span>
    <span class="md-ic">${distIcon(it, big ? 56 : 30)}</span>
    <span class="md-txt"><em class="md-r">${r.l}</em><b>${esc(it.name)}</b><small>${esc(it.sub)}</small></span></${tag}>`;
}
const distChip = (it, big) => big ? medal(it) : distChipOld(it);
/* disque encadré (comme les vrais disques d'or accrochés au mur) */
function plaque(t, a) {
  const at = S.awardAt.get(t.id + ':' + a.id), cov = t.cover_url;
  return `<a class="plaque r-${rarity({ kind: 'award', key: 'award:' + t.id + ':' + a.id }).k}" href="#/track/${esc(t.id)}" style="--dc:${esc(a.color)}">
    <span class="pq-frame"><span class="pq-mat">
      <span class="pq-disc">${discSvg(a.color, 150)}${cov ? `<img src="${esc(cov)}" alt="" loading="lazy">` : ''}<i></i></span>
      <span class="pq-sheen"></span>
    </span></span>
    <span class="pq-plate"><em>${esc(a.name)}</em><b>${esc(t.title)}</b><small>${num(t.plays)} écoutes${at ? ' · décerné le ' + new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</small></span></a>`;
}
const NEW_DAYS = 1; // un nouveau son est mis en avant 24 h (réglable par l'admin)
const relType = t => t ? (t.release_type || (t.album_id && S.albumById.get(t.album_id) ? 'album' : 'single')) : 'single';
const albKind = a => a && a.kind === 'ep' ? 'EP' : 'Album';
const relLabel = t => { if (relType(t) !== 'album') return 'Single'; const al = t.album_id && S.albumById.get(t.album_id); return al && al.kind === 'ep' ? 'Titre d\'EP' : 'Titre d\'album'; };
const relTag = t => { const al = t && t.album_id && S.albumById.get(t.album_id); return relType(t) === 'album' && al ? `<a class="rtag album" href="#/album/${esc(al.id)}">${I.disc}${albKind(al)} · ${esc(al.title)}</a>` : `<span class="rtag single">${I.disc}Single${t && t.approved_at ? ' · ' + new Date(t.approved_at).getFullYear() : ''}</span>`; };
const spotDays = () => Number(S.home.spotlightDays) || NEW_DAYS;
const isPinned = t => !!(t && t.spotlight_until && new Date(t.spotlight_until) > Date.now());
const isNew = t => !!t && !t.spotlight_hidden && (isPinned(t) || !!(t.approved_at && (Date.now() - new Date(t.approved_at)) < spotDays() * 864e5));
const spotList = () => S.tracks.filter(isNew).sort((a, b) => (isPinned(b) - isPinned(a)) || new Date(b.approved_at || 0) - new Date(a.approved_at || 0));
const sec = k => !S.home.sections || S.home.sections[k] !== false;
const mixTracks = m => (m.track_ids || []).map(id => S.byId.get(id)).filter(Boolean);
function mixArt(m, cls = 'art') {
  const tr = mixTracks(m).filter(t => t.cover_url).slice(0, 4);
  return `<div class="${cls} mixart" style="--mc:${esc(m.color || '#ff2e93')}">${m.cover_url ? `<img src="${esc(m.cover_url)}" alt="">` : tr.length >= 4 ? `<div class="mosaic">${tr.map(t => `<img src="${esc(t.cover_url)}" alt="" loading="lazy">`).join('')}</div>` : tr[0] ? `<img src="${esc(tr[0].cover_url)}" alt="">` : ''}<span class="mixlabel">${esc(m.title)}</span></div>`;
}
const NEWB = '<span class="newb">Nouveau</span>';
const albumTracks = id => S.tracks.filter(t => t.album_id === id).sort((a, b) => (a.track_no ?? 999) - (b.track_no ?? 999) || (a.position || 0) - (b.position || 0));
const featured = () => S.tracks.find(t => t.slug === 't02') || S.tracks[0] || null;
const art = (t, cls = 'art') => t && t.cover_url ? `<img class="${cls}" src="${esc(t.cover_url)}" alt="" loading="lazy">` : `<div class="${cls} ph" aria-hidden="true">${esc((t?.title || 'R').trim().charAt(0).toUpperCase())}</div>`;
const avatar = (p, size = 40, extra = '') => p && p.avatar_url
  ? `<img class="avatar" src="${esc(p.avatar_url)}" alt="" style="width:${size}px;height:${size}px;object-fit:cover;${extra}">`
  : `<span class="avatar" aria-hidden="true" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px;background:${esc(p?.avatar_color || '#ff5b2e')};${extra}">${esc((p?.username || '?').charAt(0).toUpperCase())}</span>`;
const fileUrl = p => sb.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
const pathOf = url => { const k = '/object/public/' + BUCKET + '/'; const i = String(url || '').indexOf(k); return i < 0 ? null : decodeURIComponent(url.slice(i + k.length)); };

async function loadCatalog() {
  if (sb) {
    const { data, error } = await sb.from('tracks').select('*').eq('status', 'approved').order('position').order('approved_at');
    if (error) { if (!S.loaded) toast('Impossible de charger les sons'); else toast('Hors connexion : tu écoutes la version gardée sur ton appareil'); return; }
    const now = Date.now(), out = t => t.release_at && new Date(t.release_at) > now;
    S.scheduled = data.filter(out); S.tracks = data.filter(t => !out(t));
    const [w, al, ta, mx, hs, bd, pb, tr, aw, lc, up, pw] = await Promise.all([sb.rpc('week_plays'), sb.from('albums').select('*').order('release_date', { ascending: false }), sb.from('track_artists').select('track_id,profile_id,position'), sb.from('mixes').select('*').order('position'), sb.from('site_settings').select('key,value').in('key', ['home', 'radio', 'rewind', 'push', 'karaoke']),
      sb.from('badges').select('*').order('position'), sb.from('profile_badges').select('profile_id,badge_id'), sb.from('award_tiers').select('*').order('position'), sb.from('track_awards').select('track_id,tier_id,awarded_at'), sb.rpc('like_counts'), sb.rpc('upcoming_releases'), sb.rpc('prev_week_plays')]);
    S.prevWeek = new Map(((pw && pw.data) || []).map(r => [r.track_id, r.plays_7d]));
    S.upcoming = up.data || [];
    S.mixes = mx.data || [];
    const set = new Map((hs.data || []).map(r => [r.key, r.value || {}]));
    S.kInst = (set.get('karaoke') || {}).ids || {};
    S.home = set.get('home') || {}; S.radioCfg = { enabled: true, every: 3, announce: true, jingles: [], exclude: [], ...(set.get('radio') || {}) }; S.rewindCfg = set.get('rewind') || { enabled: false }; S.pushKey = (set.get('push') || {}).publicKey || null;
    S.badges = bd.data || []; S.badgeById = new Map(S.badges.map(b => [b.id, b]));
    S.pbadges = new Map(); (pb.data || []).forEach(r => { const b = S.badgeById.get(r.badge_id); if (!b) return; if (!S.pbadges.has(r.profile_id)) S.pbadges.set(r.profile_id, []); S.pbadges.get(r.profile_id).push(b); });
    S.tiers = tr.data || []; const tierById = new Map(S.tiers.map(t => [t.id, t]));
    S.awardAt = new Map((aw.data || []).map(r => [r.track_id + ':' + r.tier_id, r.awarded_at]));
    S.awards = new Map(); (aw.data || []).forEach(r => { const t = tierById.get(r.tier_id); if (!t || !t.active) return; if (!S.awards.has(r.track_id)) S.awards.set(r.track_id, []); S.awards.get(r.track_id).push(t); });
    S.awards.forEach(l => l.sort((a, b) => b.position - a.position));
    S.likeN = new Map((lc.data || []).map(r => [r.track_id, r.likes]));
    S.week = new Map((w.data || []).map(r => [r.track_id, r.plays_7d]));
    S.albums = al.data || []; S.albumById = new Map(S.albums.map(a => [a.id, a]));
    const links = ta.data || []; const pids = [...new Set(links.map(l => l.profile_id))];
    const { data: ap } = pids.length ? await sb.from('profiles').select('id,username,avatar_url,avatar_color,verified,bio,banner_color,banner_url,theme_color,role,is_creator').in('id', pids) : { data: [] };
    const pm = new Map((ap || []).map(p => [p.id, p]));
    S.artists = new Map();
    links.sort((a, b) => a.position - b.position).forEach(l => { const p = pm.get(l.profile_id); if (!p) return; if (!S.artists.has(l.track_id)) S.artists.set(l.track_id, []); S.artists.get(l.track_id).push(p); });
  } else {
    try {
      const d = await (await fetch('tracks.json')).json();
      S.tracks = (d.tracks || []).map((t, i) => ({ id: t.id, slug: t.id, title: t.title, artist: (d.album && d.album.artist) || 'Les Roh', audio_url: 'audio/' + t.id + '.m4a', cover_url: 'covers/' + t.id + '.jpg', duration: t.duration, plays: 0, position: i + 1, approved_at: null }));
    } catch (e) { S.tracks = []; }
  }
  S.byId = new Map(S.tracks.map(t => [t.id, t])); S.allById = new Map([...(S.scheduled || []), ...S.tracks].map(t => [t.id, t]));
  S.loaded = true;
  if (sb) saveCatalog();
}
async function loadMine() {
  if (!sb || !S.user) { S.likes = new Set(); S.playlists = []; S.sharedPl = []; S.following = new Set(); return; }
  const [l, p, f, m] = await Promise.all([
    sb.from('likes').select('track_id').eq('user_id', S.user.id),
    sb.from('playlists').select('*').eq('owner', S.user.id).order('created_at'),
    sb.from('follows').select('artist').eq('follower', S.user.id),
    sb.from('playlist_members').select('playlist_id').eq('profile_id', S.user.id),
  ]);
  S.likes = new Set((l.data || []).map(r => r.track_id));
  S.playlists = p.data || [];
  S.following = new Set((f.data || []).map(r => r.artist));
  const mids = (m.data || []).map(r => r.playlist_id);
  S.sharedPl = mids.length ? ((await sb.from('playlists').select('*, profiles(username)').in('id', mids)).data || []) : [];
  await loadFriends();
}
const PCOLS = 'id,username,avatar_url,avatar_color,bio,fav_track,now_playing,now_playing_at,role,verified,is_creator';
async function loadFriends() {
  S.fr = { friends: [], incoming: [], outgoing: new Set(), rel: new Map() };
  if (!sb || !S.user) return;
  const me = S.user.id;
  const { data } = await sb.from('friendships').select('*');
  const rows = data || []; const ids = [...new Set(rows.map(r => r.requester === me ? r.addressee : r.requester))];
  const { data: ps } = ids.length ? await sb.from('profiles').select(PCOLS).in('id', ids) : { data: [] };
  const pm = new Map((ps || []).map(p => [p.id, p]));
  rows.forEach(r => {
    const other = r.requester === me ? r.addressee : r.requester, prof = pm.get(other); if (!prof) return;
    const st = r.status === 'accepted' ? 'friend' : r.requester === me ? 'sent' : 'received';
    S.fr.rel.set(other, { st, id: r.id });
    if (st === 'friend') S.fr.friends.push(prof); else if (st === 'received') S.fr.incoming.push(prof); else S.fr.outgoing.add(other);
  });
  S.fr.friends.sort((a, b) => listeningNow(b) - listeningNow(a) || a.username.localeCompare(b.username));
}
const listeningNow = p => p && p.now_playing && p.now_playing_at && (Date.now() - new Date(p.now_playing_at)) < 15 * 60000 ? 1 : 0;
async function friendAction(kind, uid) {
  if (needLogin('Connecte-toi pour ajouter des amis.')) return;
  const rel = S.fr.rel.get(uid); let r;
  if (kind === 'add') r = await sb.from('friendships').insert({ requester: S.user.id, addressee: uid });
  else if (kind === 'accept') r = await sb.from('friendships').update({ status: 'accepted', accepted_at: new Date().toISOString() }).eq('id', rel?.id);
  else if (kind === 'decline' || kind === 'cancel') r = await sb.from('friendships').delete().eq('id', rel?.id);
  else if (kind === 'remove') { if (!await ask('Retirer cet ami ?', 'Vous ne verrez plus vos playlists réservées aux amis ni ce que vous écoutez.', 'Retirer', true)) return; r = await sb.from('friendships').delete().eq('id', rel?.id); }
  if (r && r.error) { toast(/duplicate|unique/i.test(r.error.message) ? 'Une demande existe déjà' : 'Action impossible'); }
  else toast({ add: 'Demande d\'ami envoyée', accept: 'Vous êtes maintenant amis !', decline: 'Demande refusée', cancel: 'Demande annulée', remove: 'Ami retiré' }[kind]);
  await loadFriends(); chrome(); route();
}
function followBtn(uid) {
  if (S.user && uid === S.user.id) return '';
  const on = S.following.has(uid);
  return `<button class="pill ${on ? 'ghost' : ''} followb" data-follow="${esc(uid)}" aria-pressed="${on}">${on ? I.heartF + ' Abonné' : I.plus + ' Suivre'}</button>`;
}
async function toggleFollow(uid, btn) {
  if (needLogin('Connecte-toi pour suivre des artistes.')) return;
  const on = S.following.has(uid); btn && (btn.disabled = true);
  const r = on ? await sb.from('follows').delete().eq('follower', S.user.id).eq('artist', uid) : await sb.from('follows').insert({ follower: S.user.id, artist: uid });
  if (r.error) { toast('Action impossible'); btn && (btn.disabled = false); return; }
  on ? S.following.delete(uid) : S.following.add(uid);
  toast(on ? 'Tu ne suis plus cet artiste' : 'Abonné ! Tu seras prévenu de ses sorties 🔔'); route();
}
function friendBtn(uid) {
  if (!S.user || uid === S.user.id) return '';
  const st = S.fr.rel.get(uid)?.st;
  if (st === 'friend') return `<button class="pill ghost" data-fr="remove" data-uid="${esc(uid)}">${I.users} Amis ✓</button>`;
  if (st === 'sent') return `<button class="pill ghost" data-fr="cancel" data-uid="${esc(uid)}">Demande envoyée · annuler</button>`;
  if (st === 'received') return `<button class="pill" data-fr="accept" data-uid="${esc(uid)}">${I.userPlus} Accepter</button><button class="pill ghost" data-fr="decline" data-uid="${esc(uid)}">Refuser</button>`;
  return `<button class="pill" data-fr="add" data-uid="${esc(uid)}">${I.userPlus} Ajouter en ami</button>`;
}
let npSent = null;
function shareNowPlaying(t) {
  if (!sb || !S.user || prefs.shareListening === false || npSent === t.id) return;
  npSent = t.id;
  sb.from('profiles').update({ now_playing: t.id, now_playing_at: new Date().toISOString() }).eq('id', S.user.id).then(() => {});
}
async function loadPending() {
  if (!sb || !S.isAdmin) { S.pending = 0; return; }
  const { count } = await sb.from('tracks').select('id', { count: 'exact', head: true }).eq('status', 'pending');
  S.pending = count || 0;
}

/* ---------- compte ---------- */
async function setSession(session) {
  S.user = session?.user || null; S.profile = null; S.isAdmin = false; S.isCreator = false;
  if (S.user && sb) {
    const { data } = await sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle();
    S.profile = data; S.isCreator = !!data?.is_creator; S.isAdmin = data?.role === 'admin' || S.isCreator;
    if (S.isAdmin && !S.isCreator) { const { data: ex } = await sb.rpc('creator_exists'); S.creatorExists = ex !== false; }
    if (data && data.prefs && Object.keys(data.prefs).length) { prefs = { ...DEF, ...data.prefs }; try { localStorage.setItem('spotiroh.prefs', JSON.stringify(prefs)); } catch (e) {} applyPrefs(); applyAudioPrefs(); }
  }
  await Promise.all([loadMine(), loadPending(), loadNotifs()]);
  if (S.user) bootTaste();
  subNotifs();
  syncPush();
  chrome(); route();
}
/* barre de recherche du haut (ordinateur) */
$('tq').addEventListener('input', () => { S.q = $('tq').value; if (!location.hash.startsWith('#/search')) location.hash = '#/search'; else { if ($('q')) $('q').value = S.q; drawSearch(); } });
$('tq').addEventListener('focus', () => { if (!location.hash.startsWith('#/search')) location.hash = '#/search'; });
$('tq').addEventListener('keydown', e => { if (e.key === 'Escape') { $('tq').value = ''; S.q = ''; $('tq').blur(); if (location.hash.startsWith('#/search')) drawSearch(); } });
/* ---------- glisser-déposer : réordonner une playlist (maintenir sur mobile, clic gauche sur ordi) ---------- */
(() => {
  let st = null, suppressClick = false;
  const NOGRAB = 'button.heart,[data-like],[data-more],.ic,a,input,select';
  const vib = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };
  function begin() {
    const r = st.row.getBoundingClientRect();
    st.active = true; st.dy = st.y0 - r.top;
    st.ghost = st.row.cloneNode(true); st.ghost.classList.add('drag-ghost');
    Object.assign(st.ghost.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' });
    document.body.appendChild(st.ghost);
    st.row.classList.add('drag-src'); document.documentElement.classList.add('dragging');
    vib();
  }
  function move(y) {
    st.ghost.style.top = (y - st.dy) + 'px';
    const rows = [...st.list.children].filter(x => x !== st.row);
    let before = null;
    for (const r of rows) { const b = r.getBoundingClientRect(); if (y < b.top + b.height / 2) { before = r; break; } }
    if (before !== st.row.nextSibling) st.list.insertBefore(st.row, before);
    // défilement automatique près des bords
    const edge = 80; clearInterval(st.scr);
    if (y < edge) st.scr = setInterval(() => scrollBy(0, -12), 16); else if (y > innerHeight - edge - 90) st.scr = setInterval(() => scrollBy(0, 12), 16);
  }
  async function end() {
    clearInterval(st.scr); clearTimeout(st.timer);
    const s0 = st; st = null; document.documentElement.classList.remove('dragging');
    if (!s0.active) return;
    s0.ghost.remove(); s0.row.classList.remove('drag-src');
    suppressClick = true; setTimeout(() => suppressClick = false, 50);
    const ids = [...s0.list.children].map(li => li.dataset.tid);
    s0.list.querySelectorAll('.n').forEach((n, i) => { n.textContent = i + 1; n.dataset.n = i + 1; });
    if (ids.join() === s0.before.join()) return;
    if (s0.list.dataset.sort === 'queue-up') { S.upNext = ids; engine.invalidateNext(); renderSidePanel(); toast('File réordonnée'); return; }
    if (s0.list.dataset.sort === 'queue-next') {
      if (S.repeat === 'all') { const rest = upcomingIds().slice(ids.length); S.queue = [S.queue[S.qi], ...ids, ...rest].filter(Boolean); S.qi = 0; }
      else S.queue = [...S.queue.slice(0, S.qi + 1), ...ids, ...S.queue.slice(S.qi + 1 + ids.length)];
      if (!S.shuffle) S.queueOrig = S.queue.slice();
      engine.invalidateNext(); renderSidePanel(); renderQueue(); toast('File réordonnée'); return;
    }
    S.ctx.set(s0.list.dataset.sortctx, ids);
    if (S.queue.join() === s0.before.join()) { S.queue = ids.slice(); S.qi = Math.max(0, ids.indexOf(S.curId)); renderQueue(); }
    const pid = s0.list.dataset.sort;
    const res = await Promise.all(ids.map((tid, i) => sb.from('playlist_tracks').update({ position: i }).eq('playlist_id', pid).eq('track_id', tid)));
    toast(res.some(r => r.error) ? 'Ordre non enregistré' : 'Ordre enregistré');
  }
  document.addEventListener('pointerdown', e => {
    if (e.button !== 0 || st) return;
    const row = e.target.closest('.sortable > .trk'); if (!row || e.target.closest(NOGRAB)) return;
    const list = row.parentElement;
    st = { row, list, x0: e.clientX, y0: e.clientY, active: false, touch: e.pointerType !== 'mouse', before: [...list.children].map(li => li.dataset.tid), id: e.pointerId };
    if (st.touch) st.timer = setTimeout(() => { if (st && !st.active) { begin(); move(st.y0); } }, 380);
  });
  document.addEventListener('pointermove', e => {
    if (!st || e.pointerId !== st.id) return;
    const dist = Math.hypot(e.clientX - st.x0, e.clientY - st.y0);
    if (!st.active) {
      if (st.touch) { if (dist > 10) { clearTimeout(st.timer); st = null; } return; } // c'était un défilement
      if (dist < 6) return;
      begin();
    }
    e.preventDefault(); move(e.clientY);
  }, { passive: false });
  // pendant un glisser au doigt, la page ne doit pas défiler
  document.addEventListener('touchmove', e => { if (st && st.active) e.preventDefault(); }, { passive: false });
  document.addEventListener('pointerup', e => { if (st && e.pointerId === st.id) end(); });
  document.addEventListener('pointercancel', e => { if (st && e.pointerId === st.id) end(); });
  document.addEventListener('contextmenu', e => { if (st && st.touch) e.preventDefault(); });
  document.addEventListener('click', e => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; } }, true);

  /* ---------- ordinateur : faire défiler les rangées de cartes en glissant avec le clic gauche ---------- */
  let sh = null, shSuppress = false;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = e.target.closest('.shelf, .spots, .showcase, .adm-nav'); if (!el || el.scrollWidth <= el.clientWidth + 2) return;
    sh = { el, x0: e.clientX, sl: el.scrollLeft, moved: false };
  });
  document.addEventListener('pointermove', e => {
    if (!sh) return;
    const dx = e.clientX - sh.x0;
    if (!sh.moved && Math.abs(dx) < 6) return;
    if (!sh.moved) { sh.moved = true; sh.el.classList.add('grabbing'); }
    sh.el.scrollLeft = sh.sl - dx; e.preventDefault();
  });
  document.addEventListener('pointerup', () => { if (!sh) return; if (sh.moved) { shSuppress = true; setTimeout(() => shSuppress = false, 50); } sh.el.classList.remove('grabbing'); sh = null; });
  document.addEventListener('click', e => { if (shSuppress) { e.stopPropagation(); e.preventDefault(); shSuppress = false; } }, true);
  document.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('.shelf, .spots, .sortable')) e.preventDefault(); });
})();
/* ---------- notifications ---------- */
async function loadNotifs() {
  if (!sb || !S.user) { S.notifs = []; return; }
  const { data } = await sb.from('notifications').select('*').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(40);
  S.notifs = data || [];
}
let notifCh = null;
function subNotifs() {
  if (notifCh) { try { sb.removeChannel(notifCh); } catch (e) {} notifCh = null; }
  if (!sb || !S.user) return;
  try {
    notifCh = sb.channel('notifs-' + S.user.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + S.user.id }, p => {
      S.notifs.unshift(p.new); chrome(); notifBanner(p.new); if (!$('notifs').hidden) { $('notifs').hidden = true; openNotifs($('bellBtn')); }
      if (p.new.kind === 'award' || p.new.kind === 'badge') loadCatalog().then(() => route());
    }).subscribe();
  } catch (e) {}
}
/* ---------- notifications push (comme une vraie app) ---------- */
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// 'on' | 'off' | 'denied' | 'install' (iPhone pas installé) | 'unsupported'
async function pushState() {
  if (isIOS && !isStandalone()) return 'install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const reg = await swReady(); const sub = await reg.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'on' : 'off'; } catch (e) { return 'off'; }
}
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, ko) => setTimeout(() => ko(new Error('service worker indisponible')), 4000))]);
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...b].map(c => c.charCodeAt(0))); };
async function pushKey() {
  if (S.pushKey) return S.pushKey;
  try { const r = await fetch(CFG.supabaseUrl + '/functions/v1/push', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.supabaseAnonKey }, body: '{"init":true}' }); S.pushKey = (await r.json()).publicKey; } catch (e) {}
  return S.pushKey;
}
async function savePushSub(sub) {
  const j = sub.toJSON();
  await sb.from('push_subscriptions').delete().eq('endpoint', j.endpoint);
  return sb.from('push_subscriptions').insert({ user_id: S.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ua: navigator.userAgent.slice(0, 200) });
}
async function enablePush() {
  if (needLogin('Connecte-toi pour recevoir les notifications.')) return false;
  const st = await pushState();
  if (st === 'install') { installHelp(true); return false; }
  if (st === 'unsupported') { toast('Ce navigateur ne gère pas les notifications'); return false; }
  if (st === 'denied') { toast('Notifications bloquées : autorise-les dans les réglages du téléphone'); return false; }
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') { toast('Notifications non autorisées'); return false; }
  try {
    const key = await pushKey(); if (!key) throw new Error('clé indisponible');
    const reg = await swReady();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    const { error } = await savePushSub(sub); if (error) throw error;
    try { localStorage.setItem('spotiroh.pushAsked', '1'); } catch (e) {}
    toast('Notifications activées 🔔'); return true;
  } catch (e) { toast('Activation impossible : ' + (e.message || e)); return false; }
}
async function disablePush() {
  try { const reg = await swReady(); const sub = await reg.pushManager.getSubscription(); if (sub) { await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); } } catch (e) {}
  toast('Notifications désactivées sur cet appareil');
}
// l'abonnement change parfois tout seul (navigateur) : on le resynchronise à chaque ouverture
async function syncPush() {
  if (!sb || !S.user || !pushSupported() || Notification.permission !== 'granted') return;
  try { const reg = await swReady(); const sub = await reg.pushManager.getSubscription(); if (sub) await savePushSub(sub); } catch (e) {}
}
function setBadge() { try { const n = unread(); if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {} }
function installHelp(forPush) {
  openModal(`<h2>${forPush ? 'Installe Spotiroh d\'abord' : 'Installer sur iPhone'}</h2><p>${forPush ? 'Sur iPhone, les notifications ne marchent que si Spotiroh est installée sur l\'écran d\'accueil (iOS 16.4 minimum).' : ''}</p>
    <ol class="steps"><li>Ouvre Spotiroh dans <b>Safari</b></li><li>Touche le bouton <b>Partager</b> (le carré avec la flèche)</li><li>Choisis <b>« Sur l'écran d'accueil »</b></li><li>Ouvre Spotiroh depuis l'icône${forPush ? ', puis active les notifications dans Réglages' : ''}</li></ol>
    <button class="pill" data-ok>Compris</button>`, b => b.querySelector('[data-ok]').onclick = () => closeModal());
}
navigator.serviceWorker?.addEventListener('message', e => { if (!e.data || !e.data.go) return; try { const u = new URL(e.data.go, location.href); if (u.origin === location.origin) location.href = u.href; } catch (x) { /* lien invalide */ } });
/* bannière de notification dans l'app (comme celles du téléphone) */
let bannerT = null;
function notifBanner(n) {
  let b = $('nbanner');
  if (!b) { b = document.createElement('div'); b.id = 'nbanner'; b.className = 'nbanner'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.innerHTML = `<a class="nb-in" href="${esc(safeLink(n.link))}" data-nid="${n.id}"><i class="nk ${esc(n.kind)}">${I[NKIND[n.kind]] || I.bell}</i><span><small>Spotiroh · maintenant</small><b>${esc(n.title)}</b>${n.body ? `<em>${esc(n.body)}</em>` : ''}</span></a><button class="nb-x" aria-label="Fermer">${I.x}</button>`;
  b.classList.remove('out'); b.hidden = false; void b.offsetWidth; b.classList.add('in');
  const close = () => { b.classList.remove('in'); b.classList.add('out'); setTimeout(() => { b.hidden = true; }, 300); };
  b.querySelector('.nb-x').onclick = close; b.querySelector('.nb-in').addEventListener('click', () => setTimeout(close, 50));
  let y0 = null; b.onpointerdown = e => y0 = e.clientY; b.onpointerup = e => { if (y0 != null && y0 - e.clientY > 30) close(); y0 = null; };
  clearTimeout(bannerT); bannerT = setTimeout(close, 6000);
}
const unread = () => S.notifs.filter(n => !n.read).length;
const NKIND = { award: 'award', badge: 'star', friend: 'users', approved: 'up', rejected: 'x', new: 'disc', admin: 'bell', info: 'bell' };
let notifOff = null;
function closeNotifs() { $('notifs').hidden = true; if (notifOff) { document.removeEventListener('pointerdown', notifOff); notifOff = null; } }
function openNotifs(anchor) {
  const p = $('notifs');
  if (!p.hidden) { closeNotifs(); return; }
  drawNotifs();
  p.hidden = false;
  const r = anchor.getBoundingClientRect();
  p.style.top = (r.bottom + 8) + 'px';
  // le panneau ne doit jamais sortir de l'écran (sur téléphone il prend toute la largeur via le CSS)
  const w = p.offsetWidth; let right = Math.max(8, innerWidth - r.right - 8); if (innerWidth - right - w < 8) right = Math.max(8, innerWidth - w - 8);
  p.style.right = right + 'px';
  // un seul écouteur à la fois (avant : un de plus à chaque ouverture)
  if (notifOff) document.removeEventListener('pointerdown', notifOff);
  setTimeout(() => { if (p.hidden) return; notifOff = e => { if (!p.contains(e.target) && !e.target.closest('#bellBtn')) closeNotifs(); }; document.addEventListener('pointerdown', notifOff); }, 0);
}
function drawNotifs() {
  const p = $('notifs');
  p.innerHTML = `<div class="hd"><h2>Notifications</h2>${S.notifs.some(n => !n.read) ? '<button class="chip" data-nread>Tout lu</button>' : ''}${S.notifs.length ? '<button class="chip" data-nclear>Tout effacer</button>' : ''}<button class="ic sm" data-nclose aria-label="Fermer">${I.x}</button></div>
    ${S.notifs.length ? `<div class="nlist">${S.notifs.map(n => `<div class="nrow"><a class="nitem ${n.read ? '' : 'new'}" href="${esc(safeLink(n.link))}" data-nid="${n.id}"><i class="nk ${esc(n.kind)}">${I[NKIND[n.kind]] || I.bell}</i><span><b>${esc(n.title)}</b>${n.body ? `<small>${esc(n.body)}</small>` : ''}<em>${ago(n.created_at)}</em></span></a><button class="ndel" data-ndel="${n.id}" aria-label="Supprimer cette notification">${I.x}</button></div>`).join('')}</div>` : `<div class="nempty">${I.bell}<b>Tout est à jour</b><small>Les nouveaux sons, tes disques et tes amis apparaîtront ici.</small></div>`}`;
}
async function deleteNotifs(id) {
  const ids = id ? [id] : S.notifs.map(n => n.id);
  S.notifs = id ? S.notifs.filter(n => n.id !== id) : [];
  chrome(); if (!$('notifs').hidden) drawNotifs();
  const q = sb.from('notifications').delete().eq('user_id', S.user.id);
  const { error } = await (id ? q.eq('id', id) : q.in('id', ids));
  if (error) { toast('Suppression impossible'); await loadNotifs(); chrome(); }
}
async function markRead(id) {
  const list = id ? S.notifs.filter(n => n.id === id && !n.read) : S.notifs.filter(n => !n.read);
  if (!list.length) return;
  list.forEach(n => n.read = true); chrome();
  const q = sb.from('notifications').update({ read: true }).eq('user_id', S.user.id);
  await (id ? q.eq('id', id) : q.eq('read', false));
}
function needLogin(msg) { if (S.user) return false; authModal('login', msg); return true; }
function authModal(mode = 'login', msg) {
  if (!sb) { toast('Les comptes arrivent quand Supabase sera configuré'); return; }
  const signup = mode === 'signup';
  openModal(`<div class="auth-top"><span class="auth-logo"><svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true"><defs><linearGradient id="authg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5b2e"/><stop offset=".52" stop-color="#ff2e93"/><stop offset="1" stop-color="#7b2ff7"/></linearGradient></defs><rect width="52" height="52" rx="13" fill="url(#authg)"/><g fill="#fff"><rect x="12" y="26" width="5" height="14" rx="2.5"/><rect x="20" y="14" width="5" height="26" rx="2.5"/><rect x="28" y="21" width="5" height="19" rx="2.5"/><rect x="36" y="29" width="5" height="11" rx="2.5"/></g></svg></span><h2>${signup ? 'Crée ton compte' : 'Connecte-toi'}</h2><p>${esc(msg || (signup ? 'Like des sons, fais tes playlists et propose tes morceaux.' : 'Content de te revoir sur Spotiroh.'))}</p></div>
    <div class="auth-tabs"><button type="button" class="${signup ? '' : 'on'}" data-m="login">Connexion</button><button type="button" class="${signup ? 'on' : ''}" data-m="signup">Inscription</button></div>
    <form class="form auth-form" id="authF">
      ${signup ? '<div class="field"><label for="aU">Pseudo</label><input class="input" id="aU" minlength="2" maxlength="20" autocomplete="nickname" required></div>' : ''}
      <div class="field"><label for="aE">Email</label><input class="input" id="aE" type="email" autocomplete="email" required></div>
      <div class="field"><label for="aP">Mot de passe</label><input class="input" id="aP" type="password" minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}" required>${signup ? '<small>6 caractères minimum</small>' : ''}</div>
      <button class="pill wide" id="aGo">${signup ? 'Créer mon compte' : 'Se connecter'}</button>
      ${signup ? '' : '<button type="button" class="link" id="aForgot" style="justify-self:center">Mot de passe oublié ?</button>'}
    </form>`, b => {
    b.classList.add('auth');
    b.querySelectorAll('[data-m]').forEach(x => x.onclick = () => authModal(x.dataset.m, msg));
    b.querySelector('#authF').onsubmit = async e => {
      e.preventDefault(); const go = b.querySelector('#aGo'); go.disabled = true; go.innerHTML = '<span class="spin"></span>';
      const email = b.querySelector('#aE').value.trim(), password = b.querySelector('#aP').value;
      let r;
      if (signup) r = await sb.auth.signUp({ email, password, options: { data: { username: b.querySelector('#aU').value.trim() }, emailRedirectTo: location.origin + location.pathname } });
      else r = await sb.auth.signInWithPassword({ email, password });
      go.disabled = false; go.textContent = signup ? 'Créer mon compte' : 'Se connecter';
      if (r.error) { toast(/invalid login/i.test(r.error.message) ? 'Email ou mot de passe incorrect' : /registered/i.test(r.error.message) ? 'Cet email a déjà un compte' : 'Erreur : ' + r.error.message); return; }
      closeModal();
      if (signup && !r.data.session) openModal('<h2>Vérifie tes emails</h2><p>On t\'a envoyé un lien pour activer ton compte. Clique dessus puis reviens ici.</p><button class="pill" data-ok>OK</button>', x => x.querySelector('[data-ok]').onclick = () => closeModal());
      else toast(signup ? 'Bienvenue sur Spotiroh !' : 'Connecté');
    };
    const f = b.querySelector('#aForgot');
    if (f) f.onclick = async () => { const email = b.querySelector('#aE').value.trim(); if (!email) { toast("Écris ton email d'abord"); return; } const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/reset' }); toast(error ? 'Erreur : ' + error.message : 'Email de réinitialisation envoyé'); };
  });
}

/* ---------- navigation ---------- */
function navItems() {
  // sur PC, le menu est rangé par catégories (les en-têtes « - » ne vont pas dans la barre mobile)
  const it = [['', 'Accueil', I.home], ['-', 'Écouter'], ['ia', 'Spotiroh IA', I.spark], ['flux', 'Flux Continu', I.flow], ['top', 'Top', I.top],
    ['-', 'Communauté'], ['jeux', 'Jams & jeux', I.disc], ['karaoke', 'Karaoké', I.mic], ['friends', 'Amis', I.users],
    ['-', 'Moi'], ['library', 'Mon espace', I.lib], ['submit', 'Proposer', I.up]];
  if (S.user && (S.isAdmin || isArtist(S.user.id))) it.push(['stats', 'Mes stats', I.chart]);
  if (sb && S.rewindCfg?.enabled && S.user) it.push(['rewind', 'Rewind ' + (S.rewindCfg.year || new Date().getFullYear()), I.gift]);
  if (S.isAdmin) it.push(['admin', 'Admin', I.admin]);
  return it;
}
const isArtist = pid => S.tracks.some(t => artistsOf(t).some(a => a.id === pid) || t.submitted_by === pid);
function chrome() {
  const r0 = location.hash.replace(/^#\/?/, '').split('/')[0], r = r0 === 'blindtest' || r0 === 'salon' || r0 === 'jam' ? 'jeux' : r0;
  const items = navItems();
  const badge = k => k === 'admin' && S.pending ? S.pending : k === 'friends' && S.fr.incoming.length ? S.fr.incoming.length : 0;
  const link = ([k, l, ic]) => `<a href="#/${k}" class="${r === k ? 'on' : ''}">${ic}<span>${l}</span>${badge(k) ? `<span class="badge">${badge(k)}</span>` : ''}</a>`;
  $('nav').innerHTML = items.map(x => x[0] === '-' ? `<small class="nav-h">${x[1]}</small>` : link(x)).join('') + link(['settings', 'Réglages', I.gear]);
  // barre du bas (mobile) : Communauté regroupe Jams, jeux et amis ; l'admin reste dans le menu du compte
  const tabs = [['', 'Accueil', I.home], ['flux', 'Flux', I.flow], ['jeux', 'Communauté', I.users], ['top', 'Top', I.top], ['library', 'Moi', I.lib]];
  const rt = r === 'friends' || r === 'karaoke' ? 'jeux' : r;
  $('tabbar').innerHTML = tabs.map(([k, l, ic]) => { const n = k === 'jeux' ? badge('friends') : 0; return `<a href="#/${k}" class="${rt === k ? 'on' : ''}">${ic}<span>${l}</span>${n ? `<span class="badge">${n}</span>` : ''}</a>`; }).join(''); $('tabbar').style.setProperty('--n', tabs.length);
  $('mSearch').classList.toggle('on', r === 'search');
  $('mGear').classList.toggle('on', r === 'settings'); $('mGear').hidden = !!S.user;
  $('sidePl').innerHTML = S.user ? `<small>Mes playlists</small><a href="#/playlist/liked">♥ Titres likés</a>${offlineIds().length ? `<a href="#/library/offline">${I.arrDown.replace('width="22" height="22"', 'width="14" height="14" style="display:inline;vertical-align:-2px"')} Hors ligne</a>` : ''}${S.playlists.map(p => `<a href="#/playlist/${esc(p.id)}">${esc(p.name)}${p.collaborative ? ' 👥' : ''}</a>`).join('')}${S.sharedPl.length ? `<small style="margin-top:10px">Partagées avec moi</small>${S.sharedPl.map(p => `<a href="#/playlist/${esc(p.id)}">${esc(p.name)} 👥</a>`).join('')}` : ''}` : '';
  const p = S.profile;
  const nu = unread(); setBadge();
  $('who').innerHTML = S.user && p ? `<button class="ic bellb" id="bellBtn" aria-label="Notifications${nu ? ' (' + nu + ' non lues)' : ''}">${I.bell}${nu ? `<span class="dot">${nu > 9 ? '9+' : nu}</span>` : ''}</button><button id="meBtn" aria-label="Mon compte" style="border-radius:50%">${avatar(p, 40)}</button>` : `<button class="pill ghost" id="loginBtn">Se connecter</button>`;
  $('loginBtn')?.addEventListener('click', () => authModal('login'));
  $('bellBtn')?.addEventListener('click', e => openNotifs(e.currentTarget));
  $('meBtn')?.addEventListener('click', e => openMenu(e.currentTarget, [
    { label: p.username + (S.isCreator ? ' · créateur' : S.isAdmin ? ' · admin' : ''), icon: S.isCreator ? I.crown : I.user, fn: () => location.hash = '#/u/' + p.id },
    '-',
    { label: 'Mon profil', icon: I.user, fn: () => location.hash = '#/u/' + p.id },
    { label: 'Modifier mon profil', icon: I.edit, fn: () => location.hash = '#/profile' },
    { label: 'Mon espace', icon: I.lib, fn: () => location.hash = '#/library' },
    ...(isArtist(p.id) || S.isAdmin ? [{ label: 'Mes stats', icon: I.chart, fn: () => location.hash = '#/stats' }] : []),
    { label: 'Réglages', icon: I.gear, fn: () => location.hash = '#/settings' },
    ...(S.isAdmin ? [{ label: 'Admin', icon: I.admin, fn: () => location.hash = '#/admin' }] : []),
    '-',
    { label: 'Se déconnecter', icon: I.x, fn: async () => { await sb.auth.signOut(); toast('Déconnecté'); } },
  ]));
  const b = $('banner');
  if (!sb) { b.hidden = false; b.innerHTML = '<b>Mode démo</b> — tu peux tout écouter. Les comptes, playlists, likes et le Top s\'activent dès que Supabase est branché (fichier <code>config.js</code>).'; } else b.hidden = true;
}
const routes = { '': vHome, radio: () => { location.replace('#/flux'); return null; }, stats: vStats, rewind: vRewind, top: vTop, search: vSearch, library: vLibrary, playlist: vPlaylist, track: vTrack, submit: vSubmit, admin: vAdmin, settings: vSettings, reset: vReset, profile: vProfile, u: vUser, lyrics: vLyricsEdit, friends: vFriends, album: vAlbum, mix: vMix, ia: vIA, flux: vFlux, blindtest: vBlindTest, jeux: vJeux, salon: vSalon, jam: vJam, karaoke: vKaraoke };
let routeTok = 0, cleanup = [];
function countUp(root) {
  if (!prefs.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll('.stat b').forEach(b => {
    const m = /^([#]?)(\d[\d\s\u202f]*)(.*)$/.exec(b.textContent.trim()); if (!m) return;
    const end = parseInt(m[2].replace(/\D/g, ''), 10); if (!end || end > 1e6) return;
    const t0 = performance.now(), dur = 900;
    const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); b.textContent = m[1] + Math.round(end * e).toLocaleString('fr-FR') + m[3]; if (k < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
}
let lastHash = null;
async function route() {
  closeMenu(); cleanup.splice(0).forEach(f => f());
  const [r, arg, extra] = location.hash.replace(/^#\/?/, '').split('/');
  S.routeExtra = extra ?? null;
  const fn = routes[r] || vHome;
  const tok = ++routeTok;
  // même page redessinée (like, réglage, données en direct) : on garde la position de lecture de la page
  const same = lastHash === location.hash, y = scrollY;
  chrome();
  const html = await fn(arg);
  if (tok !== routeTok || html == null) return;
  lastHash = location.hash;
  const v = $('view'); v.innerHTML = html;
  if (same) scrollTo(0, y); else { v.style.animation = 'none'; void v.offsetWidth; v.style.animation = ''; scrollTo(0, 0); }
  markPlaying();
  v.querySelectorAll('.card, .trk, .pod, .stat, .adm, .fcard, .pcard, .crow, .urow, .arow, .apod').forEach((el, i) => el.style.setProperty('--i', Math.min(i, 22)));
  countUp(v);
  // seulement ceux de la vue affichée (pas ceux d'une vue dépassée par un clic plus récent)
  mounts.splice(0).forEach(([t, f]) => { if (t === tok) f(); });
}
const mounts = [];
const onMount = f => mounts.push([routeTok, f]);
addEventListener('hashchange', route);

/* ---------- blocs réutilisables ---------- */
function ctx(key, ids) { S.ctx.set(key, ids); return key; }
function rows(list, key, opt = {}) {
  ctx(key, list.map(t => t.id));
  if (!list.length) return `<div class="empty">${opt.empty || 'Aucun son ici pour l\'instant.'}</div>`;
  return `<ol class="list${opt.sortable ? ' sortable' : ''}"${opt.sortable ? ` data-sort="${esc(opt.sortable)}" data-sortctx="${esc(key)}"` : ''}>${list.map((t, i) => row(t, i, key, opt)).join('')}</ol>`;
}
function row(t, i, key, opt) {
  const liked = S.likes.has(t.id);
  return `<li class="trk" data-tid="${esc(t.id)}">
    <span class="n" data-n="${opt.rank ? i + 1 : i + 1}">${i + 1}</span>
    ${art(t)}
    <button class="t" data-play="${esc(t.id)}" data-ctx="${esc(key)}"><b>${esc(t.title)}${awardMini(t)}${offline.has(t.id) ? OFFD : ''}${isNew(t) ? ' ' + NEWB : ''}</b><span>${esc(artistText(t))}</span></button>
    <button class="ic sm heart ${liked ? 'on' : ''}" data-like="${esc(t.id)}" aria-label="${liked ? 'Retirer des likes' : "J'aime"}" aria-pressed="${liked}">${liked ? I.heartF : I.heart}</button>
    <span class="pl">${opt.week ? num(S.week.get(t.id) || 0) : num(t.plays)} écoutes</span>
    <span class="d">${t.duration ? fmt(t.duration) : ''}</span>
    <button class="ic sm" data-more="${esc(t.id)}" data-ctx="${esc(key)}"${opt.pl ? ` data-pl="${esc(opt.pl)}"` : ''} aria-label="Options pour ${esc(t.title)}">${I.more}</button>
  </li>`;
}
function cards(list, key, rank) {
  ctx(key, list.map(t => t.id));
  return `<div class="shelf" tabindex="0">${list.map((t, i) => `<div class="card">${rank ? `<span class="rank">#${i + 1}</span>` : ''}${isNew(t) ? '<span class="newc">Nouveau</span>' : ''}<a href="#/track/${esc(t.id)}" style="display:block">${art(t)}<b>${esc(t.title)}</b><span>${rank ? esc(artistText(t)) + ' · ' + num(rank === 'week' ? S.week.get(t.id) || 0 : t.plays) + ' écoutes' : (relType(t) === 'single' ? 'Single · ' : '') + esc(artistText(t))}</span></a><button class="fab" data-play="${esc(t.id)}" data-ctx="${esc(key)}" aria-label="Lire ${esc(t.title)}">${I.play}</button></div>`).join('')}</div>`;
}
function albumCards(list) {
  return `<div class="shelf" tabindex="0">${list.map(a => { const tr = albumTracks(a.id); ctx('alb-' + a.id, tr.map(t => t.id)); const cov = a.cover_url || tr[0]?.cover_url; return `<div class="card"><a href="#/album/${esc(a.id)}" style="display:block">${cov ? `<img class="art" src="${esc(cov)}" alt="" loading="lazy">` : `<div class="art ph">${esc(a.title.charAt(0))}</div>`}<b>${esc(a.title)}</b><span>${albKind(a)} · ${new Date(a.release_date).getFullYear()} · ${tr.length} titre${tr.length > 1 ? 's' : ''}</span></a>${tr.length ? `<button class="fab" data-playall="alb-${esc(a.id)}" aria-label="Lire ${esc(a.title)}">${I.play}</button>` : ''}</div>`; }).join('')}</div>`;
}
function spotlight(list) {
  list.forEach(t => ctx('spot', list.map(x => x.id)));
  return `<div class="spots">${list.map(t => { const d = Math.max(0, Math.floor((Date.now() - new Date(t.approved_at)) / 864e5)); return `<div class="spot">
    <div class="spot-bg" style="background-image:url('${esc(t.cover_url || '')}')"></div>
    ${art(t)}
    <div class="spot-txt"><span class="newb big">Nouveau ${relType(t) === 'album' ? 'son' : 'single'}</span><h3>${esc(t.title)}</h3><p>${artistLinks(t)} · ${d === 0 ? "sorti aujourd'hui" : d === 1 ? 'sorti hier' : 'sorti il y a ' + d + ' jours'}</p>
    <div class="row"><button class="bigplay" data-play="${esc(t.id)}" data-ctx="spot" aria-label="Lire ${esc(t.title)}">${I.play}</button><a class="pill ghost" href="#/track/${esc(t.id)}">Voir le son</a></div></div></div>`; }).join('')}</div>`;
}
async function vAlbum(id) {
  const a = S.albumById.get(id);
  if (!a) return '<section class="band"><div class="empty">Album introuvable.</div></section>';
  const tr = albumTracks(id); ctx('alb-' + id, tr.map(t => t.id));
  const names = [...new Map(tr.flatMap(artistsOf).map(p => [p.id, p])).values()];
  const tot = tr.reduce((x, t) => x + (t.duration || 0), 0), cov = a.cover_url || tr[0]?.cover_url;
  return `<section class="hero">${cov ? `<img class="art" src="${esc(cov)}" alt="Cover de ${esc(a.title)}">` : `<div class="art ph">${esc(a.title.charAt(0))}</div>`}
    <div class="txt"><small>${albKind(a)}</small><h1>${esc(a.title)}</h1><p>${names.length ? names.map(p => `<a class="alink" href="#/u/${esc(p.id)}">${esc(p.username)}</a>`).join(', ') : 'Les Roh'} · ${new Date(a.release_date).getFullYear()} · ${tr.length} titres · ${Math.round(tot / 60)} min${a.description ? '<br>' + esc(a.description) : ''}</p>
    <div class="row"><button class="bigplay" data-playall="alb-${esc(id)}" aria-label="Lire l'album">${I.play}</button><button class="pill ghost" data-shuffleall="alb-${esc(id)}">${I.shuf} Aléatoire</button><button class="chip" data-offline="alb-${esc(id)}" data-label="${esc(a.title)}">${I.arrDown} Hors ligne</button>${S.isAdmin ? `<button class="chip" data-editalbum="${esc(id)}">${I.edit} Modifier l'album</button>` : ''}</div></div></section>
  <section class="band">${rows(tr, 'alb-' + id, { empty: 'Aucun son dans cet album pour l\'instant.' })}</section>`;
}
function markPlaying() {
  const on = !audio.paused;
  document.querySelectorAll('.trk').forEach(li => {
    const c = li.dataset.tid === S.curId; li.classList.toggle('cur', c);
    const n = li.querySelector('.n'); if (!n) return;
    if (n.dataset.n == null) return;
    n.innerHTML = c ? EQ.replace('class="eq"', `class="eq${on ? '' : ' paused'}"`) : n.dataset.n;
  });
}
const topAll = () => [...S.tracks].sort((a, b) => (b.plays || 0) - (a.plays || 0));
const topWeek = () => [...S.tracks].sort((a, b) => (S.week.get(b.id) || 0) - (S.week.get(a.id) || 0) || (b.plays || 0) - (a.plays || 0));

/* ---------- sorties programmées ---------- */
const cdParts = ms => { ms = Math.max(0, ms); const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60; return { d, h, m, s }; };
const cdHtml = at => { const c = cdParts(new Date(at) - Date.now()); return `<span class="cd" data-cd="${esc(at)}">${c.d ? `<i><b>${c.d}</b>j</i>` : ''}<i><b>${String(c.h).padStart(2, '0')}</b>h</i><i><b>${String(c.m).padStart(2, '0')}</b>min</i><i><b>${String(c.s).padStart(2, '0')}</b>s</i></span>`; };
const releaseLabel = at => new Date(at).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
let cdTimer = null, cdReloading = false;
function tickCountdowns() {
  const els = document.querySelectorAll('[data-cd]'); if (!els.length) return;
  let due = false;
  els.forEach(el => { const ms = new Date(el.dataset.cd) - Date.now(); if (ms <= 0) due = true; el.outerHTML = cdHtml(el.dataset.cd); });
  // l'heure est arrivée : on recharge le catalogue pour faire apparaître le son
  if (due && !cdReloading) { cdReloading = true; setTimeout(async () => { await loadCatalog(); cdReloading = false; chrome(); route(); }, 70000); }
}
cdTimer = setInterval(tickCountdowns, 1000);
function upcomingHtml() {
  const list = S.upcoming || []; if (!list.length) return '';
  return `<section class="band"><div class="hd"><h2>Bientôt sur Spotiroh</h2></div><div class="spots">${list.map(u => `<div class="spot soon"><div class="spot-bg" style="background-image:url('${esc(u.cover_url || '')}')"></div>
    ${u.cover_url ? `<img class="art" src="${esc(u.cover_url)}" alt="" loading="lazy">` : `<div class="art ph">${esc(u.title[0])}</div>`}
    <div class="spot-txt"><span class="newb big">Sortie programmée</span><h3>${esc(u.title)}</h3><p>${esc(u.artist)} · ${esc(releaseLabel(u.release_at))}</p>${cdHtml(u.release_at)}<small class="soon-note">${I.bell} Tout le monde reçoit une notif à la sortie</small></div></div>`).join('')}</div></section>`;
}
function releasePicker(cur) {
  const v = cur ? new Date(new Date(cur).getTime() - new Date(cur).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '';
  return `<div class="field"><label for="relAt">Date et heure de sortie</label><input class="input" type="datetime-local" id="relAt" value="${v}" min="${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16)}"><small>Laisse vide pour publier tout de suite. Sinon le son reste caché, un compte à rebours s'affiche sur l'accueil et tout le monde reçoit une notif à l'heure pile.</small></div>`;
}
const readRelease = root => { const v = root.querySelector('#relAt')?.value; if (!v) return null; const d = new Date(v); return d > Date.now() + 30000 ? d.toISOString() : null; };
function approveModal(id, t) {
  openModal(`<h2>Publier « ${esc(t?.title || 'ce son')} »</h2><p>Tu peux le sortir maintenant ou programmer sa sortie.</p><form class="form" id="apvF">${releasePicker(null)}<div class="row"><button class="pill">Valider</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => {
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelector('#apvF').onsubmit = async e => {
      e.preventDefault(); const rel = readRelease(b);
      const { error } = await sb.from('tracks').update({ status: 'approved', approved_at: rel || new Date().toISOString(), release_at: rel, release_notified_at: null, position: Math.max(0, ...S.tracks.map(t => t.position || 0)) + 1, review_note: null }).eq('id', id);
      closeModal(); toast(error ? 'Erreur' : rel ? 'Sortie programmée le ' + releaseLabel(rel) : 'Son publié pour tout le monde !'); await Promise.all([loadCatalog(), loadPending()]); route();
    };
  });
}
/* ---------- vues ---------- */
const nEc = n => num(n) + (n > 1 ? ' écoutes' : ' écoute');
async function vHome() {
  if (!S.loaded) return `<section class="band"><div class="sk sk-title"></div><div class="sk-tiles">${'<div class="sk"></div>'.repeat(6)}</div></section><section class="band"><div class="sk" style="height:150px;margin-bottom:16px"></div><div class="sk-row">${'<div class="sk"></div>'.repeat(5)}</div></section>`;
  const h = new Date().getHours(), hello = (h < 5 ? 'Bonne nuit' : h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir') + (S.profile ? ', ' + S.profile.username : '');
  const mood = h < 6 ? 'Les sons de nuit sont prêts.' : h < 11 ? 'Ton mix du matin t\'attend.' : h < 17 ? 'De quoi garder le rythme.' : h < 22 ? 'Ta soirée en musique commence ici.' : 'Pour finir la journée en douceur.';
  // tuiles rapides
  const tiles = [];
  if (S.user || (!sb && S.likes.size)) tiles.push({ href: '#/playlist/liked', art: `<div class="art ph tile-ph">${I.heartF}</div>`, label: 'Titres likés', play: S.likes.size ? 'liked' : null });
  S.mixes.slice(0, 3).forEach(m => tiles.push({ href: '#/mix/' + m.id, art: mixArt(m), label: m.title, play: 'mix-' + m.id }));
  S.albums.slice(0, 2).forEach(a => { const c = a.cover_url || albumTracks(a.id)[0]?.cover_url; tiles.push({ href: '#/album/' + a.id, art: c ? `<img class="art" src="${esc(c)}" alt="">` : `<div class="art ph">${esc(a.title[0])}</div>`, label: a.title, play: 'alb-' + a.id }); });
  if (sb) tiles.push({ href: '#/top', art: `<div class="art ph tile-ph top">${I.top}</div>`, label: 'Top Spotiroh', play: null });
  S.playlists.slice(0, 2).forEach(p => tiles.push({ href: '#/playlist/' + p.id, art: `<div class="art ph">${esc(p.name[0])}</div>`, label: p.name, play: null }));
  S.mixes.forEach(m => ctx('mix-' + m.id, mixTracks(m).map(t => t.id)));
  S.albums.forEach(a => ctx('alb-' + a.id, albumTracks(a.id).map(t => t.id)));
  ctx('liked', S.tracks.filter(t => S.likes.has(t.id)).map(t => t.id));
  const nT = tiles.length <= 2 ? tiles.length : Math.min(8, tiles.length - (tiles.length % 2));
  const tilesHtml = tiles.length ? `<div class="tiles">${tiles.slice(0, nT).map(t => `<a class="tile" href="${t.href}">${t.art}<b>${esc(t.label)}</b>${t.play ? `<button class="tplay" data-playall="${esc(t.play)}" aria-label="Lire ${esc(t.label)}">${I.play}</button>` : ''}</a>`).join('')}</div>` : '';
  // reprise instantanée : le dernier son (restauré au lancement ou mis en pause) repart d'un geste
  const rt = S.curId && engine.paused && !S.radio && !S.bt ? cur() : null, rpos = rt ? engine.currentTime : 0;
  const resumeHtml = rt ? `<section class="band"><div class="resume"><div class="resume-bg" style="background-image:url('${esc(rt.cover_url || '')}')"></div>${art(rt)}<div class="resume-txt"><small>Reprendre où tu t'étais arrêté</small><b>${esc(rt.title)}</b><span>${esc(artistText(rt))}${rpos > 5 ? ' · à ' + fmt(rpos) : ''}${S.flowOff ? ' · Flux en pause' : ''}</span>${rt.duration && rpos ? `<span class="meter"><i style="width:${Math.min(100, rpos / rt.duration * 100)}%"></i></span>` : ''}</div><button class="bigplay" data-resume aria-label="Reprendre la lecture">${I.play}</button></div></section>` : '';
  // les modes
  const onAir = null; // la radio a laissé sa place au Flux Continu
  const modes = `<section class="band"><div class="modes">
    <button class="mode m-flux" data-flux="${esc(S.curId || '')}"><span class="mode-ic">${I.flow}</span><b>Flux Continu</b><small>${S.flow ? esc(S.flow.status()) : 'Une radio sans fin taillée sur tes réactions'}</small>${S.flow ? '<span class="mode-live"><i></i>Actif</span>' : ''}</button>
    <a class="mode m-ia" href="#/ia"><span class="mode-ic">${I.spark}</span><b>Spotiroh IA</b><small>Propositions, mixes et ADN musical</small></a>
    <a class="mode m-bt" href="#/jeux"><span class="mode-ic">${I.target}</span><b>Jams & jeux</b><small>${RM ? (RM.kind === 'jam' ? 'Jam ' : 'Salon ') + esc(RM.code) + ' en cours' : 'Écoute ou joue en direct avec tes amis'}</small></a>
    ${onAir ? `<a class="mode m-radio" href="#/radio" style="--cov:url('${esc(onAir.t.cover_url || '')}')"><span class="mode-ic">${I.radio}</span><b>${esc(S.radioCfg?.name || 'Spotiroh Radio')}</b><small><span class="onair sm"><i></i>Direct</span> ${esc(onAir.t.title)}</small></a>` : ''}
  </div></section>`;
  // IA : propositions du moment + mixes générés
  const aiHtml = S.tracks.length >= 4 ? `<section class="band ai-band"><div class="hd"><h2><span class="ai-k">${I.spark}IA</span>Propositions du moment</h2><a class="more" href="#/ia">Tout voir</a></div><div data-aiblock="moment">${aiMomentHtml(6)}</div></section>
    <section class="band"><div class="hd"><h2>Tes mixes du jour</h2><small class="muted">générés par l'IA, renouvelés chaque jour</small></div><div data-aiblock="mixes">${aiMixesHtml()}</div></section>` : '';
  // à la une
  const hero = S.home.hero || { type: 'album', id: S.albums[0]?.id };
  let feat = null;
  if (hero.type === 'album' && S.albumById.get(hero.id)) { const a = S.albumById.get(hero.id), tr = albumTracks(a.id); feat = { key: 'alb-' + a.id, href: '#/album/' + a.id, cover: a.cover_url || tr[0]?.cover_url, kind: 'Album', title: a.title, sub: `${[...new Set(tr.flatMap(artistsOf).map(p => p.username))].join(', ') || 'Les Roh'} · ${tr.length} titres` }; }
  else if (hero.type === 'mix') { const m = S.mixes.find(x => x.id === hero.id); if (m) { ctx('hero-mix', mixTracks(m).map(t => t.id)); feat = { key: 'hero-mix', href: '#/mix/' + m.id, coverHtml: mixArt(m), kind: 'Mix', title: m.title, sub: m.description || mixTracks(m).length + ' titres' }; } }
  else if (hero.type === 'track' && S.byId.get(hero.id)) { const t = S.byId.get(hero.id); ctx('hero-t', [t.id]); feat = { key: 'hero-t', href: '#/track/' + t.id, cover: t.cover_url, kind: 'Son', title: t.title, sub: artistText(t) }; }
  const heroHtml = feat ? `<section class="band"><div class="feature">
      <div class="feature-bg" style="background-image:url('${esc(feat.cover || mixTracks(S.mixes.find(x => x.id === hero.id) || {})[0]?.cover_url || '')}')"></div>
      ${feat.coverHtml || `<img class="art" src="${esc(feat.cover || '')}" alt="">`}
      <div class="feature-txt"><small>${esc(hero.kicker || 'À la une')} · ${feat.kind}</small><h2>${esc(hero.title || feat.title)}</h2><p>${esc(hero.subtitle || feat.sub)}</p>
      <div class="row"><button class="bigplay" data-playall="${feat.key}" aria-label="Lire">${I.play}</button><button class="pill ghost" data-shuffleall="${feat.key}">${I.shuf} Aléatoire</button><a class="pill ghost" href="${feat.href}">Ouvrir</a></div></div></div></section>` : '';
  const rwHtml = sb && S.user && S.rewindCfg?.enabled ? `<section class="band"><a class="rwcard" href="#/rewind">${I.gift}<span><small>C'est l'heure du bilan</small><b>Ton Spotiroh Rewind ${esc(S.rewindCfg.year || new Date().getFullYear())} est là</b></span>${I.next2}</a></section>` : '';
  // sections
  const fresh = spotList();
  const spot = sec('spotlight') && fresh.length ? `<section class="band"><div class="hd"><h2>Nouveaux sons</h2></div>${spotlight(fresh)}</section>` : '';
  const mixes = sec('mixes') && S.mixes.length ? `<section class="band"><div class="hd"><h2>Mixes Spotiroh</h2></div><div class="shelf">${S.mixes.map(m => `<div class="card"><a href="#/mix/${esc(m.id)}" style="display:block">${mixArt(m)}<b>${esc(m.title)}</b><span>${esc(m.description || mixTracks(m).length + ' titres')}</span></a><button class="fab" data-playall="mix-${esc(m.id)}" aria-label="Lire ${esc(m.title)}">${I.play}</button></div>`).join('')}</div></section>` : '';
  const fol = S.user && S.following.size ? S.tracks.filter(t => artistsOf(t).some(a => S.following.has(a.id))).sort((a, b) => new Date(b.approved_at || 0) - new Date(a.approved_at || 0)).slice(0, 12) : [];
  const folArtists = S.user ? [...new Map(S.tracks.flatMap(artistsOf).filter(a => S.following.has(a.id)).map(a => [a.id, a])).values()] : [];
  const follows = fol.length ? `<section class="band"><div class="hd"><h2>Tes artistes</h2><div class="favs">${folArtists.slice(0, 6).map(a => `<a href="#/u/${esc(a.id)}" title="${esc(a.username)}">${avatar(a, 30)}</a>`).join('')}</div></div>${cards(fol, 'fol')}</section>` : '';
  const friends = sec('friends') && S.user && S.fr.friends.length ? `<section class="band"><div class="hd"><h2>${S.fr.friends.some(listeningNow) ? 'Tes amis écoutent' : 'Tes amis'}</h2><a class="more" href="#/friends">Voir tout</a></div><div class="fgrid">${S.fr.friends.slice(0, 3).map(friendCard).join('')}</div></section>` : '';
  // tendances : en ce moment + ça monte
  const top5 = (sb ? topWeek() : S.tracks).slice(0, 6);
  const rising = sb ? S.tracks.map(t => ({ t, d: (S.week.get(t.id) || 0) - (S.prevWeek.get(t.id) || 0), p: S.prevWeek.get(t.id) || 0 })).filter(x => x.d > 0).sort((a, b) => b.d - a.d).slice(0, 6) : [];
  const top = sec('top') ? `<section class="band"><div class="hd"><h2>${sb ? 'En ce moment' : 'Les sons'}</h2><a class="more" href="${sb ? '#/top' : '#/search'}">${sb ? 'Voir le Top' : 'Voir tout'}</a></div><ol class="list cols2">${(ctx('top5', top5.map(t => t.id)), top5.map((t, i) => row(t, i, 'top5', { week: true })).join(''))}</ol></section>` : '';
  const risingHtml = sec('top') && rising.length >= 2 ? `<section class="band"><div class="hd"><h2>${I.fire} Ça monte</h2><a class="more" href="#/top/tracks-week-rising">Tendances</a></div><div class="shelf">${(ctx('rising', rising.map(x => x.t.id)), rising.map(x => `<div class="card"><a href="#/track/${esc(x.t.id)}" style="display:block">${art(x.t)}<b>${esc(x.t.title)}</b><span class="up-tag">▲ ${x.p ? '+' + Math.round(x.d / x.p * 100) + ' %' : 'nouvelle entrée'} · ${esc(artistText(x.t))}</span></a><button class="fab" data-play="${esc(x.t.id)}" data-ctx="rising" aria-label="Lire ${esc(x.t.title)}">${I.play}</button></div>`).join(''))}</div></section>` : '';
  const albums = sec('albums') && S.albums.length ? `<section class="band"><div class="hd"><h2>${S.albums.some(a => a.kind === 'ep') ? 'Albums et EP' : 'Albums'}</h2></div>${albumCards(S.albums)}</section>` : '';
  const ta = topArtists('all');
  const artists = sec('artists') && sb && ta.length ? `<section class="band"><div class="hd"><h2>Artistes populaires</h2><a class="more" href="#/top/artists-all-chart">Classement</a></div><div class="shelf">${ta.slice(0, 10).map(r => `<a class="card acard" href="#/u/${esc(r.p.id)}">${avatar(r.p, 132)}<b>${esc(r.p.username)}${cert(r.p, 15)}</b><span>Artiste · ${nEc(r.all)}</span></a>`).join('')}</div></section>` : '';
  const pls = sec('playlists') && S.publicPl && S.publicPl.length ? `<section class="band"><div class="hd"><h2>Playlists des Roh</h2></div><div class="shelf">${S.publicPl.map(p => `<a class="card" href="#/playlist/${esc(p.id)}"><div class="art ph">${esc(p.name.charAt(0).toUpperCase())}</div><b>${esc(p.name)}</b><span>par ${esc(p.profiles?.username || '?')}</span></a>`).join('')}</div></section>` : '';
  // ce qui demande le réseau arrive après coup : l'accueil s'affiche tout de suite
  onMount(() => {
    const tok = routeTok;
    if (sb && S.user) (async () => {
      let asked = null; try { asked = localStorage.getItem('spotiroh.pushAsked'); } catch (e) {}
      if (asked === '1' || (asked && Date.now() - Number(asked) < 7 * 864e5)) return;
      const st = await pushState(); const box = $('homePush'); if (tok !== routeTok || !box) return;
      if (st === 'off' || st === 'install') box.innerHTML = `<section class="band"><div class="pushcta">${I.bell}<span><b>Ne rate aucune sortie</b><small>${st === 'install' ? 'Installe Spotiroh sur ton écran d\'accueil pour recevoir les notifs comme une vraie app.' : 'Active les notifications : nouveaux sons, son validé, disques gagnés…'}</small></span><div class="row"><button class="pill" data-push="${st === 'install' ? 'install' : 'on'}">${st === 'install' ? 'Comment faire' : 'Activer'}</button><button class="chip" data-push="later">Plus tard</button></div></div></section>`;
    })();
    if (sec('recent') && sb && S.user) sb.from('plays').select('track_id,created_at').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(40).then(({ data }) => {
      const box = $('homeRecent'); if (tok !== routeTok || !box) return;
      const seen = new Set(); const list = (data || []).map(r => r.track_id).filter(id => !seen.has(id) && seen.add(id) && S.byId.has(id)).slice(0, 10).map(id => S.byId.get(id));
      if (list.length) { box.innerHTML = `<section class="band"><div class="hd"><h2>Écoutés récemment</h2><button class="more link" data-openhist>Historique</button></div>${cards(list, 'recent')}</section>`; markPlaying(); }
    });
    if (sec('playlists') && sb && S.publicPl === null) sb.from('playlists').select('id,name,owner,profiles(username)').eq('is_public', true).order('created_at', { ascending: false }).limit(12).then(({ data }) => { S.publicPl = data || []; const box = $('homePl'); if (tok === routeTok && box && S.publicPl.length) box.innerHTML = `<section class="band"><div class="hd"><h2>Playlists des Roh</h2></div><div class="shelf">${S.publicPl.map(p => `<a class="card" href="#/playlist/${esc(p.id)}"><div class="art ph">${esc(p.name.charAt(0).toUpperCase())}</div><b>${esc(p.name)}</b><span>par ${esc(p.profiles?.username || '?')}</span></a>`).join('')}</div></section>`; });
    loadColikes().then(() => { if (tok === routeTok && colikes.map) refreshAI(); }).catch(() => {});
  });
  return `<section class="band home-head"><div class="hd" style="margin-bottom:6px"><h1 class="hello">${esc(hello)}</h1>${S.isAdmin ? `<a class="chip" href="#/admin/home">${I.edit} Personnaliser l'accueil</a>` : ''}</div><p class="hello-sub">${esc(mood)}</p>${tilesHtml}</section>
  ${resumeHtml}${modes}<div id="homePush"></div>${aiHtml}${rwHtml}${upcomingHtml()}${heroHtml}${spot}${top}${risingHtml}${follows}${mixes}${friends}<div id="homeRecent"></div>${albums}${artists}<div id="homePl">${pls}</div>
  <section class="band"><a class="browse" href="#/search">${I.search}<span><b>Parcourir tous les sons</b><small>${S.tracks.length} titres sur Spotiroh</small></span>${I.next2}</a></section>`;
}

/* ---------- Spotiroh IA ---------- */
let aiBump = 0;
async function vIA(arg) {
  if (!S.loaded) return '';
  loadColikes().then(() => { if (location.hash.startsWith('#/ia') && colikes.map) refreshAI(); }).catch(() => {});
  if (arg) {
    const m = taste.mixes(tasteCtx()).find(x => x.key === arg);
    if (!m) return '<section class="band"><div class="empty">Ce mix s\'est renouvelé. <a href="#/ia">Voir les mixes du jour</a></div></section>';
    const ids = m.picks.map(p => p.id); ctx('aimix-' + m.key, ids);
    const tot = ids.reduce((a, id) => a + (S.byId.get(id)?.duration || 0), 0);
    return `<section class="hero ai-mixhero h-${esc(m.hue)}"><div class="art aimix-art big">${ids.slice(0, 4).map(id => `<img src="${esc(S.byId.get(id)?.cover_url || '')}" alt="">`).join('')}<span class="aimix-badge">${I.spark}IA</span></div>
      <div class="txt"><small>Mix généré par Spotiroh IA</small><h1>${esc(m.title)}</h1><p>${esc(m.subtitle)} · ${ids.length} titres · ${Math.round(tot / 60)} min<br><span class="muted">${esc(m.reason)}</span></p>
      <div class="row"><button class="bigplay" data-playall="aimix-${esc(m.key)}" aria-label="Lire le mix">${I.play}</button><button class="pill ghost" data-shuffleall="aimix-${esc(m.key)}">${I.shuf} Aléatoire</button><button class="pill ghost" data-flux="${esc(ids[0])}">${I.flow} En faire un flux</button></div></div></section>
      <section class="band"><div class="aigrid">${m.picks.map(p => aiCard(p, 'aimix-' + m.key)).join('')}</div></section>`;
  }
  return `<section class="band ia-hero"><div class="ia-orb" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="ia-head"><small class="ai-k">${I.spark}Spotiroh IA</small><h1>Ta musique, lue dans tes réactions.</h1><p>Elle apprend de ce que tu termines, passes, likes et rejoues. Tout est calculé sur ton appareil : tes écoutes ne partent chez personne.</p>
      <div class="row"><button class="pill" data-flux="${esc(S.curId || '')}">${I.flow} <span data-fluxlbl>${S.flow ? 'Ouvrir le Flux en cours' : S.flowOff ? 'Relancer le Flux Continu' : 'Lancer le Flux Continu'}</span></button><a class="pill ghost" href="#/blindtest">${I.target} Blind Test de tes goûts</a></div></div></section>
    <section class="band">${aiControlsHtml()}</section>
    <section class="band ai-band"><div class="hd"><h2>Propositions du moment</h2><button class="chip" data-aishuffle>${I.shuf} Autres idées</button></div><div data-aiblock="momentBig">${aiMomentHtml(9)}</div></section>
    <section class="band"><div class="hd"><h2>Mixes générés pour toi</h2></div><div data-aiblock="mixes">${aiMixesHtml()}</div></section>
    <section class="band"><div class="hd"><h2>Artistes à explorer</h2></div><div data-aiblock="artists">${aiArtistsHtml()}</div></section>
    ${S.albums.length ? `<section class="band"><div class="hd"><h2>Albums pour toi</h2></div><div data-aiblock="albums">${aiAlbumsHtml()}</div></section>` : ''}
    <section class="band"><div class="hd"><h2>Ton ADN musical</h2><button class="chip" data-aireset>Repartir de zéro</button></div><div data-aiblock="dna">${aiDnaHtml()}</div></section>`;
}

/* ---------- Flux Continu ---------- */
function fluxLiveHtml() {
  const t = cur(), on = !!S.flow;
  const up = on ? S.queue.slice(S.qi + 1, S.qi + 6) : [];
  return `<div class="flux-card ${on ? 'on' : ''}">
      <div class="flux-orb" aria-hidden="true"><i></i><i></i><i></i>${on && t ? art(t) : `<span class="flux-ic">${I.flow}</span>`}</div>
      <div class="flux-txt"><span class="flux-state">${on ? '<i class="live-dot"></i>Flux actif' : S.flowOff ? 'Flux en pause' : 'Endless Taste Radio'}</span>
        <h2>${on && t ? esc(t.title) : 'Flux Continu'}</h2>
        <p>${on ? esc(S.flow.status()) + (t && S.flowWhy.get(t.id) ? ' · ' + esc(S.flowWhy.get(t.id).text) : '') : 'Une radio sans fin taillée sur tes réactions : un skip rapide fait pivoter, une écoute complète ou un like garde la veine, avec une découverte dosée.'}</p>
        <div class="row">${on ? `<button class="pill" data-flowpause>${I.pause} Mettre en pause</button><button class="pill ghost" data-openq>File du flux</button>` : (S.flowOff ? `<button class="pill" data-flowresume>${I.play} Reprendre le flux</button><button class="pill ghost" data-flux="${esc(S.curId || '')}">Repartir de zéro</button>` : `<button class="pill" data-flux="${esc(S.curId || '')}">${I.play} ${S.curId ? 'Lancer depuis le son en cours' : 'Lancer le flux'}</button>${S.curId ? `<button class="pill ghost" data-flux="">Partir de mes goûts</button>` : ''}`)}</div></div></div>
    ${on ? `<div class="flux-steer" role="group" aria-label="Orienter le flux">${[['calm', 'Plus calme', I.wave], ['energy', 'Plus d\'énergie', I.fire], ['discover', 'Plus de découvertes', I.spark], ['safe', 'Valeurs sûres', I.heartF], ['reset', 'Remise à zéro', I.rep]].map(([k, l, ic]) => `<button class="chip" data-steer="${k}">${ic}${l}</button>`).join('')}</div>
      ${up.length ? `<h3 class="flux-h">À venir dans le flux</h3><ol class="list">${up.map((id, i) => { const x = S.byId.get(id); return x ? `<li class="trk" data-tid="${esc(id)}"><span class="n" data-n="${i + 1}">${i + 1}</span>${art(x)}<div class="t"><b>${esc(x.title)}</b><span>${esc(artistText(x))}</span>${whyChip(S.flowWhy.get(id))}</div><button class="ic sm" data-aifb="-1" data-id="${esc(id)}" aria-label="Pas pour moi" title="Pas pour moi">${I.x}</button></li>` : ''; }).join('')}</ol>` : ''}` : ''}`;
}
async function vFlux() {
  if (!S.loaded) return '';
  return `<section class="band"><div id="fluxLive">${fluxLiveHtml()}</div></section>
    <section class="band"><h2 class="sec-h">Ton dosage</h2>${aiControlsHtml()}</section>
    <section class="band"><div class="how3"><div>${I.next}<b>Skip rapide</b><small>On change de cap tout de suite et on ouvre la découverte.</small></div><div>${I.heartF}<b>Écoute complète ou like</b><small>On reste dans la veine, avec un son inédit tous les 4 titres.</small></div><div>${I.x}<b>Pas pour moi</b><small>Le son sort du flux et la suite est recalculée.</small></div></div></section>`;
}

/* ---------- Top : périodes, mouvements, badges, tendances ---------- */
const TOP_PER = { day: [1, '24 h', 'DERNIÈRES 24 H'], week: [7, '7 jours', 'HEBDO'], month: [30, '30 jours', 'MENSUEL'], all: [0, 'Toujours', 'ALL-TIME'] };
const chartCache = new Map();
async function chartData(per) {
  const days = TOP_PER[per][0];
  if (!days) return new Map(S.tracks.map(t => [t.id, { n: t.plays || 0, p: null, s: null }]));
  let m = null;
  const c = chartCache.get(days);
  if (c && Date.now() - c.at < 60e3) m = new Map([...c.map].map(([k, v]) => [k, { ...v }]));
  else if (sb) {
    const { data, error } = await sb.rpc('charts', { p_days: days });
    if (!error) { const fresh = new Map((data || []).map(r => [r.track_id, { n: r.plays, p: r.prev_plays, s: r.spark }])); chartCache.set(days, { at: Date.now(), map: fresh }); m = new Map([...fresh].map(([k, v]) => [k, { ...v }])); }
  }
  if (!m) { if (per !== 'week') return null; m = new Map(S.tracks.map(t => [t.id, { n: 0, p: S.prevWeek.get(t.id) || 0, s: null }])); }
  // sur 7 jours, le compteur en direct (temps réel) fait foi
  if (per === 'week') S.tracks.forEach(t => { const n = S.week.get(t.id) || 0, r = m.get(t.id) || { n: 0, p: 0, s: null }; if (n > r.n) r.n = n; m.set(t.id, r); });
  return m;
}
// mode démo (sans Supabase) : le Top se calcule sur les écoutes de cet appareil
function demoChart(per) {
  const days = TOP_PER[per][0], now = Date.now(), span = (days || 3650) * 864e5, m = new Map();
  for (const h of hist) {
    if ((h.o !== 'complete' && h.o !== 'partial') || !S.byId.has(h.id)) continue;
    const age = now - h.at; if (age > 2 * span) continue;
    const r = m.get(h.id) || { n: 0, p: days ? 0 : null, s: Array(12).fill(0) };
    if (age <= span) { r.n++; r.s[11 - Math.min(11, Math.floor(age / span * 12))]++; } else if (days) r.p++;
    m.set(h.id, r);
  }
  return m;
}
function spark(a) {
  if (!a || !a.length || !a.some(Boolean)) return '';
  const mx = Math.max(...a), w = 64, h = 22;
  const pts = a.map((v, i) => `${(i / (a.length - 1) * w).toFixed(1)},${(h - 3 - v / mx * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
async function vTop(arg) {
  if (!S.loaded) return '';
  const [k0, p0, v0] = String(arg || '').split('-');
  const kind = ['tracks', 'artists', 'albums'].includes(k0) ? k0 : 'tracks';
  const per = TOP_PER[p0] ? p0 : 'week';
  const view = kind === 'tracks' && ['chart', 'rising', 'new'].includes(v0) ? v0 : 'chart';
  const go = (k = kind, p = per, v = view) => `#/top/${k}-${p}-${v}`;
  const N = topN(), nLabel = N === Infinity ? '' : N;
  const P = TOP_PER[per];
  const cover = `<div class="chartcover ${kind}"><small>${P[2]}</small><b>TOP</b><strong>${nLabel || '∞'}</strong><span>${kind === 'artists' ? 'Artistes' : kind === 'albums' ? 'Albums' : view === 'rising' ? 'Tendances' : view === 'new' ? 'Nouveautés' : 'Sons'}</span><i class="cc-logo">spotiroh</i></div>`;
  const genres = [...new Set(S.tracks.map(t => t.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const g = genres.includes(S.topGenre) ? S.topGenre : '';
  const ctrl = `<div class="chartctl">
    <div class="seg">${[['tracks', 'Sons'], ['artists', 'Artistes'], ['albums', 'Albums']].map(([k, l]) => `<button data-go="${go(k, per, 'chart')}" class="${kind === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="seg">${Object.entries(TOP_PER).map(([k, v]) => `<button data-go="${go(kind, k, view)}" class="${per === k ? 'on' : ''}">${v[1]}</button>`).join('')}</div>
    ${kind === 'tracks' ? `<div class="seg">${[['chart', 'Classement'], ['rising', 'En hausse'], ['new', 'Nouveautés']].map(([k, l]) => `<button data-go="${go(kind, per, k)}" class="${view === k ? 'on' : ''}" ${k === 'rising' && per === 'all' ? 'disabled' : ''}>${l}</button>`).join('')}</div>` : ''}${topSel()}</div>
    ${genres.length ? `<div class="gchips"><button class="chip ${g ? '' : 'on'}" data-topgenre="">Tous les genres</button>${genres.map(x => `<button class="chip ${g === x ? 'on' : ''}" data-topgenre="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}`;
  const head = (playKey, sub) => `<section class="hero charthero">${cover}<div class="txt"><small>${per === 'week' ? 'Classement des 7 derniers jours · ' + weekRange() : per === 'all' ? 'Classement depuis l\'ouverture' : 'Classement des ' + P[1] + ' écoulés'}</small><h1>${kind === 'artists' ? 'Top artistes' : kind === 'albums' ? 'Top albums' : view === 'rising' ? 'En hausse' : view === 'new' ? 'Nouveautés' : 'Top Spotiroh'}</h1><p>${sub}${!sb && sub ? ' <span class="muted">· démo : écoutes de cet appareil</span>' : ''}</p>
    <div class="row">${playKey ? `<button class="bigplay" data-playall="${playKey}" aria-label="Lire le classement">${I.play}</button><button class="ic" data-shuffleall="${playKey}" aria-label="Lecture aléatoire">${I.shuf}</button>` : ''}</div></div></section><section class="band" style="padding-top:6px">${ctrl}</section>`;
  const data = sb ? await chartData(per) : demoChart(per);
  if (!sb && ![...data.values()].some(r => r.n > 0)) return head('', '') + '<section class="band"><div class="empty">Mode démo : le Top se remplit avec les écoutes de cet appareil (un son écouté au moins en partie). Le vrai Top de tout Spotiroh s\'active quand Supabase est branché.</div></section>';
  if (!data) return head('', '') + `<section class="band"><div class="empty">Ce classement arrive avec la mise à jour V4 du serveur (voir LISEZMOI-V4). En attendant : <a href="${go(kind, 'week', view)}">classement 7 jours</a>.</div></section>`;
  const pool = S.tracks.filter(t => !g || t.genre === g);
  const val = t => (data.get(t.id) || {}).n || 0, prv = t => { const r = data.get(t.id); return r ? r.p : null; };
  const prevRanksOf = (items, pv, idOf) => new Map(items.filter(x => (pv(x) || 0) > 0).sort((a, b) => pv(b) - pv(a)).map((x, i) => [idOf(x), i + 1]));
  const pctTxt = (n, p) => p == null || per === 'all' ? '' : p ? (n === p ? '<small>stable</small>' : `<small class="${n > p ? 'pos' : 'neg'}">${n > p ? '+' : ''}${Math.round((n - p) / p * 100)} %</small>`) : n ? '<small class="pos">nouveau</small>' : '';

  if (kind !== 'tracks') {
    const agg = new Map();
    pool.forEach(t => {
      const keys = kind === 'artists' ? artistsOf(t).map(p => ({ id: p.id, p })) : t.album_id && S.albumById.get(t.album_id) ? [{ id: t.album_id, a: S.albumById.get(t.album_id) }] : [];
      keys.forEach(k => { const r = agg.get(k.id) || { ...k, n: 0, pv: 0, hasP: false, best: null, cnt: 0, s: null }; r.n += val(t); const pp = prv(t); if (pp != null) { r.pv += pp; r.hasP = true; } r.cnt++; if (!r.best || val(t) > val(r.best)) r.best = t; const sp = (data.get(t.id) || {}).s; if (sp) r.s = r.s ? r.s.map((v, i) => v + (sp[i] || 0)) : sp.slice(); agg.set(k.id, r); });
    });
    const all = [...agg.values()].filter(r => r.n > 0).sort((a, b) => b.n - a.n), list = all.slice(0, N);
    const prevRanks = prevRanksOf(all, r => r.hasP ? r.pv : 0, r => r.id);
    if (!list.length) return head('', '') + `<section class="band"><div class="empty">${!sb ? 'En mode démo, le Top des artistes et des albums a besoin des profils Supabase : passe sur « Sons ».' : `Aucune écoute ${kind === 'albums' ? 'd\'album ' : ''}sur cette période.`}</div></section>`;
    if (kind === 'albums') {
      return head('', `Les albums les plus écoutés · ${P[1]}.`) + `<section class="band"><div class="chart">${list.map((r, i) => { const tr = albumTracks(r.id); ctx('alb-' + r.id, tr.map(t => t.id)); const cov = r.a.cover_url || tr[0]?.cover_url; return `<div class="ch-row"><span class="ch-n r${i + 1}"><b>${i + 1}</b><button class="ch-play" data-playall="alb-${esc(r.id)}" aria-label="Lire ${esc(r.a.title)}">${I.play}</button></span><span class="ch-mv">${per !== 'all' ? moveOf(r.id, i + 1, prevRanks) : ''}</span><span class="ch-main">${cov ? `<img class="art" src="${esc(cov)}" alt="" loading="lazy">` : `<div class="art ph">${esc(r.a.title[0])}</div>`}<span class="ch-t"><a href="#/album/${esc(r.id)}"><b>${esc(r.a.title)}</b></a><small>${albKind(r.a)} · ${tr.length} titres${r.best ? ' · porté par « ' + esc(r.best.title) + ' »' : ''}</small></span></span><span class="ch-spark">${spark(r.s)}</span><span class="ch-v"><b>${num(r.n)}</b>${pctTxt(r.n, r.hasP ? r.pv : null)}</span><span class="ch-acts"></span></div>`; }).join('')}</div></section>`;
    }
    const podium = list.slice(0, 3).map((r, i) => `<a class="cpod p${i + 1}" href="#/u/${esc(r.p.id)}"><span class="cp-rank">${i + 1}</span><span class="aura ${i === 0 ? 'r-leg' : ''}" style="--dc:${['#ffd166', '#cfd8e3', '#e8a27a'][i]}">${avatar(r.p, i === 0 ? 120 : 92)}</span><b>${esc(r.p.username)}${cert(r.p, 18)}</b><small>${nEc(r.n)}</small></a>`).join('');
    return head('', `Les artistes les plus écoutés · ${P[1]}, toutes leurs créations réunies.`) + `<section class="band"><div class="cpodium">${podium}</div>
      <div class="chart">${list.map((r, i) => `<a class="ch-row" href="#/u/${esc(r.p.id)}"><span class="ch-n r${i + 1}">${i + 1}</span><span class="ch-mv">${per !== 'all' ? moveOf(r.p.id, i + 1, prevRanks) : ''}</span><span class="ch-main">${avatar(r.p, 48)}<span class="ch-t"><b>${esc(r.p.username)}${cert(r.p, 15)}</b><small>${r.best ? 'Tube : ' + esc(r.best.title) : ''}</small></span></span><span class="ch-spark">${spark(r.s)}</span><span class="ch-v"><b>${num(r.n)}</b>${pctTxt(r.n, r.hasP ? r.pv : null)}</span><span class="ch-acts"></span></a>`).join('')}</div></section>`;
  }

  let all;
  if (view === 'rising') all = pool.filter(t => prv(t) != null && val(t) > (prv(t) || 0)).sort((a, b) => (val(b) - (prv(b) || 0)) - (val(a) - (prv(a) || 0)) || val(b) - val(a));
  else if (view === 'new') all = pool.filter(t => t.approved_at && Date.now() - Date.parse(t.approved_at) < 30 * 864e5).sort((a, b) => val(b) - val(a) || Date.parse(b.approved_at) - Date.parse(a.approved_at));
  else all = pool.filter(t => val(t) > 0).sort((a, b) => val(b) - val(a) || (b.plays || 0) - (a.plays || 0));
  const list = all.slice(0, N);
  const prevRanks = prevRanksOf(pool, t => prv(t) || 0, t => t.id);
  ctx('top', list.map(t => t.id));
  if (!list.length) return head('', '') + `<section class="band"><div class="empty">${view === 'rising' ? 'Rien ne monte sur cette période… pour l\'instant.' : view === 'new' ? 'Pas de nouveauté ces 30 derniers jours.' : 'Aucune écoute sur cette période.'}</div></section>`;
  const total = list.reduce((a, t) => a + val(t), 0);
  const badges = (t, i) => { const n = val(t), p = prv(t), b = []; if (view === 'chart' && i === 0) b.push(`<span class="tb top1">${I.crown}N°1</span>`); if (p != null && per !== 'all' && n >= 5 && n >= p * 1.5 + 1) b.push(`<span class="tb fire">${I.fire}En feu</span>`); if (isNew(t)) b.push('<span class="tb new">Nouveau</span>'); else if (p === 0 && n > 0 && per !== 'all') b.push('<span class="tb entry">Entrée</span>'); return b.length ? `<span class="tbs">${b.join('')}</span>` : ''; };
  const podium = view === 'chart' ? list.slice(0, 3).map((t, i) => `<div class="cpod p${i + 1} trk-pod" data-tid="${esc(t.id)}"><button class="cp-art" data-play="${esc(t.id)}" data-ctx="top" aria-label="Lire ${esc(t.title)}">${art(t)}<span class="cp-play">${I.play}</span></button><span class="cp-rank">${i + 1}</span><a href="#/track/${esc(t.id)}"><b>${esc(t.title)}${awardMini(t)}</b></a><small>${artistLinks(t)}</small><em>${nEc(val(t))}</em></div>`).join('') : '';
  const sub = view === 'rising' ? `Les plus fortes progressions · ${P[1]} contre la période d'avant.` : view === 'new' ? `Les sorties des 30 derniers jours, classées par écoutes · ${P[1]}.` : `${nEc(total)}${sb ? (total > 1 ? ' validées' : ' validée') : ''} · ${P[1]}${per === 'week' ? ' · mis à jour en direct' : ''}.`;
  return head('top', sub) + `<section class="band">${podium ? `<div class="cpodium">${podium}</div>` : ''}
    <div class="chart v4"><div class="ch-h"><span>#</span><span></span><span>Titre</span><span class="ch-hide">Tendance</span><span>Écoutes</span><span></span></div>
    ${list.map((t, i) => { const n = val(t), p = prv(t); return `<div class="ch-row trk" data-tid="${esc(t.id)}"><span class="ch-n r${i + 1}"><b>${i + 1}</b><button class="ch-play" data-play="${esc(t.id)}" data-ctx="top" aria-label="Lire ${esc(t.title)}">${I.play}</button></span><span class="ch-mv">${per !== 'all' && n ? moveOf(t.id, i + 1, prevRanks) : ''}</span>
      <span class="ch-main">${art(t)}<span class="ch-t"><a href="#/track/${esc(t.id)}"><b>${esc(t.title)}${awardMini(t)}</b></a><small>${artistLinks(t)}${t.genre ? ' · ' + esc(t.genre) : ''}</small>${badges(t, i)}</span></span>
      <span class="ch-spark ch-hide">${spark((data.get(t.id) || {}).s)}</span>
      <span class="ch-v"><b>${num(n)}</b>${pctTxt(n, p)}</span>
      <span class="ch-acts"><button class="ic sm" data-qadd="${esc(t.id)}" aria-label="Ajouter à la file" title="Ajouter à la file">${I.queue}</button><button class="ic sm heart ${S.likes.has(t.id) ? 'on' : ''}" data-like="${esc(t.id)}" aria-label="J'aime">${S.likes.has(t.id) ? I.heartF : I.heart}</button><button class="ic sm" data-more="${esc(t.id)}" data-ctx="top" aria-label="Options">${I.more}</button></span></div>`; }).join('')}</div></section>`;
}
async function vMix(id) {
  const m = S.mixes.find(x => x.id === id);
  if (!m) return '<section class="band"><div class="empty">Mix introuvable.</div></section>';
  const tr = mixTracks(m); ctx('mix-' + id, tr.map(t => t.id));
  const tot = tr.reduce((a, t) => a + (t.duration || 0), 0);
  return `<section class="hero" style="background:linear-gradient(180deg,color-mix(in srgb,${esc(m.color)} 55%,transparent),transparent)">${mixArt(m)}
    <div class="txt"><small>Mix Spotiroh</small><h1>${esc(m.title)}</h1><p>${m.description ? esc(m.description) + '<br>' : ''}${tr.length} titres · ${Math.round(tot / 60)} min</p>
    <div class="row"><button class="bigplay" data-playall="mix-${esc(id)}" aria-label="Lire le mix">${I.play}</button><button class="pill ghost" data-shuffleall="mix-${esc(id)}">${I.shuf} Aléatoire</button>${S.isAdmin ? `<button class="chip" data-editmix="${esc(id)}">${I.edit} Modifier le mix</button>` : ''}</div></div></section>
  <section class="band">${rows(tr, 'mix-' + id, { empty: 'Ce mix est vide.' })}</section>`;
}
const topN = () => { const n = Number(S.home?.topLimit); return n > 0 ? n : n === 0 && S.home?.topLimit === 0 ? Infinity : 15; };
const topSel = () => S.isAdmin ? `<label class="topsel">${I.edit} Afficher <select class="inline-sel" data-toplimit>${[5, 10, 15, 20, 25, 30, 50, 0].map(n => `<option value="${n}" ${(topN() === n || (n === 0 && topN() === Infinity)) ? 'selected' : ''}>${n ? 'le top ' + n : 'tout'}</option>`).join('')}</select></label>` : '';
function topArtists(mode) {
  const m = new Map();
  S.tracks.forEach(t => artistsOf(t).forEach(p => {
    const r = m.get(p.id) || { p, all: 0, week: 0, prev: 0, n: 0, best: null };
    r.all += t.plays || 0; r.week += S.week.get(t.id) || 0; r.prev += S.prevWeek.get(t.id) || 0; r.n++;
    if (!r.best || (t.plays || 0) > (r.best.plays || 0)) r.best = t;
    m.set(p.id, r);
  }));
  return [...m.values()].sort((a, b) => (mode === 'week' ? b.week - a.week || b.all - a.all : b.all - a.all || b.week - a.week));
}
/* ---------- Top : classement façon « charts » ---------- */
// mouvement par rapport à la semaine d'avant : nouveau, ▲ monte, ▼ descend, = stable
const TRI = '<svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1 9.5 9h-9z" fill="currentColor"/></svg>';
function moveOf(id, rank, prevRanks) {
  if (!prevRanks.has(id)) return '<span class="mv new" title="Nouvelle entrée">NOUV.</span>';
  const d = prevRanks.get(id) - rank;
  return d > 0 ? `<span class="mv up" title="Monte de ${d}">${TRI}${d}</span>` : d < 0 ? `<span class="mv down" title="Descend de ${-d}">${TRI}${-d}</span>` : '<span class="mv eq" title="Même place">=</span>';
}
const weekRange = () => { const e = new Date(), b = new Date(Date.now() - 6 * 864e5), f = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); return f(b) + ' – ' + f(e); };
/* ---------- recherche façon Spotify ---------- */
S.q = '';
let profSearchT = null, profCache = new Map();
async function searchProfiles(v) {
  if (!sb || v.length < 2) return [];
  if (profCache.has(v)) return profCache.get(v);
  const { data } = await sb.from('profiles').select('id,username,avatar_url,avatar_color,verified,is_creator,role').ilike('username', '%' + v.replace(/[%_]/g, '') + '%').limit(8);
  profCache.set(v, data || []); return data || [];
}
function browseTiles() {
  const tint = i => ['#e13300', '#8400e7', '#1e3264', '#27856a', '#e8115b', '#148a08', '#bc5900', '#503750', '#0d73ec', '#af2896'][i % 10];
  const tiles = [
    { h: '#/flux', t: 'Flux Continu', c: '#e5192d', img: null },
    { h: '#/top', t: 'Top Spotiroh', c: '#8400e7', img: topWeek()[0]?.cover_url },
    { h: '#/top/artists', t: 'Top artistes', c: '#1e3264', img: null },
    { h: '#/ia', t: 'Spotiroh IA', c: '#7b2ff7', img: null },
    { h: '#/jeux', t: 'Jams & jeux', c: '#e8115b', img: null },
    ...S.albums.map((a, i) => ({ h: '#/album/' + a.id, t: a.title, sub: albKind(a), c: tint(i + 3), img: a.cover_url || albumTracks(a.id)[0]?.cover_url })),
    ...S.mixes.filter(m => m.published !== false).map((m, i) => ({ h: '#/mix/' + m.id, t: m.title, sub: 'Mix', c: m.color || tint(i + 6), img: m.cover_url })),
  ];
  return `<div class="hd"><h2>Parcourir tout</h2></div><div class="browse-grid">${tiles.map(x => `<a class="btile" href="${esc(x.h)}" style="--bc:${esc(x.c)}"><b>${esc(x.t)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}${x.img ? `<img src="${esc(x.img)}" alt="" loading="lazy">` : ''}</a>`).join('')}</div>`;
}
async function drawSearch() {
  const box = $('qRes'); if (!box) return;
  const raw = S.q.trim(), v = norm(raw);
  if (!v) { box.innerHTML = browseTiles(); return; }
  const tr = S.tracks.filter(t => norm(t.title + ' ' + artistText(t) + ' ' + ((S.albumById.get(t.album_id) || {}).title || '')).includes(v))
    .sort((a, b) => (norm(b.title).startsWith(v) - norm(a.title).startsWith(v)) || (b.plays || 0) - (a.plays || 0));
  const known = [...new Map(S.tracks.flatMap(artistsOf).map(a => [a.id, a])).values()].filter(a => norm(a.username).includes(v));
  const al = S.albums.filter(a => norm(a.title).includes(v));
  const pl = (S.publicPl || []).filter(p => norm(p.name).includes(v));
  const render = arts => {
    if (norm(S.q.trim()) !== v) return;
    const best = arts.find(a => norm(a.username) === v) || (tr[0] && norm(tr[0].title).startsWith(v) ? null : arts[0]);
    const bestHtml = best ? `<a class="bestcard" href="#/u/${esc(best.id)}">${avatar(best, 96)}<b>${esc(best.username)}${cert(best, 22)}</b><span class="tagk">Artiste</span></a>`
      : tr[0] ? `<div class="bestcard">${art(tr[0])}<b>${esc(tr[0].title)}</b><span><span class="tagk">Titre</span> ${esc(artistText(tr[0]))}</span><button class="bigplay" data-play="${esc(tr[0].id)}" data-ctx="search" aria-label="Lire ${esc(tr[0].title)}">${I.play}</button></div>` : '';
    ctx('search', tr.map(t => t.id));
    box.innerHTML = !tr.length && !arts.length && !al.length && !pl.length ? `<div class="empty">Aucun résultat pour « ${esc(raw)} ». Vérifie l'orthographe ou essaie un autre mot.</div>` : `
      ${bestHtml || tr.length ? `<div class="sres-top">${bestHtml ? `<div><div class="hd"><h2>Meilleur résultat</h2></div>${bestHtml}</div>` : ''}${tr.length ? `<div><div class="hd"><h2>Titres</h2></div>${rows(tr.slice(0, 4), 'search')}</div>` : ''}</div>` : ''}
      ${arts.length ? `<div class="hd" style="margin-top:22px"><h2>Artistes et profils</h2></div><div class="shelf">${arts.map(a => `<a class="card acard" href="#/u/${esc(a.id)}">${avatar(a, 120)}<b>${esc(a.username)}${cert(a, 14)}</b><span>${S.tracks.some(t => artistsOf(t).some(x => x.id === a.id)) ? 'Artiste' : 'Profil'}</span></a>`).join('')}</div>` : ''}
      ${al.length ? `<div class="hd" style="margin-top:22px"><h2>Albums et EP</h2></div>${albumCards(al)}` : ''}
      ${tr.length > 4 ? `<div class="hd" style="margin-top:22px"><h2>Tous les titres</h2></div>${rows(tr, 'search')}` : ''}
      ${pl.length ? `<div class="hd" style="margin-top:22px"><h2>Playlists</h2></div><div class="grid">${pl.map(p => `<a class="card" href="#/playlist/${esc(p.id)}"><div class="art ph" style="width:100%;aspect-ratio:1;border-radius:8px;margin-bottom:10px">${esc(p.name.charAt(0).toUpperCase())}</div><b>${esc(p.name)}</b><span>par ${esc(p.profiles?.username || '?')}</span></a>`).join('')}</div>` : ''}`;
    markPlaying();
  };
  render(known);
  clearTimeout(profSearchT);
  profSearchT = setTimeout(async () => { const more = await searchProfiles(v); const all = [...new Map([...known, ...more].map(a => [a.id, a])).values()]; if (all.length !== known.length) render(all); }, 250);
}
async function vSearch() {
  if (sb && S.publicPl === null) { const { data } = await sb.from('playlists').select('id,name,owner,profiles(username)').eq('is_public', true).limit(50); S.publicPl = data || []; }
  onMount(() => {
    const q = $('q'); q.value = S.q; $('tq').value = S.q;
    if (innerWidth <= 860) q.focus({ preventScroll: true }); else { $('tq').focus(); }
    q.addEventListener('input', () => { S.q = q.value; $('tq').value = S.q; drawSearch(); });
    drawSearch();
  });
  return `<section class="band"><h1 class="m-only" style="font-size:30px;margin-bottom:12px">Rechercher</h1><label class="tsfield page m-only">${I.search}<input id="q" type="search" placeholder="Que veux-tu écouter ?" aria-label="Rechercher" autocomplete="off"></label></section><section class="band" style="padding-top:0"><div id="qRes"></div></section>`;
}
async function vLibrary(arg) {
  if (arg === 'offline') return vOffline();
  if (!sb) return '<section class="band"><div class="empty">Ton espace perso arrive quand Supabase est branché.</div></section>';
  if (!S.user) return `<section class="band"><div class="empty"><h2 style="color:var(--ink);margin-bottom:8px">Ton espace Spotiroh</h2><p>Connecte-toi pour liker des sons, créer tes playlists et proposer tes morceaux.</p><div class="row" style="justify-content:center"><button class="pill" data-auth="signup">Créer un compte</button><button class="pill ghost" data-auth="login">Se connecter</button></div></div></section>`;
  const p = S.profile;
  const [h, sub] = await Promise.all([
    sb.from('plays').select('track_id,created_at').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(60),
    sb.from('tracks').select('id,status').eq('submitted_by', S.user.id),
  ]);
  const plays = h.data || []; const seen = new Set();
  const hist = plays.map(r => r.track_id).filter(id => !seen.has(id) && seen.add(id) && S.byId.has(id)).slice(0, 12).map(id => S.byId.get(id));
  const liked = S.tracks.filter(t => S.likes.has(t.id));
  const pend = (sub.data || []).filter(t => t.status === 'pending').length;
  return `<section class="hero">${avatar(p, 160, 'box-shadow:var(--shadow)')}
    <div class="txt"><small>Mon espace${S.isAdmin ? ' · admin' : ''}</small><h1 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">${esc(p.username)}${cert(p, 34)}</h1><p>${p.bio ? esc(p.bio) + '<br>' : ''}${liked.length} titres likés · ${S.playlists.length} playlists · ${(sub.data || []).length} sons proposés${pend ? ` (${pend} en attente)` : ''}</p>
    <div class="row acts2"><button class="pill" data-newpl>${I.plus} Nouvelle playlist</button><a class="pill ghost" href="#/profile">${I.edit} Modifier mon profil</a><a class="pill ghost" href="#/u/${esc(p.id)}">${I.user} Voir mon profil</a><a class="pill ghost" href="#/submit">${I.up} Proposer un son</a></div></div></section>
  <section class="band"><div class="hd"><h2>Mes playlists</h2></div><div class="grid">
    <a class="card" href="#/playlist/liked"><div class="art ph" style="width:100%;aspect-ratio:1;border-radius:10px;margin-bottom:10px">${I.heartF}</div><b>Titres likés</b><span>${liked.length} titres</span></a>
    ${S.playlists.map(pl => `<a class="card" href="#/playlist/${esc(pl.id)}"><div class="art ph" style="width:100%;aspect-ratio:1;border-radius:10px;margin-bottom:10px">${esc(pl.name.charAt(0).toUpperCase())}</div><b>${esc(pl.name)}</b><span>${pl.is_public ? 'Publique' : 'Privée'}</span></a>`).join('')}
    <button class="card" data-newpl style="display:grid;place-items:center;min-height:180px;border:2px dashed var(--line);background:none">${I.plus}<b>Créer une playlist</b></button>
  </div></section>
  ${S.sharedPl.length ? `<section class="band"><div class="hd"><h2>Partagées avec moi</h2></div><div class="grid">${S.sharedPl.map(pl => `<a class="card" href="#/playlist/${esc(pl.id)}"><div class="art ph" style="width:100%;aspect-ratio:1;border-radius:10px;margin-bottom:10px">${esc(pl.name.charAt(0).toUpperCase())}</div><b>${esc(pl.name)}</b><span>par ${esc(pl.profiles?.username || '?')}${pl.collaborative ? ' · à plusieurs' : ''}</span></a>`).join('')}</div></section>` : ''}
  ${S.following.size ? `<section class="band"><div class="hd"><h2>Artistes suivis</h2></div><div class="shelf">${[...new Map(S.tracks.flatMap(artistsOf).filter(a => S.following.has(a.id)).map(a => [a.id, a])).values()].map(a => `<a class="card acard" href="#/u/${esc(a.id)}">${avatar(a, 120)}<b>${esc(a.username)}${cert(a, 14)}</b><span>Abonné</span></a>`).join('')}</div></section>` : ''}
  <section class="band"><a class="browse" href="#/library/offline">${I.arrDown}<span><b>Hors ligne</b><small>${offlineIds().length ? offlineIds().length + ' son' + (offlineIds().length > 1 ? 's' : '') + ' téléchargé' + (offlineIds().length > 1 ? 's' : '') + ' sur cet appareil' : 'Télécharge des sons pour les écouter sans réseau'}</small></span>${I.next2}</a></section>
  <section class="band"><div class="hd"><h2>Écoutés récemment</h2></div>${rows(hist, 'hist', { empty: 'Lance un son, il apparaîtra ici.' })}</section>`;
}
async function vOffline() {
  const list = offlineIds().map(id => S.byId.get(id)).filter(Boolean);
  let used = '';
  try { const e = await navigator.storage.estimate(); used = Math.round((e.usage || 0) / 1048576) + ' Mo utilisés'; } catch (e) {}
  return `<section class="hero"><div class="art ph" style="width:clamp(150px,22vw,220px);aspect-ratio:1;border-radius:var(--r)">${I.arrDown}</div><div class="txt"><small>Sur cet appareil</small><h1>Hors ligne</h1><p>${list.length} son${list.length > 1 ? 's' : ''}${used ? ' · ' + used : ''}<br>Ces sons se lisent même sans réseau (métro, avion…).</p>
    <div class="row"><button class="bigplay" data-playall="offline" aria-label="Lire">${I.play}</button><button class="pill ghost" data-shuffleall="offline">${I.shuf} Aléatoire</button>${list.length ? '<button class="chip" data-offclear>Tout supprimer</button>' : ''}</div></div></section>
    <section class="band">${rows(list, 'offline', { empty: 'Rien pour l\'instant. Touche ⋯ sur un son, ou « Hors ligne » sur une playlist ou un album.' })}</section>`;
}
async function vPlaylist(id) {
  if (!sb && id !== 'liked') return '<section class="band"><div class="empty">Les playlists arrivent quand Supabase est branché.</div></section>';
  if (id === 'liked') {
    if (needLogin('Connecte-toi pour voir tes titres likés.')) return '<section class="band"><div class="empty">Connecte-toi pour voir tes titres likés.</div></section>';
    const list = S.tracks.filter(t => S.likes.has(t.id));
    return `<section class="hero"><div class="art ph" style="width:clamp(150px,22vw,220px);aspect-ratio:1;border-radius:var(--r)">${I.heartF}</div><div class="txt"><small>Playlist</small><h1>Titres likés</h1><p>${esc(S.profile?.username || '')} · ${list.length} titres</p><div class="row"><button class="bigplay" data-playall="liked" aria-label="Lire">${I.play}</button><button class="pill ghost" data-shuffleall="liked">${I.shuf} Aléatoire</button></div></div></section><section class="band">${rows(list, 'liked', { empty: 'Appuie sur le cœur d\'un son pour l\'ajouter ici.' })}</section>`;
  }
  const { data: pl } = await sb.from('playlists').select('*, profiles(username)').eq('id', id).maybeSingle();
  if (!pl) return '<section class="band"><div class="empty">Playlist introuvable ou privée.</div></section>';
  const [{ data: items }, { data: mem }] = await Promise.all([sb.from('playlist_tracks').select('track_id,position,added_by').eq('playlist_id', id).order('position').order('added_at'), sb.from('playlist_members').select('profile_id').eq('playlist_id', id)]);
  const list = (items || []).map(r => S.byId.get(r.track_id)).filter(Boolean);
  const owner = S.user && pl.owner === S.user.id, member = S.user && (mem || []).some(m => m.profile_id === S.user.id);
  const mine = owner || (member && pl.collaborative);
  const mids = (mem || []).map(m => m.profile_id);
  const { data: people } = mids.length || pl.owner ? await sb.from('profiles').select('id,username,avatar_url,avatar_color').in('id', [pl.owner, ...mids]) : { data: [] };
  const crew = (people || []).sort((a, b) => (b.id === pl.owner) - (a.id === pl.owner));
  const covers = list.slice(0, 4);
  const mosaic = covers.length >= 4 ? `<div style="width:clamp(150px,22vw,220px);aspect-ratio:1;display:grid;grid-template-columns:1fr 1fr;border-radius:var(--r);overflow:hidden;box-shadow:var(--shadow);flex:none">${covers.map(t => `<img src="${esc(t.cover_url || '')}" alt="" style="width:100%;height:100%;object-fit:cover">`).join('')}</div>` : (covers[0] ? art(covers[0]) : `<div class="art ph" style="width:clamp(150px,22vw,220px);aspect-ratio:1;border-radius:var(--r)">${esc(pl.name.charAt(0).toUpperCase())}</div>`);
  const tot = list.reduce((a, t) => a + (t.duration || 0), 0);
  return `<section class="hero">${mosaic}<div class="txt"><small>Playlist ${pl.collaborative ? 'à plusieurs · ' : ''}${pl.is_public ? 'publique' : pl.share_friends === false ? 'privée' : 'visible par les amis'}</small><h1>${esc(pl.name)}</h1><p>par <a class="link" href="#/u/${esc(pl.owner)}">${esc(pl.profiles?.username || '?')}</a> · ${list.length} titres · ${Math.round(tot / 60)} min</p>
    ${crew.length > 1 ? `<div class="crew">${crew.map(c => `<a href="#/u/${esc(c.id)}" title="${esc(c.username)}${c.id === pl.owner ? ' (créateur de la playlist)' : ''}">${avatar(c, 34)}</a>`).join('')}<span>${crew.length} participant${crew.length > 1 ? 's' : ''}${pl.collaborative ? ' · tout le monde peut ajouter des sons' : ''}</span></div>` : ''}
    <div class="row"><button class="bigplay" data-playall="pl" aria-label="Lire">${I.play}</button><button class="pill ghost" data-shuffleall="pl">${I.shuf} Aléatoire</button>
    ${owner ? `<button class="pill ghost" data-plinvite="${esc(pl.id)}">${I.userPlus} Inviter</button><button class="ic" data-plmenu="${esc(pl.id)}" aria-label="Options de la playlist">${I.more}</button>` : ''}${member ? `<button class="chip" data-plleave="${esc(pl.id)}">Quitter la playlist</button>` : ''}${list.length ? `<button class="chip" data-offline="pl" data-label="${esc(pl.name)}">${I.arrDown} Hors ligne</button>` : ''}</div></div></section>
  ${mine && list.length > 1 ? `<p class="sorthint">${isTouch ? 'Maintiens un son puis fais-le glisser pour changer l\'ordre.' : 'Clique et fais glisser un son pour changer l\'ordre.'}</p>` : ''}<section class="band">${rows(list, 'pl', { pl: mine ? pl.id : '', sortable: mine && list.length > 1 ? pl.id : '', empty: mine ? 'Ajoute des sons avec le bouton ⋯ d\'un titre.' : 'Cette playlist est vide.' })}</section>`;
}
async function vTrack(id) {
  const t = S.byId.get(id);
  if (!t) return '<section class="band"><div class="empty">Ce son est introuvable.</div></section>';
  let likes = 0, by = '';
  if (sb) {
    const [l, p] = await Promise.all([sb.from('likes').select('user_id', { count: 'exact', head: true }).eq('track_id', id), t.submitted_by ? sb.from('profiles').select('username').eq('id', t.submitted_by).maybeSingle() : Promise.resolve({ data: null })]);
    likes = l.count || 0; by = p.data?.username || '';
  }
  ctx('one', [id]);
  const liked = S.likes.has(id);
  return `<section class="hero">${art(t)}<div class="txt"><small>${relLabel(t)}</small><h1>${esc(t.title)}${isNew(t) ? ' ' + NEWB : ''}</h1><div class="rtags">${relTag(t)}</div><p>${artistLinks(t)}${by ? ' · proposé par ' + esc(by) : ''}${t.duration ? ' · ' + fmt(t.duration) : ''}</p>
    <div class="row"><button class="bigplay" data-play="${esc(id)}" data-ctx="all" aria-label="Lire">${I.play}</button>${/^\d+$/.test(S.routeExtra || '') && +S.routeExtra < (t.duration || 1e9) ? `<button class="pill" data-playat="${esc(id)}:${+S.routeExtra}">${I.play} Écouter à partir de ${fmt(+S.routeExtra)}</button>` : ''}<button class="pill ghost" data-flux="${esc(id)}">${I.flow} Flux depuis ce son</button><button class="pill ghost" data-mp3="${esc(id)}">${I.mp3} MP3</button><button class="ic heart ${liked ? 'on' : ''}" data-like="${esc(id)}" aria-label="J'aime" aria-pressed="${liked}">${liked ? I.heartF : I.heart}</button><button class="ic" data-more="${esc(id)}" data-ctx="all" aria-label="Options">${I.more}</button><button class="pill ghost" data-share="${esc(id)}">${I.share} Partager</button><button class="pill ghost" data-story="${esc(id)}">${I.gift} Carte story</button><button class="pill ghost" data-lyrics="${esc(id)}">${I.mic} Paroles</button>${S.isAdmin ? `<a class="chip" href="#/lyrics/${esc(id)}">${I.edit} Éditer les paroles</a><button class="chip" data-edit="${esc(id)}">${I.edit} Modifier le son</button>` : ''}</div></div></section>
  ${sb ? `<section class="band"><div class="boxes"><div class="stat"><b>${num(t.plays)}</b><span>écoutes au total</span></div><div class="stat"><b>${num(S.week.get(id) || 0)}</b><span>écoutes cette semaine</span></div><div class="stat"><b>${num(likes)}</b><span>likes</span></div><div class="stat"><b>#${topAll().findIndex(x => x.id === id) + 1}</b><span>au Top Spotiroh</span></div></div>${awardsBlock(t)}</section>` : ''}
  ${artistsOf(t).length ? `<section class="band"><div class="hd"><h2>${artistsOf(t).length > 1 ? 'Les artistes' : 'L\'artiste'}</h2></div><div class="artcards n${Math.min(artistsOf(t).length, 3)}">${artistsOf(t).map(p => artistCard(p)).join('')}</div></section>` : ''}`;
}
function awardsBlock(t) {
  if (!S.tiers.length) return '';
  const got = trackAwards(t), nx = nextTier(t);
  if (!got.length && !nx) return '';
  return `<div class="awards"><div class="hd"><h2>Récompenses</h2></div>
    ${got.length ? `<div class="awrow">${got.slice().reverse().map(a => `<div class="awd" style="--dc:${esc(a.color)}">${discSvg(a.color, 64)}<b>${esc(a.name)}</b></div>`).join('')}</div>` : ''}
    ${nx ? `<div class="nexta">${discSvg(nx.tier.color, 34)}<div style="flex:1;min-width:0"><b>Prochain : ${esc(nx.tier.name)}</b><small>${nx.parts.map(x => `${num(x.cur)} / ${num(x.goal)} ${x.k}`).join(nx.tier.mode === 'and' ? ' et ' : ' ou ')}</small><span class="meter big" aria-hidden="true"><i style="width:${nx.pct}%"></i></span></div><span class="pct">${nx.pct}%</span></div>` : ''}</div>`;
}
async function vSubmit() {
  if (!sb) return '<section class="band"><div class="empty">Proposer un son sera possible quand Supabase sera branché.</div></section>';
  if (!S.user) return `<section class="band"><div class="empty"><h2 style="color:var(--ink);margin-bottom:8px">Propose ton son</h2><p>Connecte-toi pour envoyer un morceau. Un admin l'écoute avant qu'il apparaisse sur Spotiroh.</p><div class="row" style="justify-content:center"><button class="pill" data-auth="signup">Créer un compte</button><button class="pill ghost" data-auth="login">Se connecter</button></div></div></section>`;
  const { data } = await sb.from('tracks').select('*').eq('submitted_by', S.user.id).order('created_at', { ascending: false });
  onMount(() => mountUpload($('subF'), false));
  const lab = { pending: 'En attente', approved: 'Publié', rejected: 'Refusé' };
  return `<section class="band"><h1 style="font-size:clamp(30px,5vw,44px);margin-bottom:6px">Proposer un son</h1><p class="muted" style="margin:0 0 20px">Ton morceau sera écouté par un admin avant d'apparaître pour tout le monde.</p>
    ${uploadForm('subF', 'Envoyer pour validation')}</section>
  <section class="band"><div class="hd"><h2>Mes propositions</h2></div>${(data || []).length ? (data || []).map(t => `<div class="adm">${art(t)}<div><div class="row" style="justify-content:space-between"><b>${esc(t.title)}</b><span class="status ${t.status}">${lab[t.status]}</span></div><span class="muted" style="font-size:14px">${esc(artistText(t))} · envoyé ${ago(t.created_at)}</span>${t.review_note ? `<p style="margin:6px 0 0;font-size:14px">Note de l'admin : ${esc(t.review_note)}</p>` : ''}${t.status !== 'approved' ? `<div class="row" style="margin-top:8px"><button class="chip" data-delsub="${esc(t.id)}">${I.trash} Retirer</button></div>` : ''}</div></div>`).join('') : '<div class="empty">Tu n\'as encore rien proposé.</div>'}</section>`;
}
function uploadForm(id, cta, admin) {
  return `<form class="form" id="${id}">${admin ? releasePicker(null) : ''}
    <div class="field"><label for="${id}T">Titre</label><input class="input" id="${id}T" maxlength="80" required></div>
    <div class="field"><label for="${id}A">Artiste</label><input class="input" id="${id}A" maxlength="60" value="${esc(S.profile?.username || 'Les Roh')}" required></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Son (mp3, m4a, wav · 50 Mo max)</span><label class="drop" data-drop>${I.up}<span data-lab>Choisis ou glisse ton fichier audio</span><input type="file" accept="audio/*,.mp3,.m4a,.wav" data-audio required></label></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Cover (optionnelle)</span><label class="drop" data-drop>${I.disc}<span data-lab>Choisis une image carrée</span><input type="file" accept="image/*" data-cover></label></div>
    <button class="pill" data-go style="justify-self:start">${esc(cta)}</button>
  </form>`;
}
function mountUpload(form, admin) {
  if (!form) return;
  form.querySelectorAll('[data-drop]').forEach(d => {
    const inp = d.querySelector('input'), lab = d.querySelector('[data-lab]');
    inp.addEventListener('change', () => { if (inp.files[0]) lab.textContent = inp.files[0].name; });
    d.addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); });
    d.addEventListener('dragleave', () => d.classList.remove('over'));
    d.addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); if (e.dataTransfer.files[0]) { inp.files = e.dataTransfer.files; inp.dispatchEvent(new Event('change')); } });
  });
  form.onsubmit = async e => {
    e.preventDefault();
    const fa = form.querySelector('[data-audio]').files[0], fc = form.querySelector('[data-cover]').files[0];
    if (!fa) { toast('Choisis un fichier audio'); return; }
    if (fa.size > 50 * 1024 * 1024) { toast('Fichier trop lourd (50 Mo max)'); return; }
    const go = form.querySelector('[data-go]'); const txt = go.textContent; go.disabled = true; go.innerHTML = '<span class="spin"></span> Envoi en cours…';
    try {
      const title = form.querySelector('[id$=T]').value.trim(), artist = form.querySelector('[id$=A]').value.trim();
      const dir = admin ? 'catalog' : 'submissions/' + S.user.id;
      const stamp = Date.now() + '-' + slugify(title);
      const ext = (fa.name.split('.').pop() || 'mp3').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
      const dur = await probe(fa);
      const ua = await sb.storage.from(BUCKET).upload(`${dir}/${stamp}.${ext}`, fa, { contentType: fa.type || (ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg') });
      if (ua.error) throw ua.error;
      let cover_url = null;
      if (fc) { const blob = await shrink(fc); const uc = await sb.storage.from(BUCKET).upload(`${dir}/${stamp}.jpg`, blob, { contentType: 'image/jpeg' }); if (uc.error) throw uc.error; cover_url = fileUrl(uc.data.path); }
      const row = { title, artist, audio_url: fileUrl(ua.data.path), cover_url, duration: dur };
      if (admin) { const rel = readRelease(form); Object.assign(row, { status: 'approved', position: Math.max(0, ...S.tracks.map(t => t.position || 0)) + 1 }, rel ? { release_at: rel, approved_at: rel } : {}); }
      const ins = await sb.from('tracks').insert(row);
      if (ins.error) throw ins.error;
      toast(admin ? 'Son publié !' : 'Son envoyé ! Un admin va l\'écouter.');
      if (admin) await loadCatalog(); else await loadPending();
      route();
    } catch (err) { toast('Envoi impossible : ' + (err.message || 'erreur')); go.disabled = false; go.textContent = txt; }
  };
}
function probe(f) { return new Promise(res => { const a = new Audio(), u = URL.createObjectURL(f); a.preload = 'metadata'; a.onloadedmetadata = () => { res(isFinite(a.duration) ? Math.round(a.duration) : null); URL.revokeObjectURL(u); }; a.onerror = () => res(null); a.src = u; setTimeout(() => res(null), 8000); }); }
async function shrinkWide(f, maxW = 1600) { try { const bm = await createImageBitmap(f); const s = Math.min(1, maxW / bm.width); const c = document.createElement('canvas'); c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s); c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); return await new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(), 'image/jpeg', .86)); } catch (e) { return f; } }
async function shrink(f) { try { const bm = await createImageBitmap(f); const s = Math.min(1, 800 / Math.min(bm.width, bm.height)); const side = Math.round(Math.min(bm.width, bm.height) * s); const c = document.createElement('canvas'); c.width = c.height = side; const sx = (bm.width - Math.min(bm.width, bm.height)) / 2, sy = (bm.height - Math.min(bm.width, bm.height)) / 2; c.getContext('2d').drawImage(bm, sx, sy, Math.min(bm.width, bm.height), Math.min(bm.width, bm.height), 0, 0, side, side); return await new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(), 'image/jpeg', .88)); } catch (e) { return f; } }

async function vAdmin(tab) {
  if (!S.isAdmin) return '<section class="band"><div class="empty">Cette page est réservée aux admins.</div></section>';
  tab = tab || 'pending';
  // panel simplifié : 5 rubriques, et quelques sous-onglets dedans
  const GROUPS = [
    { k: 'pending', l: 'À valider', i: I.up, n: S.pending, tabs: [['pending', 'Sons proposés']] },
    { k: 'catalog', l: 'Musique', i: I.disc, tabs: [['catalog', 'Sons'], ['albums', 'Albums et EP'], ['home', 'Page d\'accueil'], ['audio', 'Analyse audio et genres']] },
    { k: 'users', l: 'Membres', i: I.users, tabs: [['users', 'Membres'], ['dist', 'Distinctions']] },
    { k: 'push', l: 'Diffusion', i: I.bell, tabs: [['push', 'Notifications'], ['events', 'Rewind']] },
    { k: 'stats', l: 'Stats', i: I.chart, tabs: [['stats', 'Statistiques']] },
  ];
  const grp = GROUPS.find(g => g.tabs.some(([k]) => k === tab)) || GROUPS[0];
  let body = '';
  if (tab === 'pending') {
    const { data, error: perr } = await sb.from('tracks').select('*, profiles!tracks_submitted_by_fkey(username)').eq('status', 'pending').order('created_at');
    if (perr) toast('Erreur de chargement : ' + perr.message);
    body = (data || []).length ? data.map(t => `<article class="pcard">
      <div class="pc-head">${art(t)}<div class="pc-info"><b>${esc(t.title)}</b><span>${esc(artistText(t))}${t.duration ? ' · ' + fmt(t.duration) : ''}</span><small>Proposé par ${esc(t.profiles?.username || '?')} · ${ago(t.created_at)}</small></div><span class="status pending">En attente</span></div>
      <audio controls preload="none" src="${esc(t.audio_url)}"></audio>
      <div class="pc-acts"><button class="pill" data-approve="${esc(t.id)}">Accepter</button><button class="pill ghost" data-reject="${esc(t.id)}">Refuser</button><button class="chip" data-edit="${esc(t.id)}">${I.edit} Artistes / album</button><button class="chip" data-hard="${esc(t.id)}">${I.trash} Supprimer</button></div>
    </article>`).join('') : '<div class="empty">Rien à valider. Les sons proposés par les Roh arriveront ici.</div>';
  } else if (tab === 'catalog') {
    onMount(() => mountUpload($('admF'), true));
    body = (S.scheduled.length ? `<div class="ablock"><div class="ab-head"><h2>Sorties programmées</h2><p>Ces sons sont cachés jusqu'à leur heure de sortie. Un compte à rebours s'affiche sur l'accueil.</p></div>${S.scheduled.map(t => `<div class="crow">${art(t)}<div class="ci"><b>${esc(t.title)}</b><span>${esc(artistText(t))} · ${esc(releaseLabel(t.release_at))}</span></div>${cdHtml(t.release_at)}<div class="cacts"><button class="chip" data-relnow="${esc(t.id)}">Sortir maintenant</button><button class="ic sm" data-edit="${esc(t.id)}" aria-label="Modifier">${I.edit}</button></div></div>`).join('')}</div>` : '') + `<details style="margin-bottom:18px"><summary class="pill" style="display:inline-flex;list-style:none">${I.plus} Ajouter un son</summary><div style="margin-top:16px">${uploadForm('admF', 'Publier', true)}</div></details>` +
      `<ol class="list">${S.tracks.map((t, i) => `<li class="crow"><span class="cn">${i + 1}</span>${art(t)}<div class="ci"><b>${esc(t.title)}</b><span>${relType(t) === 'album' ? 'Album' : 'Single'} · ${esc(artistText(t))} · ${num(t.plays)} écoutes</span></div><div class="cacts"><button class="ic sm" data-mv="-1" data-id="${esc(t.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">${I.arrUp}</button><button class="ic sm" data-mv="1" data-id="${esc(t.id)}" ${i === S.tracks.length - 1 ? 'disabled' : ''} aria-label="Descendre">${I.arrDown}</button><button class="ic sm" data-edit="${esc(t.id)}" aria-label="Modifier">${I.edit}</button><button class="ic sm" data-hard="${esc(t.id)}" aria-label="Supprimer">${I.trash}</button></div></li>`).join('')}</ol>`;
  } else if (tab === 'home') {
    const H = S.home || {}, hero = H.hero || {}, secs = H.sections || {};
    const opts = { album: S.albums.map(a => [a.id, a.title]), mix: S.mixes.map(m => [m.id, m.title]), track: S.tracks.map(t => [t.id, t.title]) };
    const spot = spotList(), hidden = S.tracks.filter(t => t.spotlight_hidden);
    const SEC = [['spotlight', 'Nouveaux sons'], ['mixes', 'Mixes'], ['friends', 'Amis'], ['recent', "Reprendre l'écoute"], ['top', 'En ce moment'], ['albums', 'Albums'], ['artists', 'Artistes populaires'], ['playlists', 'Playlists des Roh']];
    onMount(() => {
      const f = $('heroF'); const typeSel = $('hType'), idSel = $('hId');
      const fill = () => { const list = opts[typeSel.value] || []; idSel.innerHTML = list.map(([v, l]) => `<option value="${esc(v)}" ${v === hero.id ? 'selected' : ''}>${esc(l)}</option>`).join(''); idSel.disabled = !list.length; };
      typeSel.addEventListener('change', fill); fill();
      f.onsubmit = async e => { e.preventDefault(); await saveHome({ hero: { type: typeSel.value, id: typeSel.value === 'none' ? null : idSel.value, kicker: $('hK').value.trim() || 'À la une', title: $('hT').value.trim() || null, subtitle: $('hS').value.trim() || null } }); };
    });
    body = `<div class="ablock"><div class="ab-head"><h2>À la une</h2><p>Le grand bandeau en haut de l'accueil.</p></div>
      <form class="form" id="heroF" style="max-width:none">
        <div class="fgrid2"><div class="field"><label for="hType">Mettre en avant</label><select class="input" id="hType">${[['album', 'Un album'], ['mix', 'Un mix'], ['track', 'Un son'], ['none', 'Rien']].map(([v, l]) => `<option value="${v}" ${hero.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label for="hId">Lequel</label><select class="input" id="hId"></select></div>
        <div class="field"><label for="hK">Petit texte au-dessus</label><input class="input" id="hK" maxlength="30" value="${esc(hero.kicker || 'À la une')}"></div>
        <div class="field"><label for="hT">Titre (laisser vide = titre d'origine)</label><input class="input" id="hT" maxlength="60" value="${esc(hero.title || '')}"></div></div>
        <div class="field"><label for="hS">Sous-titre</label><input class="input" id="hS" maxlength="120" value="${esc(hero.subtitle || '')}" placeholder="Ex. Le nouvel album des Roh, dispo maintenant"></div>
        <div><button class="pill">Enregistrer le bandeau</button></div></form></div>

      <div class="ablock"><div class="ab-head"><h2>Nouveaux sons</h2><p>Un son publié est mis en avant automatiquement pendant <select class="inline-sel" data-spotdays>${[1, 2, 3, 7, 14].map(d => `<option value="${d}" ${spotDays() === d ? 'selected' : ''}>${d === 1 ? '24 h' : d + ' jours'}</option>`).join('')}</select>. Tu peux aussi épingler un son ou en retirer un.</p></div>
        ${spot.length ? spot.map(t => `<div class="crow">${art(t)}<div class="ci"><b>${esc(t.title)}</b><span>${isPinned(t) ? 'Épinglé jusqu\'au ' + new Date(t.spotlight_until).toLocaleDateString('fr-FR') : 'Automatique · publié ' + ago(t.approved_at)}</span></div><div class="cacts"><button class="chip" data-spot="hide" data-id="${esc(t.id)}">Retirer</button></div></div>`).join('') : '<div class="empty" style="padding:18px">Aucun son mis en avant en ce moment.</div>'}
        <div class="addspot"><select class="input" id="spT">${S.tracks.filter(t => !isNew(t)).map(t => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('')}</select><select class="input" id="spD">${[3, 7, 14, 30].map(d => `<option value="${d}" ${d === 7 ? 'selected' : ''}>${d} jours</option>`).join('')}</select><button class="pill" data-spot="pin">${I.plus} Épingler</button></div>
        ${hidden.length ? `<p class="muted" style="margin:14px 0 6px;font-size:14px">Retirés de la mise en avant</p>${hidden.map(t => `<div class="crow">${art(t)}<div class="ci"><b>${esc(t.title)}</b><span>Masqué</span></div><div class="cacts"><button class="chip" data-spot="show" data-id="${esc(t.id)}">Remettre</button></div></div>`).join('')}` : ''}</div>

      <div class="ablock"><div class="ab-head"><h2>Mixes</h2><p>Des sélections de sons que tu proposes à tout le monde sur l'accueil.</p></div>
        ${S.mixes.map((m, i) => `<div class="crow">${mixArt(m)}<div class="ci"><a href="#/mix/${esc(m.id)}"><b>${esc(m.title)}</b></a><span>${mixTracks(m).length} titres${m.description ? ' · ' + esc(m.description) : ''}</span></div><div class="cacts"><button class="ic sm" data-mixmv="-1" data-id="${esc(m.id)}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">${I.arrUp}</button><button class="ic sm" data-mixmv="1" data-id="${esc(m.id)}" ${i === S.mixes.length - 1 ? 'disabled' : ''} aria-label="Descendre">${I.arrDown}</button><button class="ic sm" data-editmix="${esc(m.id)}" aria-label="Modifier">${I.edit}</button><button class="ic sm" data-delmix="${esc(m.id)}" aria-label="Supprimer">${I.trash}</button></div></div>`).join('')}
        <button class="pill" data-editmix="new" style="margin-top:6px">${I.plus} Créer un mix</button></div>

      <div class="ablock"><div class="ab-head"><h2>Classement</h2><p>Combien de sons et d'artistes la page Top affiche : ${topSel()}</p></div></div>
      <div class="ablock"><div class="ab-head"><h2>Sections de l'accueil</h2><p>Choisis ce qui s'affiche sur la page d'accueil.</p></div>
        ${SEC.map(([k, l]) => `<div class="toggle"><span>${l}</span><button type="button" class="switch" role="switch" aria-checked="${secs[k] !== false}" data-homesec="${k}" aria-label="${l}"></button></div>`).join('')}</div>`;
  } else if (tab === 'albums') {
    body = `<button class="pill" data-editalbum="new" style="margin-bottom:18px">${I.plus} Créer un album</button>` + (S.albums.length ? S.albums.map(a => { const tr = albumTracks(a.id); const cov = a.cover_url || tr[0]?.cover_url; return `<div class="crow">${cov ? `<img class="art" src="${esc(cov)}" alt="">` : `<div class="art ph">${esc(a.title.charAt(0))}</div>`}<div class="ci"><a href="#/album/${esc(a.id)}"><b>${esc(a.title)}</b></a><span>${tr.length} titres · sortie le ${new Date(a.release_date).toLocaleDateString('fr-FR')}</span></div><div class="cacts"><button class="ic sm" data-editalbum="${esc(a.id)}" aria-label="Modifier">${I.edit}</button><button class="ic sm" data-delalbum="${esc(a.id)}" aria-label="Supprimer">${I.trash}</button></div></div>`; }).join('') : '<div class="empty">Aucun album. Crée-en un, puis range les sons dedans depuis « Modifier » sur chaque son, ou directement ici.</div>');
  } else if (tab === 'users') {
    const { data } = await sb.from('profiles').select('*').order('created_at');
    const canRole = S.isCreator;
    body = (S.isCreator ? '' : '<p class="muted" style="margin:0 0 14px;font-size:14px">Seul le créateur peut nommer ou retirer des admins. Le profil du créateur est protégé.</p>') + (data || []).map(u => {
      const locked = u.is_creator && !S.isCreator, mine = (S.pbadges.get(u.id) || []).map(b => b.id);
      return `<div class="urow">${avatar(u, 48)}<div class="ci"><a href="#/u/${esc(u.id)}"><b>${esc(u.username)}${cert(u, 16)}</b></a><span>${u.is_creator ? 'Créateur' : u.role === 'admin' ? 'Admin' : 'Utilisateur'} · inscrit ${ago(u.created_at)}</span></div>
        <div class="uacts"><select class="input" data-cert="${esc(u.id)}" ${locked ? 'disabled' : ''} aria-label="Certification de ${esc(u.username)}"><option value="" ${!u.verified ? 'selected' : ''}>Sans certif</option>${Object.entries(CERTS).map(([k, c]) => `<option value="${k}" ${u.verified === k ? 'selected' : ''}>${c.name.replace('Certifié', 'Certif')}${k === 'blue' ? ' bleue' : ''}</option>`).join('')}</select><span class="certprev">${certOnly(u, 26)}</span>
        ${u.is_creator ? `<span class="chip me">${CROWN(14)} Créateur</span>` : u.id === S.user.id ? '<span class="chip me">C\'est toi</span>' : canRole ? `<button class="chip" data-role="${esc(u.id)}" data-to="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? 'Retirer admin' : 'Passer admin'}</button>` : `<span class="chip me">${u.role === 'admin' ? 'Admin' : 'Membre'}</span>`}</div>
        ${S.badges.length ? `<div class="ubadges">${S.badges.map(b => `<button class="bchip ${mine.includes(b.id) ? 'on' : ''}" ${locked ? 'disabled' : ''} data-givebadge="${esc(b.id)}" data-uid="${esc(u.id)}" style="--dc:${esc(b.color)}" aria-pressed="${mine.includes(b.id)}">${bIcon(b.icon, 14)}${esc(b.name)}</button>`).join('')}</div>` : ''}</div>`;
    }).join('');
  } else if (tab === 'dist') {
    { const { data } = await sb.from('profiles').select('id,verified'); S.adminUsers = data || []; }
    body = `<div class="ablock"><div class="ab-head"><h2>Certifications</h2><p>Le badge à côté du pseudo, en 3 niveaux : bleue, or (reflet doré) et holo (irisée, la plus rare). Tu l'attribues dans Membres.</p></div>
        <div class="certgrid">${Object.entries(CERTS).map(([k, c]) => `<div class="certcard" style="--dc:${c.color}">${certSvg(k, 54)}<b>${esc(c.name)}</b><small>${S.adminUsers ? S.adminUsers.filter(u => u.verified === k).length + ' membre(s)' : ''}</small></div>`).join('')}</div></div>
      <div class="ablock"><div class="ab-head"><h2>Disques (récompenses automatiques)</h2><p>Un son décroche un disque dès qu'il atteint le seuil d'écoutes et/ou de likes. Ses artistes reçoivent une notification et peuvent le mettre en vitrine sur leur profil.</p></div>
        ${S.tiers.map(t => `<div class="crow">${discSvg(t.color, 44)}<div class="ci"><b>${esc(t.name)}${t.active ? '' : ' <span class="muted">(désactivé)</span>'}</b><span>${[t.min_plays != null ? num(t.min_plays) + ' écoutes' : '', t.min_likes != null ? num(t.min_likes) + ' likes' : ''].filter(Boolean).join(t.mode === 'and' ? ' et ' : ' ou ')} · ${[...S.awards.values()].filter(l => l.some(a => a.id === t.id)).length} son(s)</span></div><div class="cacts"><button class="ic sm" data-edittier="${esc(t.id)}" aria-label="Modifier">${I.edit}</button><button class="ic sm" data-deltier="${esc(t.id)}" aria-label="Supprimer">${I.trash}</button></div></div>`).join('') || '<div class="empty" style="padding:18px">Aucun palier.</div>'}
        <div class="row" style="margin-top:8px"><button class="pill" data-edittier="new">${I.plus} Nouveau disque</button><button class="pill ghost" data-recompute>Recalculer tous les disques</button></div></div>
      <div class="ablock"><div class="ab-head"><h2>Distinctions spéciales</h2><p>Des badges que tu attribues à la main dans l'onglet Membres (ex. Beatmaker, Pionnier). Les distinctions Créateur et Admin s'affichent automatiquement.</p></div>
        ${S.badges.map(b => `<div class="crow"><span class="bico" style="--dc:${esc(b.color)}">${bIcon(b.icon, 22)}</span><div class="ci"><b>${esc(b.name)}</b><span>${esc(b.description || '')} · ${[...S.pbadges.values()].filter(l => l.some(x => x.id === b.id)).length} membre(s)</span></div><div class="cacts"><button class="ic sm" data-editbadge="${esc(b.id)}" aria-label="Modifier">${I.edit}</button><button class="ic sm" data-delbadge="${esc(b.id)}" aria-label="Supprimer">${I.trash}</button></div></div>`).join('') || '<div class="empty" style="padding:18px">Aucune distinction.</div>'}
        <button class="pill" data-editbadge="new" style="margin-top:8px">${I.plus} Nouvelle distinction</button></div>`;
  } else if (tab === 'radio') {
    const R = S.radioCfg;
    onMount(() => {
      const f = $('radF');
      f.onsubmit = async e => { e.preventDefault(); const ex = [...f.querySelectorAll('[data-rx]')].filter(c => !c.checked).map(c => c.value); await saveSetting('radio', { ...R, enabled: $('rEn').checked, announce: $('rAn').checked, builtin: $('rBi').checked, every: Number($('rEv').value), name: $('rNm').value.trim() || 'Spotiroh Radio', exclude: ex }); toast('Radio mise à jour'); };
      $('rJ').addEventListener('change', async e => {
        const files = [...e.target.files]; if (!files.length) return;
        const lab = $('rJlab'); lab.textContent = 'Envoi…';
        const list = [...(R.jingles || [])];
        for (const fl of files) { const up = await sb.storage.from(BUCKET).upload(`catalog/radio/${Date.now()}-${slugify(fl.name)}.${(fl.name.split('.').pop() || 'mp3').toLowerCase()}`, fl, { contentType: fl.type || 'audio/mpeg' }); if (up.error) { toast('Envoi impossible : ' + up.error.message); continue; } list.push({ url: fileUrl(up.data.path), name: fl.name.replace(/\.[^.]+$/, '') }); }
        await saveSetting('radio', { ...R, jingles: list }); toast('Jingles ajoutés'); route();
      });
    });
    body = `<form id="radF" class="form" style="max-width:none"><div class="ablock"><div class="ab-head"><h2>Antenne</h2><p>La radio joue les sons de Spotiroh en continu. Tout le monde entend le même son au même moment, comme une vraie radio.</p></div>
        <div class="toggle"><span>Radio allumée</span><input type="checkbox" class="cbx" id="rEn" ${R.enabled !== false ? 'checked' : ''}></div>
        <div class="toggle"><span>Animateur automatique<small>Une voix annonce les titres entre les sons (voix de synthèse du navigateur)</small></span><input type="checkbox" class="cbx" id="rAn" ${R.announce !== false ? 'checked' : ''}></div>
        <div class="fgrid2" style="margin-top:12px"><div class="field"><label for="rNm">Nom de la radio</label><input class="input" id="rNm" maxlength="40" value="${esc(R.name || 'Spotiroh Radio')}"></div>
        <div class="field"><label for="rEv">Un jingle tous les…</label><select class="input" id="rEv">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${Number(R.every || 3) === n ? 'selected' : ''}>${n} son${n > 1 ? 's' : ''}</option>`).join('')}</select></div></div></div>
      <div class="ablock"><div class="ab-head"><h2>Voix de l'animateur (jingles)</h2><p>Importe des petites annonces audio (mp3) : par exemple celles générées avec ElevenLabs. Elles passent par-dessus le début des sons, la musique baisse pendant ce temps.</p></div>
        <div class="toggle"><span>Annonces intégrées à l'app (${builtinJingles.length})<small>${builtinJingles.map(j => esc(j.name)).join(' · ') || 'Aucune'}</small></span><input type="checkbox" class="cbx" id="rBi" ${R.builtin === false ? '' : 'checked'}></div>
        ${builtinJingles.map(j => `<div class="crow"><span class="bico">${I.mic}</span><div class="ci"><b>${esc(j.name)}${j.when === 'night' ? ' <span class="muted">· la nuit</span>' : ''}</b><audio controls preload="none" src="${esc(j.url)}" style="height:34px;width:100%;max-width:340px"></audio></div></div>`).join('')}
        ${(R.jingles || []).map((j, i) => `<div class="crow"><span class="bico">${I.mic}</span><div class="ci"><b>${esc(j.name || 'Jingle ' + (i + 1))}</b><audio controls preload="none" src="${esc(j.url)}" style="height:34px;width:100%;max-width:340px"></audio></div><div class="cacts"><button type="button" class="ic sm" data-deljingle="${i}" aria-label="Supprimer">${I.trash}</button></div></div>`).join('') || '<div class="empty" style="padding:16px">Aucun jingle importé. Sans jingle, l\'animateur automatique parle seul.</div>'}
        <label class="drop" style="margin-top:8px">${I.up}<span id="rJlab">Importer des jingles (mp3, plusieurs possibles)</span><input type="file" id="rJ" accept="audio/*" multiple></label></div>
      <div class="ablock"><div class="ab-head"><h2>Programmation</h2><p>Décoche les sons qui ne doivent pas passer à la radio.</p></div>
        <div class="alist" style="max-height:320px">${S.tracks.map(t => `<label class="acheck"><input type="checkbox" data-rx value="${esc(t.id)}" ${(R.exclude || []).includes(t.id) ? '' : 'checked'}><span>${esc(t.title)}</span><small class="muted">${esc(artistText(t))}</small></label>`).join('')}</div></div>
      <div class="row"><button class="pill">Enregistrer la radio</button><a class="pill ghost" href="#/radio">${I.radio} Écouter</a></div></form>`;
  } else if (tab === 'push') {
    const [ps, hist, mem] = await Promise.all([sb.rpc('push_stats'), sb.from('admin_pushes').select('*').order('created_at', { ascending: false }).limit(20), sb.from('profiles').select('id,username').order('username')]);
    const st = ps.data || { devices: 0, members: 0, total: 0 };
    const TPL = [['🎶 Nouveau son ce soir', 'Un nouveau son des Roh sort ce soir, sois là !', ''], ['🎧 Jam ce soir', 'Rejoins la Jam : on écoute les sons des Roh ensemble, en direct.', '#/jeux'], ['💿 L\'album est dispo', 'Le nouvel album est sur Spotiroh. Lance-le !', S.albums[0] ? '#/album/' + S.albums[0].id : ''], ['🏆 Nouveau Top de la semaine', 'Qui est n°1 cette semaine ? Va voir le classement.', '#/top']];
    onMount(() => {
      const f = $('apF'); let target = 'all';
      const draw = () => {
        $('apPrevT').textContent = $('apT').value || 'Titre de la notification';
        $('apPrevB').textContent = $('apB').value || 'Ton message apparaîtra ici.';
        $('apUserRow').hidden = target !== 'user';
        $('apGo').innerHTML = I.bell + ' Envoyer' + (target === 'all' ? ' à tout le monde' : target === 'user' ? ' à ce membre' : target === 'artists' ? ' aux artistes' : target === 'admins' ? ' aux admins' : ' aux membres abonnés');
      };
      f.addEventListener('input', draw);
      f.querySelectorAll('[data-apt]').forEach(b => b.onclick = () => { target = b.dataset.apt; f.querySelectorAll('[data-apt]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
      f.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => { const t = TPL[+b.dataset.tpl]; $('apT').value = t[0]; $('apB').value = t[1]; $('apL').value = t[2]; draw(); });
      f.onsubmit = async e => {
        e.preventDefault();
        const uid = target === 'user' ? $('apU').value : null;
        if (target === 'user' && !uid) { toast('Choisis le membre'); return; }
        const who = target === 'user' ? $('apU').selectedOptions[0].textContent : { all: 'tout le monde', artists: 'tous les artistes', admins: 'les admins', push: 'les membres abonnés' }[target];
        if (!await ask('Envoyer la notification ?', `« ${$('apT').value.trim()} » sera envoyée à ${who}. Ceux qui ont activé les notifs la reçoivent sur leur téléphone.`, 'Envoyer')) return;
        const go = $('apGo'); go.disabled = true;
        const { data, error } = await sb.rpc('admin_send', { target, uid, t: $('apT').value.trim(), b: $('apB').value.trim(), l: $('apL').value });
        go.disabled = false;
        if (error) { toast('Envoi impossible : ' + error.message); return; }
        toast('Notification envoyée à ' + data + ' membre' + (data > 1 ? 's' : '') + ' 🔔'); loadNotifs().then(chrome); route();
      };
      draw();
    });
    const links = `<option value="">Ouvrir l'accueil</option><option value="#/flux">Le Flux Continu</option><option value="#/jeux">Jams & jeux</option><option value="#/top">Le Top</option>${S.rewindCfg?.enabled ? '<option value="#/rewind">Le Rewind</option>' : ''}<option value="#/submit">Proposer un son</option>${S.albums.map(a => `<option value="#/album/${esc(a.id)}">Album · ${esc(a.title)}</option>`).join('')}${S.mixes.map(m => `<option value="#/mix/${esc(m.id)}">Mix · ${esc(m.title)}</option>`).join('')}${S.tracks.map(t => `<option value="#/track/${esc(t.id)}">Son · ${esc(t.title)}</option>`).join('')}${(mem.data || []).map(u => `<option value="#/u/${esc(u.id)}">Profil · ${esc(u.username)}</option>`).join('')}`;
    body = `<div class="boxes"><div class="stat"><b>${num(st.members)}</b><span>membres sur ${num(st.total)} ont activé les notifs</span></div><div class="stat"><b>${num(st.devices)}</b><span>appareils abonnés</span></div><div class="stat"><b>${(hist.data || []).length}</b><span>envois récents</span></div></div>
      <div class="apush"><form class="ablock form" id="apF" style="max-width:none;margin:0">
        <div class="ab-head"><h2>Envoyer une notification</h2><p>Elle arrive dans la cloche de chacun et en push sur les téléphones qui ont activé les notifs.</p></div>
        <div class="field"><span style="font-size:14px;font-weight:600">Destinataires</span><div class="seg wrap">${[['all', 'Tout le monde'], ['artists', 'Les artistes'], ['admins', 'Les admins'], ['push', 'Notifs activées'], ['user', 'Un membre']].map(([k, l], i) => `<button type="button" data-apt="${k}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</div></div>
        <div class="field" id="apUserRow" hidden><label for="apU">Quel membre ?</label><select class="input" id="apU"><option value="">Choisir…</option>${(mem.data || []).map(u => `<option value="${esc(u.id)}">${esc(u.username)}</option>`).join('')}</select></div>
        <div class="field"><span style="font-size:14px;font-weight:600">Modèles rapides</span><div class="row">${TPL.map((t, i) => `<button type="button" class="chip" data-tpl="${i}">${esc(t[0])}</button>`).join('')}</div></div>
        <div class="field"><label for="apT">Titre</label><input class="input" id="apT" maxlength="80" required placeholder="Ex. 🎶 Le nouvel album sort vendredi !"></div>
        <div class="field"><label for="apB">Message</label><textarea class="input" id="apB" maxlength="200" placeholder="Ex. Rendez-vous à 20 h sur Spotiroh."></textarea></div>
        <div class="field"><label for="apL">Quand on touche la notif, ouvrir…</label><select class="input" id="apL">${links}</select></div>
        <div><button class="pill" id="apGo"></button></div>
      </form>
      <div class="phone" aria-label="Aperçu"><div class="ph-time">${hhmm(Date.now())}</div><div class="ph-date">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <div class="ph-notif"><img src="icons/icon-v2-192.png" alt=""><div><div class="ph-top"><b>SPOTIROH</b><span>maintenant</span></div><b id="apPrevT"></b><p id="apPrevB"></p></div></div></div></div>
      <div class="ablock" style="margin-top:18px"><div class="ab-head"><h2>Derniers envois</h2></div>
        ${(hist.data || []).map(h => `<div class="crow"><span class="bico">${I.bell}</span><div class="ci"><b>${esc(h.title)}</b><span>${esc(h.target_label || h.target)} · ${h.recipients} membre${h.recipients > 1 ? 's' : ''} · ${ago(h.created_at)}${h.body ? ' · ' + esc(h.body) : ''}</span></div></div>`).join('') || '<div class="empty" style="padding:16px">Aucun envoi pour l\'instant.</div>'}</div>`;
  } else if (tab === 'events') {
    const RW = S.rewindCfg || {};
    body = `<div class="ablock"><div class="ab-head"><h2>Spotiroh Rewind</h2><p>Le récap de l'année de chaque membre (sons les plus écoutés, minutes, artistes…). Il n'apparaît que quand tu l'actives, et disparaît quand tu le retires.</p></div>
        <div class="toggle"><span>Rewind ${esc(RW.year || new Date().getFullYear())} ${RW.enabled ? '<b style="color:var(--acc)">· en ligne</b>' : '· caché'}</span><button type="button" class="switch" role="switch" aria-checked="${!!RW.enabled}" data-rewind aria-label="Activer le Rewind"></button></div>
        <div class="row" style="margin-top:12px"><label class="muted" for="rwY" style="font-size:14px">Année</label><select class="inline-sel" id="rwY" data-rewindyear>${[0, 1].map(k => new Date().getFullYear() - k).map(y => `<option ${Number(RW.year || new Date().getFullYear()) === y ? 'selected' : ''}>${y}</option>`).join('')}</select>${RW.enabled ? `<a class="chip" href="#/rewind">${I.gift} Voir le Rewind</a>` : `<a class="chip" href="#/rewind">Aperçu (admin)</a>`}${RW.enabled ? '<button class="chip" data-rewindnotif>Prévenir tout le monde</button>' : ''}</div></div>
`;
  } else if (tab === 'audio') {
    body = adminAudioHtml();
  } else {
    const [u, pl, lk] = await Promise.all([sb.from('profiles').select('id', { count: 'exact', head: true }), sb.from('playlists').select('id', { count: 'exact', head: true }), sb.from('likes').select('track_id', { count: 'exact', head: true })]);
    const total = S.tracks.reduce((a, t) => a + (t.plays || 0), 0), week = [...S.week.values()].reduce((a, b) => a + b, 0);
    body = `<div class="boxes"><div class="stat"><b>${num(total)}</b><span>écoutes au total</span></div><div class="stat"><b>${num(week)}</b><span>écoutes cette semaine</span></div><div class="stat"><b>${num(u.count)}</b><span>comptes</span></div><div class="stat"><b>${S.tracks.length}</b><span>sons publiés</span></div><div class="stat"><b>${S.pending}</b><span>en attente</span></div><div class="stat"><b>${num(pl.count)}</b><span>playlists</span></div><div class="stat"><b>${num(lk.count)}</b><span>likes</span></div></div><div class="hd"><h2>Top de la semaine</h2></div>${rows(topWeek().slice(0, 10), 'admTop', { week: true })}`;
  }
  return `<section class="band"><h1 class="adm-h">Admin</h1>
    <nav class="adm-nav" aria-label="Rubriques admin">${GROUPS.map(g => `<a href="#/admin/${g.tabs[0][0]}" class="${g === grp ? 'on' : ''}">${g.i}<span>${g.l}</span>${g.n ? `<em>${g.n}</em>` : ''}</a>`).join('')}</nav>
    ${grp.tabs.length > 1 ? `<div class="adm-sub">${grp.tabs.map(([k, l]) => `<a href="#/admin/${k}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</div>` : ''}${!S.isCreator && !S.creatorExists ? `<div class="claim">${CROWN(40)}<div style="flex:1;min-width:200px"><b>Deviens le créateur de Spotiroh</b><small>Le créateur garde toujours la main : personne ne peut lui retirer ses droits, modifier son profil ou nommer des admins à sa place. Une seule personne peut l'être.</small></div><button class="pill" data-claim>Revendiquer</button></div>` : ''}${body}</section>`;
}
async function drawPushBox() {
  const box = $('pushBox'); if (!box) return;
  const st = await pushState();
  const T = { on: ['Activées sur cet appareil', 'Tu reçois une notif quand un son sort, quand ton son est validé, quand une de tes créations gagne un disque ou une distinction, et pour tes amis.', '<button class="pill ghost" data-push="off">Désactiver</button><button class="chip" data-push="test">Tester</button>'],
    off: ['Désactivées sur cet appareil', 'Reçois une notif comme sur une vraie app : nouveaux sons, son validé, disques et distinctions, amis.', '<button class="pill" data-push="on">' + I.bell + ' Activer les notifications</button>'],
    install: ['Installe l\'app pour les recevoir', 'Sur iPhone, les notifications marchent seulement quand Spotiroh est sur l\'écran d\'accueil.', '<button class="pill" data-push="install">Comment installer</button>'],
    denied: ['Bloquées par le téléphone', 'Tu as refusé les notifications. Va dans les réglages du téléphone (ou du navigateur) → Spotiroh → Notifications pour les autoriser.', ''],
    unsupported: ['Pas disponibles ici', 'Ce navigateur ne gère pas les notifications push. Essaie avec Chrome, Edge, Firefox ou l\'app installée.', ''] }[st];
  box.innerHTML = `<i class="pb-ic ${st}">${I.bell}</i><div style="flex:1;min-width:200px"><b>${T[0]}</b><small>${T[1]}</small></div><div class="row">${T[2]}</div>`;
}
async function vSettings() {
  onMount(drawPushBox);
  const acc = ['#ff5b2e', '#ffb703', '#1db954', '#3a86ff', '#ff006e', '#8338ec', '#06d6a0', '#e9e4dc'];
  const av = ['#ff5b2e', '#e63946', '#f4a261', '#2a9d8f', '#3a86ff', '#8338ec', '#ff006e', '#6c757d'];
  const sw = (k, v) => `<button type="button" class="switch" role="switch" aria-checked="${!!prefs[k]}" data-tog="${k}" aria-label="${v}"></button>`;
  return `<section class="band" style="max-width:720px"><h1 style="font-size:clamp(30px,5vw,44px);margin-bottom:20px">Réglages</h1>
    <h2 style="font-size:20px;margin-bottom:12px">Thème</h2>
    <div class="seg" style="margin-bottom:24px">${[['dark', 'Sombre'], ['light', 'Clair'], ['auto', 'Auto']].map(([k, l]) => `<button data-theme-set="${k}" class="${prefs.theme === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <h2 style="font-size:20px;margin-bottom:12px">Couleur principale</h2>
    <div class="swatches" style="margin-bottom:10px">${acc.map(c => `<button class="sw ${prefs.accent === c ? 'on' : ''}" style="background:${c}" data-acc="${c}" aria-label="Couleur ${c}"></button>`).join('')}<label class="sw" style="background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red);position:relative;cursor:pointer" aria-label="Couleur perso"><input type="color" value="${esc(prefs.accent)}" data-acc-custom style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>
    <div style="margin:18px 0 26px">
      <div class="toggle"><span>Teinter avec la cover<small>L'écran prend la couleur du son en cours</small></span>${sw('tint', 'Teinter avec la cover')}</div>
      <div class="toggle"><span>Liste compacte<small>Plus de titres à l'écran</small></span>${sw('compact', 'Liste compacte')}</div>
      <div class="toggle"><span>Animations<small>Transitions et égaliseur animé</small></span>${sw('motion', 'Animations')}</div>

      <div class="toggle"><span>Panneau « En lecture » (ordinateur)<small>Pochette, artiste et sons à suivre sur la droite de l'écran</small></span>${sw('panel', 'Panneau En lecture')}</div>
      <div class="toggle"><span>Montrer à mes amis ce que j'écoute<small>Tes amis voient le son que tu écoutes en ce moment</small></span>${sw('shareListening', 'Montrer à mes amis ce que j\'écoute')}</div>
    </div>
    <h2 style="font-size:20px;margin-bottom:12px">Lecture et audio</h2>
    ${engine.advanced ? '' : '<p class="muted" style="font-size:13px;margin-bottom:8px">Sur iPhone et iPad, Safari impose la lecture directe : crossfade et normalisation y sont indisponibles, tout le reste fonctionne.</p>'}
    <div style="margin:0 0 26px">
      <div class="toggle"><span>Crossfade<small>La fin d'un son et le début du suivant se fondent (jamais à la radio ni pendant le Blind Test)</small></span><span class="xfctl"><input type="range" min="0" max="12" step="1" value="${xfSecs()}" data-xf aria-label="Durée du crossfade" ${engine.advanced ? '' : 'disabled'}><b id="xfV">${xfSecs() ? xfSecs() + ' s' : 'Coupé'}</b></span></div>
      <div class="gchips" style="margin:-4px 0 10px">${[[0, 'Coupé'], [3, 'Court'], [6, 'Doux'], [10, 'Long']].map(([v, l]) => `<button class="chip ${xfSecs() === v ? 'on' : ''}" data-xfset="${v}" ${engine.advanced ? '' : 'disabled'}>${l}${v ? ' · ' + v + ' s' : ''}</button>`).join('')}</div>
      <div class="toggle"><span>Enchaînement sans blanc (gapless)<small>Quand le crossfade est coupé, le son suivant démarre pile à la fin du précédent</small></span>${sw('gapless', 'Gapless')}</div>
      <div class="toggle"><span>Albums et mixes sans coupure<small>Un album lu dans l'ordre s'enchaîne sans fondu, comme sur le disque</small></span>${sw('albumGapless', 'Albums sans coupure')}</div>
      <div class="toggle"><span>Volume homogène<small>Chaque son est ramené au même volume perçu (sans écraser la dynamique)</small></span><span class="row" style="gap:10px;flex-wrap:nowrap"><select class="inline-sel" data-lufs aria-label="Niveau cible" ${prefs.normalize === false || !engine.advanced ? 'disabled' : ''}>${[[-16, 'Doux'], [-14, 'Normal'], [-11, 'Fort']].map(([v, l]) => `<option value="${v}" ${Number(prefs.lufs) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>${sw('normalize', 'Volume homogène')}</span></div>
      <div class="toggle"><span>Couper les silences<small>Saute les longs blancs en début et en fin de son</small></span>${sw('trim', 'Couper les silences')}</div>
      <div class="toggle"><span>Fondus anti-clic<small>Pause, saut et déplacement dans le son se font en douceur, sans « clic »</small></span>${sw('skipFade', 'Fondus anti-clic')}</div>
    </div>
    <h2 style="font-size:20px;margin-bottom:12px">Spotiroh IA</h2>
    <p class="muted" style="font-size:13px;margin-bottom:10px">Ton profil de goûts est calculé et gardé sur cet appareil. Il sert aux propositions, aux mixes générés et au Flux Continu.</p>
    ${aiControlsHtml()}
    <div class="row" style="margin:12px 0 26px"><a class="pill ghost" href="#/ia">${I.spark} Ouvrir Spotiroh IA</a><button class="chip" data-aireset>Repartir de zéro</button><button class="chip" data-histclear>Effacer l'historique</button></div>
    ${S.profile ? `<h2 style="font-size:20px;margin-bottom:12px">Notifications</h2><div class="pushbox" id="pushBox"><span class="spin"></span></div>` : ''}
    ${S.profile ? `<h2 style="font-size:20px;margin-bottom:12px">Mon compte</h2><div class="row"><a class="pill" href="#/profile">${I.edit} Modifier mon profil</a><button class="pill ghost" type="button" data-logout>Se déconnecter</button></div>` : (sb ? '<div class="empty">Connecte-toi pour retrouver tes réglages sur tous tes appareils. <button class="link" data-auth="login">Se connecter</button></div>' : '')}
    <p class="muted" style="font-size:13px;margin-top:30px">Raccourcis : Espace lecture/pause · ← → ±5 s · ↑ ↓ volume · N/P suivant/précédent · M muet · L j'aime · F mode Focus · ? tous les raccourcis <button class="link" data-keys>Voir la liste</button></p>
  </section>`;
}
const AV_COLORS = ['#ff5b2e', '#e63946', '#f4a261', '#2a9d8f', '#3a86ff', '#8338ec', '#ff006e', '#6c757d'];
const BANNERS = ['#3a1f17', '#1f2a44', '#14342b', '#3d1a4a', '#4a3a12', '#2b2b2b', '#5c1a1a', '#0f3b4a'];
const THEMES = ['#ff5b2e', '#ff2e93', '#7b2ff7', '#3a86ff', '#06d6a0', '#f5b400', '#e63946', '#e9e4dc'];
async function vProfile() {
  if (!sb) return '<section class="band"><div class="empty">Les profils arrivent quand Supabase est branché.</div></section>';
  if (!S.user || !S.profile) return `<section class="band"><div class="empty"><p>Connecte-toi pour personnaliser ton profil.</p><button class="pill" data-auth="login">Se connecter</button></div></section>`;
  const p = S.profile;
  const own = S.tracks.filter(t => artistsOf(t).some(a => a.id === p.id) || t.submitted_by === p.id);
  const earned = earnedOf(p, own);
  const picked = (p.showcase || []).filter(k => k !== '-' && earned.some(e => e.key === k));
  onMount(() => {
    const f = $('profF'), prev = $('pfPrev');
    f.dataset.sel = JSON.stringify(picked);
    const draw = () => {
      const d = { ...p, username: $('pfU').value.trim() || p.username, bio: $('pfB').value, avatar_color: f.dataset.av || p.avatar_color, banner_color: f.dataset.bn || p.banner_color, theme_color: f.dataset.th || p.theme_color, avatar_url: f.dataset.rm ? null : (f.dataset.preview || p.avatar_url), banner_url: f.dataset.brm ? null : (f.dataset.bpreview || p.banner_url) };
      const pc = d.theme_color || d.banner_color || '#ff5b2e';
      const show = JSON.parse(f.dataset.sel || '[]').map(k => earned.find(e => e.key === k)).filter(Boolean);
      prev.innerHTML = `<div class="prof mini" style="--pc:${esc(pc)}"><div class="prof-ban" style="${d.banner_url ? `background-image:url('${esc(d.banner_url)}')` : `background:linear-gradient(135deg,${esc(d.banner_color || '#3a1f17')},${esc(pc)})`}"></div>
        <div class="prof-head">${avatar(d, 96)}<div class="txt"><div class="rtags">${roleBadge(d)}</div><h1>${esc(d.username)}${cert(d, 24)}</h1><p>${esc(d.bio || 'Ta bio apparaîtra ici')}</p></div></div>
        ${show.length ? `<div class="showcase">${show.map(e => distChip(e, true)).join('')}</div>` : ''}</div>`;
      $('pfCount').textContent = (160 - $('pfB').value.length) + ' caractères restants';
      const sel = JSON.parse(f.dataset.sel);
      f.querySelectorAll('[data-show]').forEach(b => { const i = sel.indexOf(b.dataset.show), on = i >= 0; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.dataset.n = on ? i + 1 : ''; });
      $('pfShowN').textContent = sel.length ? sel.length + ' / 3 choisie' + (sel.length > 1 ? 's' : '') : 'Aucune : ta vitrine sera vide';
    };
    f.addEventListener('input', draw); f.addEventListener('change', draw);
    $('pfPhoto').addEventListener('change', e => { const fl = e.target.files[0]; if (!fl) return; delete f.dataset.rm; f.dataset.preview = URL.createObjectURL(fl); draw(); });
    $('pfBan').addEventListener('change', e => { const fl = e.target.files[0]; if (!fl) return; delete f.dataset.brm; f.dataset.bpreview = URL.createObjectURL(fl); draw(); });
    $('pfRm')?.addEventListener('click', () => { f.dataset.rm = '1'; $('pfPhoto').value = ''; delete f.dataset.preview; draw(); });
    $('pfBRm')?.addEventListener('click', () => { f.dataset.brm = '1'; $('pfBan').value = ''; delete f.dataset.bpreview; draw(); });
    f.addEventListener('click', e => {
      const a = e.target.closest('[data-pav]'), b = e.target.closest('[data-pbn]'), t = e.target.closest('[data-pth]'), s = e.target.closest('.dpick[data-show]');
      if (a) { f.dataset.av = a.dataset.pav; f.querySelectorAll('[data-pav]').forEach(x => x.classList.toggle('on', x === a)); draw(); }
      if (b) { f.dataset.bn = b.dataset.pbn; f.querySelectorAll('[data-pbn]').forEach(x => x.classList.toggle('on', x === b)); draw(); }
      if (t) { f.dataset.th = t.dataset.pth; f.querySelectorAll('[data-pth]').forEach(x => x.classList.toggle('on', x === t)); draw(); }
      if (e.target.closest('[data-showclear]')) { f.dataset.sel = '[]'; draw(); return; }
      if (s) { e.preventDefault(); let l = JSON.parse(f.dataset.sel); const k = s.dataset.show; if (l.includes(k)) l = l.filter(x => x !== k); else if (l.length >= 3) { toast('3 distinctions maximum en vitrine'); return; } else l.push(k); f.dataset.sel = JSON.stringify(l); draw(); }
    });
    draw();
  });
  const fileBtn = (id, label) => `<label class="pill ghost" style="cursor:pointer">${I.up} ${label}<input type="file" accept="image/*" id="${id}" style="position:absolute;width:1px;height:1px;opacity:0"></label>`;
  return `<section class="band" style="max-width:820px"><h1 style="font-size:clamp(30px,5vw,44px);margin-bottom:16px">Mon profil</h1>
    <div id="pfPrev" style="margin-bottom:22px"></div>
    <form class="form" id="profF" style="max-width:none">
      <div class="ablock"><div class="ab-head"><h2>Identité</h2></div><div class="form" style="max-width:none">
        <div class="field"><span style="font-size:14px;font-weight:600">Photo de profil</span><div class="row">${fileBtn('pfPhoto', 'Choisir une photo')}${p.avatar_url ? '<button type="button" class="chip" id="pfRm">Retirer la photo</button>' : ''}</div></div>
        <div class="field"><label for="pfU">Pseudo</label><input class="input" id="pfU" minlength="2" maxlength="24" value="${esc(p.username)}" required></div>
        <div class="field"><label for="pfB">Bio</label><textarea class="input" id="pfB" maxlength="160" placeholder="Raymond Devos 2019, team Roh…">${esc(p.bio || '')}</textarea><small id="pfCount"></small></div>
      </div></div>
      <div class="ablock"><div class="ab-head"><h2>Apparence</h2><p>La bannière en haut de ton profil et ta couleur.</p></div><div class="form" style="max-width:none">
        <div class="field"><span style="font-size:14px;font-weight:600">Bannière en image</span><div class="row">${fileBtn('pfBan', 'Choisir une bannière')}${p.banner_url ? '<button type="button" class="chip" id="pfBRm">Retirer la bannière</button>' : ''}</div><small>Format large conseillé (1500 × 500). Sans image, on utilise la couleur de bannière.</small></div>
        <div class="field"><span style="font-size:14px;font-weight:600">Couleur de bannière</span><div class="swatches">${BANNERS.map(c => `<button type="button" class="sw ${p.banner_color === c ? 'on' : ''}" style="background:${c}" data-pbn="${c}" aria-label="Bannière ${c}"></button>`).join('')}</div></div>
        <div class="field"><span style="font-size:14px;font-weight:600">Couleur de mon profil</span><div class="swatches">${THEMES.map(c => `<button type="button" class="sw ${p.theme_color === c ? 'on' : ''}" style="background:${c}" data-pth="${c}" aria-label="Thème ${c}"></button>`).join('')}</div></div>
        <div class="field"><span style="font-size:14px;font-weight:600">Couleur d'avatar (sans photo)</span><div class="swatches">${AV_COLORS.map(c => `<button type="button" class="sw ${p.avatar_color === c ? 'on' : ''}" style="background:${c}" data-pav="${c}" aria-label="Avatar ${c}"></button>`).join('')}</div></div>
      </div></div>
      <div class="ablock"><div class="ab-head"><h2>Vitrine</h2><p>Touche une distinction pour l'ajouter ou la retirer (3 maximum). <b id="pfShowN"></b>${earned.length ? ' <button type="button" class="link" data-showclear>Tout retirer</button>' : ''}</p></div>
        ${earned.length ? `<div class="medals pick">${earned.map(e => `<button type="button" class="dpick" data-show="${esc(e.key)}" aria-pressed="false">${medal(e, 'sm')}</button>`).join('')}</div>` : '<div class="empty" style="padding:18px">Pas encore de distinction. Publie des sons : les disques se débloquent avec les écoutes et les likes.</div>'}
        <div class="form" style="max-width:none;margin-top:16px">
          ${own.length ? `<div class="field"><label for="pfPin">Son épinglé en haut de mon profil</label><select class="input" id="pfPin"><option value="">Aucun</option>${own.map(t => `<option value="${esc(t.id)}" ${p.pinned_track === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></div>` : ''}
          <div class="field"><label for="pfF">Mon son préféré</label><select class="input" id="pfF"><option value="">Aucun</option>${S.tracks.map(t => `<option value="${esc(t.id)}" ${p.fav_track === t.id ? 'selected' : ''}>${esc(t.title)}</option>`).join('')}</select></div>
        </div></div>
      <div class="row savebar"><button class="pill" id="pfGo">Enregistrer</button><a class="pill ghost" href="#/u/${esc(p.id)}">Voir mon profil</a></div>
    </form></section>`;
}
async function vUser(id) {
  if (!sb) return '<section class="band"><div class="empty">Les profils arrivent quand Supabase est branché.</div></section>';
  const { data: p } = await sb.from('profiles').select('id,username,role,is_creator,avatar_color,avatar_url,bio,banner_color,banner_url,theme_color,pinned_track,showcase,fav_track,created_at,now_playing,now_playing_at,verified').eq('id', id).maybeSingle();
  if (!p) return '<section class="band"><div class="empty">Ce profil n\'existe pas.</div></section>';
  const [pl, lk, sub, fw] = await Promise.all([
    sb.from('playlists').select('id,name,is_public,share_friends').eq('owner', id).order('created_at'),
    sb.from('likes').select('track_id').eq('user_id', id),
    sb.from('tracks').select('id').eq('submitted_by', id).eq('status', 'approved'),
    sb.from('follows').select('follower', { count: 'exact', head: true }).eq('artist', id),
  ]);
  const fav = p.fav_track && S.byId.get(p.fav_track);
  const likedT = (lk.data || []).map(r => S.byId.get(r.track_id)).filter(Boolean).slice(0, 10);
  const ownIds = new Set([...(sub.data || []).map(r => r.id), ...S.tracks.filter(t => artistsOf(t).some(a => a.id === id)).map(t => t.id)]);
  const own = S.tracks.filter(t => ownIds.has(t.id)).sort((a, b) => (b.plays || 0) - (a.plays || 0));
  const ownAlbums = S.albums.filter(a => albumTracks(a.id).some(t => ownIds.has(t.id)));
  const me = S.user && S.user.id === id;
  const earned = earnedOf(p, own);
  const byKey = new Map(earned.map(e => [e.key, e]));
  // « - » = le membre a choisi de ne rien mettre en vitrine ; liste vide = jamais réglée (choix automatique)
  const sc = p.showcase || [], chose = sc.length > 0;
  let show = sc.map(k => byKey.get(k)).filter(Boolean).slice(0, 3);
  if (!chose) show = earned.filter(e => e.kind !== 'cert').sort((a, b) => (b.kind === 'role') - (a.kind === 'role')).slice(0, 3);
  const pin = p.pinned_track && S.byId.get(p.pinned_track);
  const total = own.reduce((a, t) => a + (t.plays || 0), 0);
  const pc = p.theme_color || p.banner_color || '#ff5b2e';
  // l'aura autour de la photo prend la couleur de la distinction la plus rare mise en vitrine
  const top = show.slice().sort((a, b) => RANK[rarity(b).k] - RANK[rarity(a).k])[0];
  const aura = top ? rarity(top) : null, auraColor = top ? top.color : 'transparent';
  if (pin) ctx('pin', [pin.id]);
  return `<section class="prof" style="--pc:${esc(pc)}">
    <div class="prof-ban" style="${p.banner_url ? `background-image:url('${esc(p.banner_url)}')` : `background:linear-gradient(135deg,${esc(p.banner_color || '#3a1f17')},${esc(pc)})`}">${me ? `<label class="banedit">${I.edit}<span>${p.banner_url ? 'Changer la bannière' : 'Ajouter une bannière'}</span><input type="file" accept="image/*" data-quickban hidden></label>` : ''}</div>
    <div class="prof-head"><span class="aura ${aura ? 'r-' + aura.k : ''}" style="--dc:${esc(auraColor)}">${avatar(p, 168)}</span>
      <div class="txt"><div class="rtags">${roleBadge(p)}${own.length ? '<span class="rbadge artist">' + I.mic + 'Artiste</span>' : ''}</div>
        <h1>${esc(p.username)}${cert(p, 32)}</h1>
        <p>${p.bio ? esc(p.bio) + '<br>' : ''}${own.length ? `<b>${num(total)}</b> écoutes · <b>${num(fw.count || 0)}</b> abonné${(fw.count || 0) > 1 ? 's' : ''} · ${own.length} création${own.length > 1 ? 's' : ''} · ` : ''}${(lk.data || []).length} likes · membre depuis ${new Date(p.created_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>
        <div class="row">${me ? `<a class="pill" href="#/profile">${I.edit} Modifier mon profil</a>${own.length ? `<a class="pill ghost" href="#/stats">${I.chart} Mes stats</a>` : ''}` : (own.length ? followBtn(id) : '') + friendBtn(id)}${own.length ? `<button class="pill ghost" data-playall="own">${I.play} Tout écouter</button>` : ''}</div>
        ${!me && listeningNow(p) && S.byId.get(p.now_playing) ? `<button class="fnow" style="margin-top:12px" data-play="${esc(p.now_playing)}" data-ctx="all">${EQ}<span>Écoute en ce moment <b>${esc(S.byId.get(p.now_playing).title)}</b></span></button>` : ''}
      </div></div>
    ${show.length ? `<div class="showcase">${show.map(e => distChip(e, true)).join('')}</div>` : ''}
  </section>
  ${pin ? `<section class="band"><div class="pinned" style="--pc:${esc(pc)}">${art(pin)}<div class="pin-txt"><small>${I.star} Son épinglé</small><h3>${esc(pin.title)}${awardMini(pin)}</h3><p>${esc(artistText(pin))} · ${num(pin.plays)} écoutes</p></div><button class="bigplay" data-play="${esc(pin.id)}" data-ctx="pin" aria-label="Lire ${esc(pin.title)}">${I.play}</button></div></section>` : ''}
  ${own.length ? `<section class="band"><div class="hd"><h2>Ses créations</h2></div>${rows(own, 'own')}</section>` : ''}
  ${(() => {
    // disques gagnés, du plus prestigieux au moins prestigieux
    const recs = own.flatMap(t => trackAwards(t).map(a => ({ t, a }))).sort((x, y) => RANK[rarity({ kind: 'award', key: 'award:' + y.t.id + ':' + y.a.id }).k] - RANK[rarity({ kind: 'award', key: 'award:' + x.t.id + ':' + x.a.id }).k] || (y.a.position || 0) - (x.a.position || 0) || (y.t.plays || 0) - (x.t.plays || 0));
    if (!recs.length && !ownAlbums.length) return '';
    const count = new Map(); recs.forEach(r => count.set(r.a.name, (count.get(r.a.name) || 0) + 1));
    return `<section class="band disco"><div class="hd"><h2>Discographie</h2></div>
      ${recs.length ? `<div class="disco-sum">${[...count].map(([n, c]) => { const a = recs.find(r => r.a.name === n).a; return `<span style="--dc:${esc(a.color)}">${discSvg(a.color, 22)}<b>${c}</b> ${esc(c > 1 ? n.replace(/^Disque/, 'Disques') : n)}</span>`; }).join('')}</div>
        <div class="plaques">${recs.map(r => plaque(r.t, r.a)).join('')}</div>` : ''}
      ${ownAlbums.length ? `<div class="hd" style="margin-top:${recs.length ? 26 : 0}px"><h3 class="disco-h3">Albums et EP</h3></div>${albumCards(ownAlbums)}` : ''}</section>`;
  })()}
  ${(() => { const d = earned.filter(e => e.kind !== 'award'); return d.length ? `<section class="band"><div class="hd"><h2>Distinctions</h2><span class="muted" style="font-size:14px">${d.length}</span></div><div class="medals">${d.slice().sort((a, b) => RANK[rarity(b).k] - RANK[rarity(a).k]).map(e => medal(e, 'sm')).join('')}</div></section>` : ''; })()}
  ${fav ? `<section class="band"><div class="hd"><h2>Son préféré</h2></div><div style="max-width:560px">${rows([fav], 'fav')}</div></section>` : ''}
  ${(pl.data || []).length ? `<section class="band"><div class="hd"><h2>Playlists${S.fr.rel.get(id)?.st === 'friend' ? ' (dont celles partagées avec ses amis)' : ''}</h2></div><div class="grid">${pl.data.map(x => `<a class="card" href="#/playlist/${esc(x.id)}"><div class="art ph" style="width:100%;aspect-ratio:1;border-radius:10px;margin-bottom:10px">${esc(x.name.charAt(0).toUpperCase())}</div><b>${esc(x.name)}</b><span>${x.is_public ? 'Publique' : 'Entre amis'}</span></a>`).join('')}</div></section>` : ''}
  ${likedT.length ? `<section class="band"><div class="hd"><h2>Ses derniers likes</h2></div>${cards(likedT, 'ulikes')}</section>` : ''}`;
}
function friendCard(p) {
  const np = listeningNow(p) && S.byId.get(p.now_playing), fav = p.fav_track && S.byId.get(p.fav_track);
  return `<div class="fcard">
    <a href="#/u/${esc(p.id)}" class="fhead">${avatar(p, 56)}<div style="min-width:0"><b style="display:flex;align-items:center;gap:4px">${esc(p.username)}${cert(p, 16)}</b><span>${p.bio ? esc(p.bio) : 'Membre des Roh'}</span></div></a>
    ${np ? `<button class="fnow" data-play="${esc(np.id)}" data-ctx="all">${EQ}<span>Écoute <b>${esc(np.title)}</b></span></button>` : fav ? `<button class="fnow fav" data-play="${esc(fav.id)}" data-ctx="all">${I.heartF}<span>Son préféré : <b>${esc(fav.title)}</b></span></button>` : ''}
  </div>`;
}
async function vFriends() {
  if (!sb) return '<section class="band"><div class="empty">Les amis arrivent quand Supabase est branché.</div></section>';
  if (!S.user) return `<section class="band"><div class="empty"><h2 style="color:var(--ink);margin-bottom:8px">Tes amis sur Spotiroh</h2><p>Connecte-toi pour ajouter tes potes, voir leurs playlists, leur son préféré et ce qu'ils écoutent en direct.</p><div class="row" style="justify-content:center"><button class="pill" data-auth="signup">Créer un compte</button><button class="pill ghost" data-auth="login">Se connecter</button></div></div></section>`;
  await loadFriends();
  onMount(() => {
    const q = $('fq'); let tok = 0;
    q.addEventListener('input', debounce(async () => {
      const v = q.value.trim(); const my = ++tok;
      if (v.length < 2) { $('fqRes').innerHTML = ''; return; }
      const { data } = await sb.from('profiles').select(PCOLS).ilike('username', '%' + v.replace(/[%_\\]/g, m => '\\' + m) + '%').neq('id', S.user.id).limit(12);
      if (my !== tok) return;
      $('fqRes').innerHTML = (data || []).length ? `<div class="flist">${data.map(p => `<div class="frow">${avatar(p, 44)}<a href="#/u/${esc(p.id)}" style="flex:1;min-width:0"><b>${esc(p.username)}</b></a><div class="row" style="gap:6px">${friendBtn(p.id)}</div></div>`).join('')}</div>` : '<p class="muted">Personne avec ce pseudo.</p>';
    }, 300));
  });
  const live = S.fr.friends.filter(listeningNow);
  return `<section class="hero" style="padding-bottom:12px"><div class="txt"><small>Communauté</small><h1>Mes amis</h1><p>${S.fr.friends.length} ami${S.fr.friends.length > 1 ? 's' : ''}${live.length ? ` · ${live.length} en train d'écouter` : ''}</p></div></section>
  <section class="band" style="padding-top:0">
    <div class="field" style="max-width:520px;margin-bottom:10px"><label for="fq" style="font-weight:600">Ajouter un ami</label><input class="input" id="fq" type="search" placeholder="Cherche un pseudo…" autocomplete="off" style="border-radius:999px"></div>
    <div id="fqRes"></div>
  </section>
  ${S.fr.incoming.length ? `<section class="band"><div class="hd"><h2>Demandes reçues <span class="badge" style="margin-left:6px">${S.fr.incoming.length}</span></h2></div><div class="flist">${S.fr.incoming.map(p => `<div class="frow">${avatar(p, 44)}<a href="#/u/${esc(p.id)}" style="flex:1;min-width:0"><b>${esc(p.username)}</b><br><span class="muted" style="font-size:13px">veut être ton ami</span></a><div class="row" style="gap:6px">${friendBtn(p.id)}</div></div>`).join('')}</div></section>` : ''}
  <section class="band"><div class="hd"><h2>Mes amis</h2></div>${S.fr.friends.length ? `<div class="fgrid">${S.fr.friends.map(friendCard).join('')}</div>` : '<div class="empty">Pas encore d\'amis. Cherche le pseudo de tes potes juste au-dessus.</div>'}</section>
  ${S.fr.outgoing.size ? `<section class="band"><p class="muted">${S.fr.outgoing.size} demande${S.fr.outgoing.size > 1 ? 's' : ''} envoyée${S.fr.outgoing.size > 1 ? 's' : ''} en attente.</p></section>` : ''}`;
}
/* ---------- stats créateur ---------- */
let statsDays = 30;
function barChart(daily) {
  const W = 720, H = 180, n = daily.length, max = Math.max(1, ...daily.map(d => d.n)), bw = W / n;
  const step = n > 40 ? 14 : n > 14 ? 5 : 1;
  return `<svg class="chart" viewBox="0 0 ${W} ${H + 26}" role="img" aria-label="Écoutes par jour">
    ${[0.5, 1].map(k => `<line x1="0" x2="${W}" y1="${H - H * k}" y2="${H - H * k}" class="gl"/><text x="2" y="${H - H * k - 4}" class="gt">${Math.round(max * k)}</text>`).join('')}
    ${daily.map((d, i) => { const h = d.n ? Math.max(3, d.n / max * (H - 8)) : 0; return `<rect x="${i * bw + bw * .15}" y="${H - h}" width="${bw * .7}" height="${h}" rx="${Math.min(4, bw * .3)}" class="cbar"><title>${new Date(d.d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} : ${d.n} écoute${d.n > 1 ? 's' : ''}</title></rect>`; }).join('')}
    ${daily.map((d, i) => i % step === 0 ? `<text x="${i * bw + bw / 2}" y="${H + 18}" class="gx">${new Date(d.d).toLocaleDateString('fr-FR', { day: 'numeric', month: n > 14 ? 'short' : undefined, weekday: n <= 14 ? 'short' : undefined })}</text>` : '').join('')}
  </svg>`;
}
async function vStats(pid) {
  if (!sb || !S.user) return `<section class="band"><div class="empty">Connecte-toi pour voir tes stats.</div><div class="row" style="justify-content:center;margin-top:12px"><button class="pill" data-auth="login">Se connecter</button></div></section>`;
  pid = pid && S.isAdmin ? pid : S.user.id;
  const own = S.tracks.filter(t => artistsOf(t).some(a => a.id === pid) || t.submitted_by === pid);
  let who = pid === S.user.id ? S.profile : null;
  if (!who) { const { data } = await sb.from('profiles').select('id,username,avatar_url,avatar_color,verified,is_creator,role').eq('id', pid).maybeSingle(); who = data; }
  if (!own.length) return `<section class="band"><h1 class="vh">Stats</h1><div class="empty">Pas encore de création publiée${pid === S.user.id ? ' : propose ton premier son et suis ses écoutes ici.' : '.'}</div>${pid === S.user.id ? `<div class="row" style="justify-content:center;margin-top:14px"><a class="pill" href="#/submit">${I.up} Proposer un son</a></div>` : ''}</section>`;
  const [{ data: st, error }, { count: fwc }] = await Promise.all([sb.rpc('artist_stats', { pid, days: statsDays }), sb.from('follows').select('follower', { count: 'exact', head: true }).eq('artist', pid)]);
  if (error) return `<section class="band"><div class="empty">Stats indisponibles : ${esc(error.message)}</div></section>`;
  const per = st.per_track || {}, total = own.reduce((a, t) => a + (t.plays || 0), 0), likes = own.reduce((a, t) => a + (S.likeN.get(t.id) || 0), 0);
  const discs = own.reduce((a, t) => a + trackAwards(t).length, 0);
  const daily = st.daily || [];
  const half = Math.floor(daily.length / 2), a1 = daily.slice(0, half).reduce((x, d) => x + d.n, 0), a2 = daily.slice(half).reduce((x, d) => x + d.n, 0);
  const trend = a1 ? Math.round((a2 - a1) / a1 * 100) : (a2 ? 100 : 0);
  const sorted = own.slice().sort((a, b) => (per[b.id] || 0) - (per[a.id] || 0) || (b.plays || 0) - (a.plays || 0));
  ctx('stats', sorted.map(t => t.id));
  return `<section class="hero" style="padding-bottom:12px">${avatar(who, 96)}<div class="txt"><small>Stats créateur</small><h1>${esc(who?.username || '')}${cert(who, 30)}</h1><p>Tes écoutes, tes likes et ta course aux disques.</p>
      <div class="seg">${[7, 30, 90].map(d => `<button data-statsdays="${d}" class="${statsDays === d ? 'on' : ''}">${d} jours</button>`).join('')}</div></div></section>
    <section class="band"><div class="boxes">
      <div class="stat"><b>${num(st.plays)}</b><span>écoutes sur ${statsDays} jours ${trend ? `<em class="trend ${trend > 0 ? 'up' : 'down'}">${trend > 0 ? '▲' : '▼'} ${Math.abs(trend)} %</em>` : ''}</span></div>
      <div class="stat"><b>${num(st.listeners)}</b><span>auditeurs connectés différents</span></div>
      <div class="stat"><b>${num(total)}</b><span>écoutes depuis le début</span></div>
      <div class="stat"><b>${num(likes)}</b><span>likes au total</span></div>
      <div class="stat"><b>${discs}</b><span>disque${discs > 1 ? 's' : ''} gagné${discs > 1 ? 's' : ''}</span></div>
      <div class="stat"><b>${num(fwc || 0)}</b><span>abonné${fwc > 1 ? 's' : ''}</span></div></div>
      <div class="ablock"><div class="ab-head"><h2>Écoutes par jour</h2></div>${barChart(daily)}</div></section>
    <section class="band"><div class="hd"><h2>Par son</h2></div><div class="stable">
      <div class="sth"><span>Son</span><span>${statsDays} j</span><span>Total</span><span>Likes</span><span>Prochain disque</span></div>
      ${sorted.map(t => { const nx = nextTier(t); return `<div class="str">${art(t)}<button class="t" data-play="${esc(t.id)}" data-ctx="stats"><b>${esc(t.title)}${awardMini(t)}</b><small>${trackAwards(t).map(a => esc(a.name)).join(' · ') || relLabel(t)}</small></button><span>${num(per[t.id] || 0)}</span><span>${num(t.plays)}</span><span>${num(S.likeN.get(t.id) || 0)}</span><span class="stn">${nx ? `${discSvg(nx.tier.color, 18)}<span class="meter"><i style="width:${nx.pct}%"></i></span><small>${nx.pct}%</small>` : '<small class="muted">Tout débloqué 🏆</small>'}</span></div>`; }).join('')}
    </div></section>`;
}
/* ---------- Spotiroh Rewind ---------- */
async function vRewind() {
  if (!sb) return '';
  const RW = S.rewindCfg || {}, yr = Number(RW.year) || new Date().getFullYear();
  if (!RW.enabled && !S.isAdmin) return '<section class="band"><div class="empty">Le Rewind n\'est pas encore disponible. Reviens quand il sera annoncé !</div></section>';
  if (!S.user) return `<section class="band"><div class="empty">Connecte-toi pour découvrir ton Rewind ${yr}.</div><div class="row" style="justify-content:center;margin-top:12px"><button class="pill" data-auth="login">Se connecter</button></div></section>`;
  const { data: r, error } = await sb.rpc('my_rewind', { yr });
  if (error || !r) return '<section class="band"><div class="empty">Rewind indisponible pour le moment.</div></section>';
  const tops = (r.tracks || []).map(x => ({ t: S.byId.get(x.id), n: x.n })).filter(x => x.t);
  const arts = (r.artists || []).map(x => ({ p: [...S.artists.values()].flat().find(p => p.id === x.id), n: x.n })).filter(x => x.p);
  const first = r.first && S.byId.get(r.first);
  const month = r.month ? new Date(r.month + '-15').toLocaleDateString('fr-FR', { month: 'long' }) : null;
  ctx('rw', tops.map(x => x.t.id)); window.__rw = { r, tops, yr };
  const slides = !r.plays ? [`<div class="rws s1"><small>Rewind ${yr}</small><h2>Pas encore d'écoutes cette année</h2><p>Lance des sons, ton Rewind se remplira tout seul.</p></div>`] : [
    `<div class="rws s1"><small>Spotiroh Rewind ${yr}</small><h2>${esc(S.profile.username)}, voici ton année en son.</h2><p>Fais défiler →</p></div>`,
    `<div class="rws s2"><small>Tu as écouté</small><h2 class="huge">${num(r.minutes)}</h2><p>minutes de Spotiroh, en ${num(r.plays)} écoutes sur ${r.days} jour${r.days > 1 ? 's' : ''}.${r.distinct ? ` ${r.distinct} sons différents.` : ''}</p></div>`,
    tops[0] ? `<div class="rws s3" style="--bg:url('${esc(tops[0].t.cover_url || '')}')"><small>Ton son de l'année</small>${art(tops[0].t)}<h2>${esc(tops[0].t.title)}</h2><p>${esc(artistText(tops[0].t))} · ${tops[0].n} écoutes</p></div>` : '',
    tops.length > 1 ? `<div class="rws s4"><small>Ton top ${tops.length}</small><ol>${tops.map((x, i) => `<li><span>${i + 1}</span>${art(x.t)}<div><b>${esc(x.t.title)}</b><small>${x.n} écoutes</small></div></li>`).join('')}</ol></div>` : '',
    arts[0] ? `<div class="rws s5"><small>Ton artiste n°1</small>${avatar(arts[0].p, 140)}<h2>${esc(arts[0].p.username)}${cert(arts[0].p, 30)}</h2><p>${arts[0].n} écoutes${arts.length > 1 ? ` · puis ${arts.slice(1).map(a => esc(a.p.username)).join(' et ')}` : ''}</p></div>` : '',
    `<div class="rws s6"><small>Et aussi</small>${month ? `<h2>Ton mois le plus musical : ${esc(month)}</h2>` : ''}${first ? `<p>Ton tout premier son de l'année : <b>${esc(first.title)}</b></p>` : ''}<div class="row" style="justify-content:center;margin-top:18px">${tops.length ? `<button class="pill" data-playall="rw">${I.play} Écouter mon top</button>` : ''}<button class="pill ghost" data-sharerw>${I.share} Partager</button></div></div>`,
  ].filter(Boolean);
  onMount(() => {
    const tr = $('rwTrack'), dots = $('rwDots'); let i = 0;
    const go = k => { i = Math.max(0, Math.min(slides.length - 1, k)); tr.style.transform = `translateX(${-i * 100}%)`; dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('on', j === i)); };
    $('rwPrev').onclick = () => go(i - 1); $('rwNext').onclick = () => go(i + 1);
    let x0 = null; tr.addEventListener('pointerdown', e => x0 = e.clientX); tr.addEventListener('pointerup', e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); });
    const key = e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); };
    document.addEventListener('keydown', key, true); cleanup.push(() => document.removeEventListener('keydown', key, true));
    go(0);
  });
  return `<section class="band">${!RW.enabled ? '<p class="status pending" style="display:inline-block;margin-bottom:10px">Aperçu admin : le Rewind est caché pour les membres</p>' : ''}
    <div class="rewind"><div class="rw-track" id="rwTrack">${slides.join('')}</div>
    <button class="rw-nav l" id="rwPrev" aria-label="Précédent">${I.prev}</button><button class="rw-nav r" id="rwNext" aria-label="Suivant">${I.next}</button>
    <div class="rw-dots" id="rwDots">${slides.map(() => '<i></i>').join('')}</div></div></section>`;
}
async function vReset() {
  if (!sb) return '';
  onMount(() => $('rsF').onsubmit = async e => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: $('rsP').value }); toast(error ? 'Erreur : ' + error.message : 'Mot de passe changé'); if (!error) location.hash = '#/'; });
  return `<section class="band"><h1 style="font-size:36px;margin-bottom:14px">Nouveau mot de passe</h1><form class="form" id="rsF"><div class="field"><label for="rsP">Mot de passe</label><input class="input" id="rsP" type="password" minlength="6" autocomplete="new-password" required></div><button class="pill" style="justify-self:start">Changer</button></form></section>`;
}

/* ---------- actions ---------- */
const likeBusy = new Set();
async function toggleLike(id, btn) {
  const on = !S.likes.has(id);
  if (!sb) { // démo : les likes restent sur l'appareil
    on ? S.likes.add(id) : S.likes.delete(id); saveJSON('spotiroh.demoLikes', [...S.likes]); refreshHearts(id, true);
    if (on && S.flow) S.flow.onOutcome(id, 'love');
    toast(on ? 'Ajouté aux titres likés' : 'Retiré des titres likés'); return;
  }
  if (needLogin('Connecte-toi pour liker des sons.')) return;
  if (likeBusy.has(id)) return; // double-clic : une seule requête à la fois par son (sinon l'état se désynchronise)
  likeBusy.add(id);
  on ? S.likes.add(id) : S.likes.delete(id);
  refreshHearts(id, true);
  try {
    const r = on ? await sb.from('likes').insert({ user_id: S.user.id, track_id: id }) : await sb.from('likes').delete().eq('user_id', S.user.id).eq('track_id', id);
    if (r.error && !(on && r.error.code === '23505')) { on ? S.likes.delete(id) : S.likes.add(id); refreshHearts(id); toast('Action impossible'); }
    else { if (on && S.flow) S.flow.onOutcome(id, 'love'); toast(on ? 'Ajouté aux titres likés' : 'Retiré des titres likés'); }
  } finally { likeBusy.delete(id); }
}
function refreshHearts(id, pop) {
  const on = S.likes.has(id);
  document.querySelectorAll(`[data-like="${CSS.escape(id)}"]`).forEach(b => { b.classList.toggle('on', on); b.innerHTML = on ? I.heartF : I.heart; b.setAttribute('aria-pressed', on); if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
  if (id === S.curId) updatePlayer();
}
async function newPlaylist(addId) {
  if (needLogin('Connecte-toi pour créer des playlists.')) return;
  const name = await promptText('Nouvelle playlist', 'Nom de la playlist', '', 'Créer');
  if (!name) return;
  const { data, error } = await sb.from('playlists').insert({ owner: S.user.id, name }).select().single();
  if (error) { toast('Création impossible'); return; }
  S.playlists.push(data); chrome();
  if (addId) await addTo(data.id, addId); else location.hash = '#/playlist/' + data.id;
}
async function addTo(pid, tid) {
  const { count } = await sb.from('playlist_tracks').select('track_id', { count: 'exact', head: true }).eq('playlist_id', pid);
  const { error } = await sb.from('playlist_tracks').upsert({ playlist_id: pid, track_id: tid, position: count || 0 }, { onConflict: 'playlist_id,track_id', ignoreDuplicates: true });
  const pl = S.playlists.find(p => p.id === pid) || S.sharedPl.find(p => p.id === pid);
  toast(error ? 'Ajout impossible' : 'Ajouté à « ' + (pl ? pl.name : 'la playlist') + ' »');
}
function playlistPicker(anchor, tid) {
  if (needLogin('Connecte-toi pour utiliser les playlists.')) return;
  const shared = S.sharedPl.filter(p => p.collaborative);
  openMenu(anchor, [{ label: 'Nouvelle playlist', icon: I.plus, fn: () => newPlaylist(tid) }, ...(S.playlists.length || shared.length ? ['-'] : []), ...S.playlists.map(p => ({ label: p.name, icon: I.lib, fn: () => addTo(p.id, tid) })), ...shared.map(p => ({ label: p.name + ' (à plusieurs)', icon: I.users, fn: () => addTo(p.id, tid) }))]);
}
async function share(id) {
  const t = S.byId.get(id); const url = location.origin + location.pathname + '#/track/' + id;
  try { if (navigator.share) { await navigator.share({ title: t ? t.title + ' — Spotiroh' : 'Spotiroh', url }); return; } await navigator.clipboard.writeText(url); toast('Lien copié'); } catch (e) { if (e && e.name !== 'AbortError') toast(url); }
}
function trackMenu(anchor, id, key, plId) {
  const t = S.byId.get(id); if (!t) return;
  const items = [
    { label: 'Lire ensuite', icon: I.next2, fn: () => addNext(id, false) },
    { label: 'Ajouter à la file', icon: I.queue, fn: () => addNext(id, true) },
    { label: 'Lancer un Flux depuis ce son', icon: I.flow, fn: () => startFlow(id) },
    { label: 'Ajouter à une playlist', icon: I.plus, fn: a => playlistPicker(a, id) },
    { label: S.likes.has(id) ? 'Retirer des likes' : "J'aime", icon: I.heart, fn: () => toggleLike(id) },
    { label: 'Partager', icon: I.share, fn: a => shareMenu(a, id) },
    { label: 'Carte pour ma story', icon: I.gift, fn: () => storyFor(id) },
    offline.has(id) ? { label: 'Retirer du hors ligne', icon: I.x, fn: () => removeOffline([id]) } : { label: 'Télécharger (hors ligne)', icon: I.arrDown, fn: () => downloadTracks([id], t.title) },
    { label: 'Télécharger le MP3', icon: I.mp3, fn: () => downloadMp3(id) },
    { label: 'Voir le titre', icon: I.disc, fn: () => location.hash = '#/track/' + id },
    (taste.t[id]?.fb === -1) ? { label: 'Annuler « Pas pour moi »', icon: I.x, fn: () => aiFeedback(id, -1) } : { label: 'Pas pour moi', icon: I.x, fn: () => aiFeedback(id, -1) },
  ];
  if (plId) items.push('-', { label: 'Retirer de cette playlist', icon: I.x, fn: async () => { await sb.from('playlist_tracks').delete().eq('playlist_id', plId).eq('track_id', id); toast('Retiré'); route(); } });
  items.splice(4, 0, { label: 'Voir les paroles', icon: I.mic, fn: () => { if (S.curId !== id) playFrom(id, key || 'all'); setTimeout(() => openNP(true), 50); } });
  if (S.isAdmin) items.push('-', { label: 'Paroles (admin)', icon: I.mic, fn: () => location.hash = '#/lyrics/' + id }, { label: 'Modifier (admin)', icon: I.edit, fn: () => editTrack(id) }, { label: 'Supprimer (admin)', icon: I.trash, danger: true, fn: () => hardDelete(id) });
  openMenu(anchor, items);
}
function playlistMenu(anchor, pid) {
  const pl = S.playlists.find(p => p.id === pid); if (!pl) return;
  openMenu(anchor, [
    { label: 'Renommer', icon: I.edit, fn: async () => { const n = await promptText('Renommer', 'Nom', pl.name); if (!n) return; await sb.from('playlists').update({ name: n }).eq('id', pid); pl.name = n; chrome(); route(); } },
    { label: pl.share_friends === false ? 'Montrer à mes amis' : 'Cacher à mes amis', icon: I.users, fn: async () => { const v = pl.share_friends === false; await sb.from('playlists').update({ share_friends: v }).eq('id', pid); pl.share_friends = v; toast(v ? 'Tes amis peuvent la voir' : 'Cachée à tes amis'); route(); } },
    { label: pl.collaborative ? 'Seul moi peux ajouter des sons' : 'Les invités peuvent ajouter des sons', icon: I.users, fn: async () => { const v = !pl.collaborative; await sb.from('playlists').update({ collaborative: v }).eq('id', pid); pl.collaborative = v; toast(v ? 'Playlist à plusieurs : les invités ajoutent des sons' : 'Toi seul ajoutes des sons'); route(); } },
    { label: 'Inviter des amis', icon: I.userPlus, fn: () => invitePl(pid) },
    { label: pl.is_public ? 'Rendre privée' : 'Rendre publique', icon: I.share, fn: async () => { await sb.from('playlists').update({ is_public: !pl.is_public }).eq('id', pid); pl.is_public = !pl.is_public; S.publicPl = null; toast(pl.is_public ? 'Les Roh peuvent la voir' : 'Playlist privée'); route(); } },
    { label: 'Partager', icon: I.share, fn: async () => { const url = location.origin + location.pathname + '#/playlist/' + pid; try { await navigator.clipboard.writeText(url); toast(pl.is_public ? 'Lien copié' : 'Lien copié (rends-la publique pour la partager)'); } catch (e) { toast(url); } } },
    '-',
    { label: 'Supprimer la playlist', icon: I.trash, danger: true, fn: async () => { if (!await ask('Supprimer « ' + pl.name + ' » ?', 'Les sons restent sur Spotiroh, seule la playlist disparaît.', 'Supprimer', true)) return; await sb.from('playlists').delete().eq('id', pid); S.playlists = S.playlists.filter(p => p.id !== pid); S.publicPl = null; location.hash = '#/library'; } },
  ]);
}
async function invitePl(pid) {
  const pl = S.playlists.find(p => p.id === pid); if (!pl) return;
  await loadFriends();
  const { data: mem } = await sb.from('playlist_members').select('profile_id').eq('playlist_id', pid);
  const inn = new Set((mem || []).map(m => m.profile_id));
  if (!S.fr.friends.length) { toast('Ajoute d\'abord des amis pour les inviter'); location.hash = '#/friends'; return; }
  openModal(`<h2>Inviter dans « ${esc(pl.name)} »</h2><p>Tes amis invités verront la playlist dans leur espace${pl.collaborative ? ' et pourront y ajouter des sons' : '. Active « Les invités peuvent ajouter des sons » pour qu\'ils puissent en ajouter'}.</p>
    <div class="flist" style="max-height:50vh;overflow:auto">${S.fr.friends.map(f => `<label class="frow" style="cursor:pointer">${avatar(f, 40)}<b style="flex:1">${esc(f.username)}</b><input type="checkbox" class="cbx" value="${esc(f.id)}" ${inn.has(f.id) ? 'checked' : ''}></label>`).join('')}</div>
    <label class="toggle"><span>Les invités peuvent ajouter des sons</span><input type="checkbox" class="cbx" id="ivC" ${pl.collaborative ? 'checked' : ''}></label>
    <div class="row" style="margin-top:14px"><button class="pill" data-ok>Enregistrer</button><button class="pill ghost" data-no>Annuler</button></div>`, b => {
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelector('[data-ok]').onclick = async () => {
      const want = new Set([...b.querySelectorAll('.frow input:checked')].map(i => i.value));
      const add = [...want].filter(x => !inn.has(x)), rm = [...inn].filter(x => !want.has(x));
      const coll = b.querySelector('#ivC').checked;
      if (add.length) await sb.from('playlist_members').insert(add.map(x => ({ playlist_id: pid, profile_id: x })));
      for (const x of rm) await sb.from('playlist_members').delete().eq('playlist_id', pid).eq('profile_id', x);
      if (coll !== !!pl.collaborative) { await sb.from('playlists').update({ collaborative: coll }).eq('id', pid); pl.collaborative = coll; }
      closeModal(); toast(add.length ? add.length + ' ami' + (add.length > 1 ? 's' : '') + ' invité' + (add.length > 1 ? 's' : '') + ' 🎶' : 'Playlist mise à jour'); route();
    };
  });
}
async function editTrack(id) {
  const t = S.allById?.get(id) || S.byId.get(id) || (await sb.from('tracks').select('*').eq('id', id).maybeSingle()).data; if (!t) return;
  let picked = artistsOf(t).slice();
  if (!picked.length && t.submitted_by) { const { data } = await sb.from('profiles').select('id,username,avatar_url,avatar_color').eq('id', t.submitted_by).maybeSingle(); if (data) picked = [data]; }
  openModal(`<h2>Modifier le son</h2><form class="form" id="edF" style="margin-top:12px">
    <div class="field"><label for="edT">Titre</label><input class="input" id="edT" maxlength="80" value="${esc(t.title)}" required></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Artistes (profils Spotiroh)</span><div class="achips" id="edChips"></div><input class="input" id="edAS" placeholder="Ajouter un artiste : tape un pseudo…" autocomplete="off"><div id="edAR" class="ares"></div><small>Les artistes associés voient le son dans « Ses créations » sur leur profil.</small></div>
    <div class="field"><label for="edA">Nom affiché si aucun profil</label><input class="input" id="edA" maxlength="60" value="${esc(t.artist)}" required></div>
    ${'genre' in t ? `<div class="field"><label for="edG">Genre</label><input class="input" id="edG" list="genreList2" maxlength="30" value="${esc(t.genre || '')}" placeholder="Rap, Afro, Chill…"><datalist id="genreList2">${GENRES().map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>` : ''}
    <div class="field"><label for="edR">Type de sortie</label><select class="input" id="edR"><option value="" ${!t.release_type ? 'selected' : ''}>Automatique (${t.album_id ? 'titre d\'album' : 'single'})</option><option value="single" ${t.release_type === 'single' ? 'selected' : ''}>Single</option><option value="album" ${t.release_type === 'album' ? 'selected' : ''}>Titre d'album</option></select><small>« Titre d'album » s'affiche avec le nom de l'album choisi juste en dessous.</small></div>
    <div class="row" style="align-items:flex-end"><div class="field" style="flex:2 1 200px"><label for="edAl">Album</label><select class="input" id="edAl"><option value="">Aucun album</option>${S.albums.map(a => `<option value="${esc(a.id)}" ${t.album_id === a.id ? 'selected' : ''}>${esc(a.title)}</option>`).join('')}</select></div><div class="field" style="flex:1 1 90px"><label for="edN">N° piste</label><input class="input" id="edN" type="number" min="1" max="99" value="${t.track_no ?? ''}"></div></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Nouvelle cover (optionnel)</span><label class="drop">${I.disc}<span>Choisir une image</span><input type="file" accept="image/*" id="edC"></label></div>
    ${t.status === 'approved' && (!t.release_at || new Date(t.release_at) > Date.now()) ? releasePicker(t.release_at) : ''}
    <div class="row"><button class="pill">Enregistrer</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => {
    const drawChips = () => { b.querySelector('#edChips').innerHTML = picked.length ? picked.map((p, i) => `<span class="achip">${avatar(p, 24)}${esc(p.username)}<button type="button" data-rmart="${i}" aria-label="Retirer ${esc(p.username)}">${I.x}</button></span>`).join('') : '<span class="muted" style="font-size:14px">Aucun profil associé</span>'; };
    drawChips();
    b.querySelector('#edChips').addEventListener('click', e => { const r = e.target.closest('[data-rmart]'); if (r) { picked.splice(+r.dataset.rmart, 1); drawChips(); } });
    let tk = 0;
    b.querySelector('#edAS').addEventListener('input', debounce(async e => {
      const v = e.target.value.trim(), my = ++tk; if (v.length < 1) { b.querySelector('#edAR').innerHTML = ''; return; }
      const { data } = await sb.from('profiles').select('id,username,avatar_url,avatar_color').ilike('username', '%' + v.replace(/[%_\\]/g, m => '\\' + m) + '%').limit(8);
      if (my !== tk) return;
      b.querySelector('#edAR').innerHTML = (data || []).filter(p => !picked.some(x => x.id === p.id)).map(p => `<button type="button" class="chip" data-addart='${esc(JSON.stringify(p))}'>${avatar(p, 22)} ${esc(p.username)}</button>`).join('') || '<span class="muted" style="font-size:13px">Aucun profil trouvé</span>';
    }, 250));
    b.querySelector('#edAR').addEventListener('click', e => { const a = e.target.closest('[data-addart]'); if (!a) return; picked.push(JSON.parse(a.dataset.addart)); b.querySelector('#edAS').value = ''; b.querySelector('#edAR').innerHTML = ''; drawChips(); });
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelector('#edC').onchange = e => { e.target.previousElementSibling.textContent = e.target.files[0]?.name || 'Choisir une image'; };
    b.querySelector('#edF').onsubmit = async e => {
      e.preventDefault();
      const n = parseInt(b.querySelector('#edN').value, 10);
      const upd = { title: b.querySelector('#edT').value.trim(), artist: b.querySelector('#edA').value.trim(), album_id: b.querySelector('#edAl').value || null, track_no: isFinite(n) ? n : null, release_type: b.querySelector('#edR').value || null };
      if (b.querySelector('#edG')) upd.genre = b.querySelector('#edG').value.trim() || null;
      if (upd.release_type === 'album' && !upd.album_id) { toast('Choisis l\'album de ce titre'); return; }
      if (b.querySelector('#relAt')) { const rel = readRelease(b); if (rel) Object.assign(upd, { release_at: rel, approved_at: rel, release_notified_at: null }); else if (t.release_at && new Date(t.release_at) > Date.now() && !b.querySelector('#relAt').value) Object.assign(upd, { release_at: new Date(Date.now() - 1000).toISOString(), approved_at: new Date().toISOString() }); }
      const fc = b.querySelector('#edC').files[0];
      if (fc) { const up = await sb.storage.from(BUCKET).upload(`catalog/${Date.now()}-${slugify(upd.title)}.jpg`, await shrink(fc), { contentType: 'image/jpeg' }); if (up.error) { toast('Cover refusée'); return; } upd.cover_url = fileUrl(up.data.path); }
      const { error } = await sb.from('tracks').update(upd).eq('id', id);
      if (error) { toast('Modification impossible'); return; }
      const del = await sb.from('track_artists').delete().eq('track_id', id);
      if (!del.error && picked.length) { const ins = await sb.from('track_artists').insert(picked.map((p, i) => ({ track_id: id, profile_id: p.id, position: i }))); if (ins.error) toast('Artistes non enregistrés'); }
      closeModal(); toast('Son modifié'); await loadCatalog(); route(); updatePlayer();
    };
  });
}
async function saveSetting(key, value) {
  const { error } = await sb.from('site_settings').upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) { toast('Enregistrement impossible'); return false; }
  if (key === 'radio') { S.radioCfg = value; radioPlanCache = null; } else if (key === 'rewind') S.rewindCfg = value; else if (key === 'home') S.home = value;
  return true;
}
async function saveHome(patch, quiet) {
  const value = { ...(S.home || {}), ...patch };
  const { error } = await sb.from('site_settings').upsert({ key: 'home', value, updated_at: new Date().toISOString() });
  if (error) { toast('Enregistrement impossible'); return false; }
  S.home = value; if (!quiet) toast("Accueil mis à jour"); return true;
}
async function editMix(id) {
  const m = id === 'new' ? null : S.mixes.find(x => x.id === id);
  const order = m ? (m.track_ids || []).filter(t => S.byId.has(t)) : [];
  const COLORS = ['#ff2e93', '#7b2ff7', '#ff5b2e', '#3a86ff', '#06d6a0', '#ffb703', '#e63946', '#14213d'];
  openModal(`<h2>${m ? 'Modifier le mix' : 'Nouveau mix'}</h2><form class="form" id="mxF" style="margin-top:12px">
    <div class="field"><label for="mxT">Nom du mix</label><input class="input" id="mxT" maxlength="60" value="${esc(m?.title || '')}" placeholder="Ex. Mix Soirée" required></div>
    <div class="field"><label for="mxD">Description</label><input class="input" id="mxD" maxlength="200" value="${esc(m?.description || '')}" placeholder="Ex. Les sons pour lancer la soirée"></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Couleur</span><div class="swatches">${COLORS.map(c => `<button type="button" class="sw ${(m?.color || COLORS[0]) === c ? 'on' : ''}" style="background:${c}" data-mxc="${c}" aria-label="Couleur ${c}"></button>`).join('')}</div></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Sons du mix (dans l'ordre coché)</span><div class="alist">${S.tracks.map(t => `<label class="acheck"><input type="checkbox" value="${esc(t.id)}" ${order.includes(t.id) ? 'checked' : ''}><span>${esc(t.title)}</span><small class="muted" data-ord="${esc(t.id)}">${order.includes(t.id) ? '#' + (order.indexOf(t.id) + 1) : ''}</small></label>`).join('')}</div></div>
    <div class="row"><button class="pill">${m ? 'Enregistrer' : 'Créer le mix'}</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => {
    let color = m?.color || COLORS[0];
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelectorAll('[data-mxc]').forEach(x => x.onclick = () => { color = x.dataset.mxc; b.querySelectorAll('[data-mxc]').forEach(y => y.classList.toggle('on', y === x)); });
    const redraw = () => b.querySelectorAll('[data-ord]').forEach(el => { const i = order.indexOf(el.dataset.ord); el.textContent = i >= 0 ? '#' + (i + 1) : ''; });
    b.querySelectorAll('.acheck input').forEach(c => c.addEventListener('change', () => { const i = order.indexOf(c.value); if (c.checked && i < 0) order.push(c.value); if (!c.checked && i >= 0) order.splice(i, 1); redraw(); }));
    b.querySelector('#mxF').onsubmit = async e => {
      e.preventDefault();
      if (!order.length) { toast('Ajoute au moins un son'); return; }
      const row = { title: b.querySelector('#mxT').value.trim(), description: b.querySelector('#mxD').value.trim() || null, color, track_ids: order };
      if (!m) row.position = Math.max(0, ...S.mixes.map(x => x.position || 0)) + 1;
      const r = m ? await sb.from('mixes').update(row).eq('id', m.id).select().single() : await sb.from('mixes').insert(row).select().single();
      if (r.error) { toast('Enregistrement impossible'); return; }
      closeModal(); toast(m ? 'Mix mis à jour' : 'Mix créé !'); await loadCatalog(); route();
    };
  });
}
async function editAlbum(id) {
  const a = id === 'new' ? null : S.albumById.get(id);
  const inAlbum = new Set(a ? albumTracks(a.id).map(t => t.id) : []);
  openModal(`<h2>${a ? 'Modifier ' + (a.kind === 'ep' ? 'l\'EP' : 'l\'album') : 'Nouvel album ou EP'}</h2><form class="form" id="alF" style="margin-top:12px">
    <div class="field"><span style="font-size:14px;font-weight:600">Type</span><div class="seg" id="alK">${[['album', 'Album'], ['ep', 'EP (plus court)']].map(([k, l]) => `<button type="button" data-k="${k}" class="${(a?.kind || 'album') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="field"><label for="alT">Titre</label><input class="input" id="alT" maxlength="80" value="${esc(a?.title || '')}" required></div>
    <div class="field"><label for="alD">Date de sortie</label><input class="input" id="alD" type="date" value="${esc(a?.release_date || new Date().toISOString().slice(0, 10))}" required></div>
    <div class="field"><label for="alX">Description</label><textarea class="input" id="alX" maxlength="300">${esc(a?.description || '')}</textarea></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Cover</span><label class="drop">${I.disc}<span>${a?.cover_url ? 'Changer l\'image' : 'Choisir une image'}</span><input type="file" accept="image/*" id="alC"></label></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Sons (dans l'ordre coché)</span><div class="alist">${S.tracks.map(t => `<label class="acheck"><input type="checkbox" value="${esc(t.id)}" ${inAlbum.has(t.id) ? 'checked' : ''}> ${esc(t.title)}<small class="muted">${t.album_id && t.album_id !== a?.id ? ' · déjà dans ' + esc(S.albumById.get(t.album_id)?.title || 'un album') : ''}</small></label>`).join('')}</div></div>
    <div class="row"><button class="pill" id="alGo">${a ? 'Enregistrer' : 'Créer l\'album'}</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => {
    b.querySelector('[data-no]').onclick = () => closeModal();
    let kind = a?.kind || 'album';
    b.querySelectorAll('#alK [data-k]').forEach(x => x.onclick = () => { kind = x.dataset.k; b.querySelectorAll('#alK [data-k]').forEach(y => y.classList.toggle('on', y === x)); b.querySelector('#alGo').textContent = a ? 'Enregistrer' : kind === 'ep' ? 'Créer l\'EP' : 'Créer l\'album'; });
    b.querySelector('#alC').onchange = e => { e.target.previousElementSibling.textContent = e.target.files[0]?.name || 'Choisir une image'; };
    const order = [...inAlbum]; b.querySelectorAll('.acheck input').forEach(c => c.addEventListener('change', () => { const i = order.indexOf(c.value); if (c.checked && i < 0) order.push(c.value); if (!c.checked && i >= 0) order.splice(i, 1); }));
    b.querySelector('#alF').onsubmit = async e => {
      e.preventDefault();
      const row = { title: b.querySelector('#alT').value.trim(), release_date: b.querySelector('#alD').value, description: b.querySelector('#alX').value.trim() || null, kind };
      const fc = b.querySelector('#alC').files[0];
      if (fc) { const up = await sb.storage.from(BUCKET).upload(`catalog/album-${Date.now()}-${slugify(row.title)}.jpg`, await shrink(fc), { contentType: 'image/jpeg' }); if (up.error) { toast('Cover refusée'); return; } row.cover_url = fileUrl(up.data.path); }
      const r = a ? await sb.from('albums').update(row).eq('id', a.id).select().single() : await sb.from('albums').insert(row).select().single();
      if (r.error) { toast('Enregistrement impossible'); return; }
      const aid = r.data.id;
      for (const t of S.tracks) {
        const i = order.indexOf(t.id);
        if (i >= 0 && (t.album_id !== aid || t.track_no !== i + 1)) await sb.from('tracks').update({ album_id: aid, track_no: i + 1 }).eq('id', t.id);
        else if (i < 0 && t.album_id === aid) await sb.from('tracks').update({ album_id: null, track_no: null }).eq('id', t.id);
      }
      closeModal(); toast(a ? 'Album mis à jour' : 'Album créé !'); await loadCatalog(); location.hash = '#/album/' + aid; route();
    };
  });
}
const DCOLORS = ['#f5b400', '#cfd8e3', '#7fe3ff', '#cd7f32', '#ff2e93', '#7b2ff7', '#ff5b2e', '#06d6a0', '#3b82f6', '#e63946'];
function editTier(id) {
  const t = id === 'new' ? null : S.tiers.find(x => x.id === id);
  openModal(`<h2>${t ? 'Modifier le disque' : 'Nouveau disque'}</h2><form class="form" id="tiF" style="margin-top:12px">
    <div class="tprev" id="tiP"></div>
    <div class="field"><label for="tiN">Nom</label><input class="input" id="tiN" maxlength="40" value="${esc(t?.name || '')}" placeholder="Ex. Disque d'or" required></div>
    <div class="fgrid2"><div class="field"><label for="tiPl">Écoutes minimum</label><input class="input" id="tiPl" type="number" min="1" value="${t?.min_plays ?? ''}" placeholder="vide = pas de condition"></div>
    <div class="field"><label for="tiLk">Likes minimum</label><input class="input" id="tiLk" type="number" min="1" value="${t?.min_likes ?? ''}" placeholder="vide = pas de condition"></div></div>
    <div class="field"><label for="tiM">Si les deux sont remplis</label><select class="input" id="tiM"><option value="or" ${t?.mode !== 'and' ? 'selected' : ''}>L'un OU l'autre suffit</option><option value="and" ${t?.mode === 'and' ? 'selected' : ''}>Il faut les deux (ET)</option></select></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Couleur du disque</span><div class="swatches">${DCOLORS.map(c => `<button type="button" class="sw ${(t?.color || DCOLORS[0]) === c ? 'on' : ''}" style="background:${c}" data-tc="${c}" aria-label="Couleur ${c}"></button>`).join('')}</div></div>
    <div class="toggle"><span>Actif</span><input type="checkbox" class="cbx" id="tiA" ${t?.active === false ? '' : 'checked'}></div>
    <div class="row"><button class="pill">${t ? 'Enregistrer' : 'Créer'}</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => {
    let color = t?.color || DCOLORS[0];
    const draw = () => { b.querySelector('#tiP').innerHTML = `${discSvg(color, 72)}<b>${esc(b.querySelector('#tiN').value || 'Disque')}</b>`; };
    b.querySelector('#tiN').addEventListener('input', draw); draw();
    b.querySelectorAll('[data-tc]').forEach(x => x.onclick = () => { color = x.dataset.tc; b.querySelectorAll('[data-tc]').forEach(y => y.classList.toggle('on', y === x)); draw(); });
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelector('#tiF').onsubmit = async e => {
      e.preventDefault();
      const n = v => { const x = parseInt(v, 10); return isFinite(x) && x > 0 ? x : null; };
      const row = { name: b.querySelector('#tiN').value.trim(), min_plays: n(b.querySelector('#tiPl').value), min_likes: n(b.querySelector('#tiLk').value), mode: b.querySelector('#tiM').value, color, active: b.querySelector('#tiA').checked };
      if (row.min_plays == null && row.min_likes == null) { toast('Mets au moins un seuil (écoutes ou likes)'); return; }
      if (!t) row.position = Math.max(0, ...S.tiers.map(x => x.position || 0)) + 1;
      const r = t ? await sb.from('award_tiers').update(row).eq('id', t.id) : await sb.from('award_tiers').insert(row);
      if (r.error) { toast('Enregistrement impossible'); return; }
      closeModal(); await sb.rpc('recompute_awards'); toast(t ? 'Disque mis à jour, récompenses recalculées' : 'Disque créé, récompenses recalculées'); await loadCatalog(); route();
    };
  });
}
function editBadge(id) {
  const bd = id === 'new' ? null : S.badgeById.get(id);
  openModal(`<h2>${bd ? 'Modifier la distinction' : 'Nouvelle distinction'}</h2><form class="form" id="bdF" style="margin-top:12px">
    <div class="tprev" id="bdP"></div>
    <div class="field"><label for="bdN">Nom</label><input class="input" id="bdN" maxlength="40" value="${esc(bd?.name || '')}" placeholder="Ex. Beatmaker" required></div>
    <div class="field"><label for="bdD">Description</label><input class="input" id="bdD" maxlength="160" value="${esc(bd?.description || '')}"></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Icône</span><div class="swatches">${Object.keys(BICONS).map(k => `<button type="button" class="sw ico ${(bd?.icon || 'star') === k ? 'on' : ''}" data-bi="${k}" aria-label="${k}">${bIcon(k, 20)}</button>`).join('')}</div></div>
    <div class="field"><span style="font-size:14px;font-weight:600">Couleur</span><div class="swatches">${DCOLORS.map(c => `<button type="button" class="sw ${(bd?.color || DCOLORS[0]) === c ? 'on' : ''}" style="background:${c}" data-bc="${c}" aria-label="Couleur ${c}"></button>`).join('')}</div></div>
    <div class="row"><button class="pill">${bd ? 'Enregistrer' : 'Créer'}</button><button class="pill ghost" type="button" data-no>Annuler</button></div></form>`, b => {
    let icon = bd?.icon || 'star', color = bd?.color || DCOLORS[0];
    const draw = () => { b.querySelector('#bdP').innerHTML = distChip({ key: 'x', kind: 'badge', icon, color, name: b.querySelector('#bdN').value || 'Distinction', sub: b.querySelector('#bdD').value || 'Distinction Spotiroh' }, true); };
    b.querySelector('#bdF').addEventListener('input', draw); draw();
    b.querySelectorAll('[data-bi]').forEach(x => x.onclick = () => { icon = x.dataset.bi; b.querySelectorAll('[data-bi]').forEach(y => y.classList.toggle('on', y === x)); draw(); });
    b.querySelectorAll('[data-bc]').forEach(x => x.onclick = () => { color = x.dataset.bc; b.querySelectorAll('[data-bc]').forEach(y => y.classList.toggle('on', y === x)); draw(); });
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelector('#bdF').onsubmit = async e => {
      e.preventDefault();
      const row = { name: b.querySelector('#bdN').value.trim(), description: b.querySelector('#bdD').value.trim() || null, icon, color };
      if (!bd) row.position = Math.max(0, ...S.badges.map(x => x.position || 0)) + 1;
      const r = bd ? await sb.from('badges').update(row).eq('id', bd.id) : await sb.from('badges').insert(row);
      if (r.error) { toast('Enregistrement impossible'); return; }
      closeModal(); toast(bd ? 'Distinction mise à jour' : 'Distinction créée'); await loadCatalog(); route();
    };
  });
}
async function hardDelete(id) {
  const t = S.byId.get(id) || (await sb.from('tracks').select('*').eq('id', id).maybeSingle()).data; if (!t) return;
  if (!await ask('Supprimer « ' + t.title + ' » ?', 'Le son, ses écoutes et sa place dans les playlists seront supprimés pour tout le monde. Impossible de revenir en arrière.', 'Supprimer définitivement', true)) return;
  const { error } = await sb.from('tracks').delete().eq('id', id);
  if (error) { toast('Suppression impossible'); return; }
  const paths = [pathOf(t.audio_url), pathOf(t.cover_url)].filter(Boolean); if (paths.length) await sb.storage.from(BUCKET).remove(paths);
  toast('Son supprimé'); if (S.curId === id) { endListen('switch'); engine.pause(); S.curId = null; updatePlayer(); }
  await Promise.all([loadCatalog(), loadPending()]); route();
}

/* ---------- paroles en direct ---------- */
const lyrCache = new Map();
let lyrIdx = -1, lyrFor = null, lyrLines = [], lyrSynced = false;
const TS = /^\s*\[(\d{1,2}):(\d{1,2}(?:[.:]\d{1,3})?)\]\s?(.*)$/;
function parseLRC(body) {
  const out = []; let timed = 0;
  String(body || '').replace(/\r/g, '').split('\n').forEach(raw => {
    if (/^\s*\[(ar|ti|al|by|offset|length|re|ve):/i.test(raw)) return;
    const m = TS.exec(raw);
    if (m) { timed++; out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), text: m[3].trim() }); }
    else out.push({ t: null, text: raw.trim() });
  });
  const synced = timed > 0;
  const lines = synced ? out.filter(l => l.t != null).sort((a, b) => a.t - b.t) : out;
  while (lines.length && !lines[0].text) lines.shift();
  while (lines.length && !lines[lines.length - 1].text) lines.pop();
  return { synced, lines };
}
const fmtTs = t => { const m = Math.floor(t / 60), s = t - m * 60; return `[${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}]`; };
async function fetchLyrics(id) {
  if (lyrCache.has(id)) return lyrCache.get(id);
  let r = null;
  if (sb) { const { data } = await sb.from('lyrics').select('body,synced').eq('track_id', id).maybeSingle(); if (data && data.body.trim()) r = parseLRC(data.body); }
  lyrCache.set(id, r); return r;
}
async function loadLyrics() {
  const id = S.curId; if (!id) return;
  if (lyrFor === id && $('lyr').childElementCount) { $('np').classList.toggle('has-lyr', lyrLines.length > 0 || $('np').classList.contains('lyr-mode')); lyrIdx = -1; syncLyrics(audio.currentTime); return; }
  lyrFor = id; lyrIdx = -1;
  const box = $('lyr');
  box.className = 'lyr'; box.innerHTML = '<p class="none">Chargement des paroles…</p>';
  $('np').classList.add('has-lyr');
  const r = await fetchLyrics(id);
  if (lyrFor !== id) return;
  if (!r || !r.lines.length) {
    lyrLines = []; lyrSynced = false;
    $('np').classList.toggle('has-lyr', $('np').classList.contains('lyr-mode'));
    box.innerHTML = `<p class="none">Pas encore de paroles pour ce son.${S.isAdmin ? ` <a href="#/lyrics/${esc(id)}" data-closenp>Ajouter les paroles</a>` : ''}</p>`;
    return;
  }
  lyrLines = r.lines; lyrSynced = r.synced;
  box.classList.add(r.synced ? 'synced' : 'plain');
  box.innerHTML = r.lines.map((l, i) => `<p data-li="${i}"${l.t != null ? ` data-t="${l.t}"` : ''}${l.text ? '' : ' class="gap"'}>${l.text ? esc(l.text) : '♪'}</p>`).join('') + (r.synced ? '' : '<p class="none" style="font-size:13px;opacity:.6">Paroles non synchronisées</p>');
  syncLyrics(audio.currentTime);
}
function syncLyrics(c) {
  if (!lyrSynced || $('np').hidden || lyrFor !== S.curId) return;
  let i = -1; for (let k = 0; k < lyrLines.length; k++) { if (lyrLines[k].t <= c + 0.25) i = k; else break; }
  if (i === lyrIdx) return; lyrIdx = i;
  const ps = $('lyr').querySelectorAll('p[data-li]');
  ps.forEach((p, k) => { p.classList.toggle('on', k === i); p.classList.toggle('past', k < i); });
  const cur = ps[Math.max(0, i)]; const box = $('lyr');
  if (cur && box.offsetParent) box.scrollTo({ top: cur.offsetTop - box.clientHeight * 0.38, behavior: prefs.motion ? 'smooth' : 'auto' });
}
$('lyr').addEventListener('click', e => {
  if (e.target.closest('[data-closenp]')) { $('np').hidden = true; return; }
  const p = e.target.closest('p[data-t]'); if (!p || !lyrSynced) return;
  audio.currentTime = Math.max(0, +p.dataset.t - 0.05); if (audio.paused) audio.play().catch(() => {});
});

async function vLyricsEdit(id) {
  if (!S.isAdmin) return '<section class="band"><div class="empty">Réservé aux admins.</div></section>';
  const t = S.byId.get(id); if (!t) return '<section class="band"><div class="empty">Son introuvable.</div></section>';
  const { data } = await sb.from('lyrics').select('body,synced').eq('track_id', id).maybeSingle();
  const body = data?.body || '';
  const plain = parseLRC(body).lines.map(l => l.text).join('\n');
  let mode = 'edit', lines = [], stamps = [], idx = 0, keyH = null;
  const save = async (text, synced) => {
    const { error } = await sb.from('lyrics').upsert({ track_id: id, body: text, synced, updated_at: new Date().toISOString(), updated_by: S.user.id });
    if (error) { toast('Enregistrement impossible : ' + error.message); return false; }
    lyrCache.delete(id); if (lyrFor === id) lyrFor = null; toast(synced ? 'Paroles synchronisées enregistrées !' : 'Paroles enregistrées'); return true;
  };
  const draw = () => {
    const box = $('lyrEd'); if (!box) return;
    if (mode === 'edit') {
      box.innerHTML = `<div class="form" style="max-width:720px">
        <div class="field"><label for="lyT">Paroles (une ligne = une phrase chantée, ligne vide = pause)</label><textarea class="input" id="lyT" style="min-height:320px;font-size:16px;line-height:1.6">${esc(plain || body)}</textarea><small>Tu peux aussi coller directement un fichier .lrc (avec les [00:12.34] devant chaque ligne).</small></div>
        <div class="row"><button class="pill" data-ly="sync">${I.mic} Synchroniser avec le son</button>${sb ? `<button class="pill ghost" data-ly="ai">${I.spark} Générer avec l'IA</button>` : ''}<button class="pill ghost" data-ly="plain">Enregistrer sans synchro</button><label class="pill ghost" style="cursor:pointer">Importer un .lrc<input type="file" accept=".lrc,.txt,text/plain" data-ly-file style="position:absolute;width:1px;height:1px;opacity:0"></label>${body ? '<button class="chip" data-ly="del">' + I.trash + ' Supprimer les paroles</button>' : ''}</div>
        ${data?.synced ? '<p class="muted" style="font-size:14px">Ce son a déjà des paroles synchronisées. Resynchroniser remplacera les temps actuels.</p>' : ''}</div>`;
    } else if (mode === 'sync') {
      const pct = Math.round(idx / lines.length * 100);
      box.innerHTML = `<div class="sync">
        <div class="sync-prog"><i style="width:${pct}%"></i></div>
        <small class="muted">Ligne ${Math.min(idx + 1, lines.length)} / ${lines.length} · ${fmt(audio.currentTime)}</small>
        <div class="now">${esc(lines[idx] || '')}</div>
        <div class="nx">${lines[idx + 1] ? 'Ensuite : ' + esc(lines[idx + 1]) : ''}</div>
        <button class="pill tap" data-ly="mark">Maintenant ! <small style="opacity:.8">(Espace)</small></button>
        <div class="row"><button class="chip" data-ly="back">← Ligne précédente</button><button class="chip" data-ly="restart">Recommencer</button><button class="chip" data-ly="cancel">Annuler</button></div>
        <p class="muted" style="font-size:14px;max-width:560px">Appuie sur <b>Espace</b> (ou le gros bouton) <b>pile au moment où la ligne commence</b> à être chantée.</p></div>`;
    } else {
      const lrc = lines.map((l, i) => fmtTs(stamps[i]) + l).join('\n');
      box.innerHTML = `<div class="sync"><h2 style="font-size:24px">C'est synchronisé !</h2><div class="lrc-prev">${esc(lrc)}</div>
        <div class="row"><button class="pill" data-ly="savesync">Enregistrer</button><button class="pill ghost" data-ly="restart">Refaire</button><button class="chip" data-ly="cancel">Annuler</button></div></div>`;
    }
  };
  const startSync = () => {
    const txt = $('lyT') ? $('lyT').value : plain;
    const parsed = parseLRC(txt);
    lines = parsed.lines.map(l => l.text).filter(Boolean);
    if (!lines.length) { toast('Écris les paroles d\'abord'); return; }
    stamps = []; idx = 0; mode = 'sync';
    if (S.curId !== id) playFrom(id, 'all'); else { audio.currentTime = 0; audio.play().catch(() => {}); }
    setTimeout(() => { audio.currentTime = 0; }, 150);
    draw();
  };
  const mark = () => { if (mode !== 'sync') return; stamps[idx] = Math.max(0, audio.currentTime - 0.15); idx++; if (idx >= lines.length) { mode = 'done'; audio.pause(); } draw(); };
  onMount(() => {
    draw();
    const host = $('lyrEd');
    host.addEventListener('click', async e => {
      const b = e.target.closest('[data-ly]'); if (!b) return;
      const a = b.dataset.ly;
      if (a === 'sync') startSync();
      else if (a === 'plain') { const v = $('lyT').value; const p = parseLRC(v); if (await save(v.trim(), p.synced)) location.hash = '#/track/' + id; }
      else if (a === 'del') { if (await ask('Supprimer les paroles ?', 'Les paroles de ce son seront effacées.', 'Supprimer', true)) { await sb.from('lyrics').delete().eq('track_id', id); lyrCache.delete(id); toast('Paroles supprimées'); route(); } }
      else if (a === 'ai') lyricsAI(id, b);
      else if (a === 'mark') mark();
      else if (a === 'back') { if (idx > 0) { idx--; const t0 = stamps[idx] ?? 0; audio.currentTime = Math.max(0, t0 - 2); } draw(); }
      else if (a === 'restart') { stamps = []; idx = 0; mode = 'sync'; audio.currentTime = 0; audio.play().catch(() => {}); draw(); }
      else if (a === 'cancel') { mode = 'edit'; audio.pause(); draw(); }
      else if (a === 'savesync') { const lrc = lines.map((l, i) => fmtTs(stamps[i]) + l).join('\n'); if (await save(lrc, true)) location.hash = '#/track/' + id; }
    });
    host.addEventListener('change', async e => { if (!e.target.matches('[data-ly-file]')) return; const f = e.target.files[0]; if (!f) return; $('lyT').value = await f.text(); toast('Fichier importé'); });
    keyH = e => { if (mode !== 'sync') return; if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); mark(); } else if (e.key === 'Backspace' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); host.querySelector('[data-ly=back]')?.click(); } };
    document.addEventListener('keydown', keyH, true);
    const tk = setInterval(() => { if (mode === 'sync') { const s = host.querySelector('small.muted'); if (s) s.textContent = `Ligne ${Math.min(idx + 1, lines.length)} / ${lines.length} · ${fmt(audio.currentTime)}`; } }, 250);
    cleanup.push(() => { document.removeEventListener('keydown', keyH, true); clearInterval(tk); });
  });
  return `<section class="hero" style="padding-bottom:16px">${art(t)}<div class="txt"><small>Paroles · admin</small><h1>${esc(t.title)}</h1><p>Écris ou colle les paroles, puis synchronise-les en tapant le rythme pendant que le son joue. Le résultat s'affiche en direct pour tout le monde, comme sur Spotify.</p></div></section><section class="band" id="lyrEd"></section>`;
}

/* ---------- écoute hors ligne ---------- */
const OFF_CACHE = 'spotiroh-offline';
let offline = new Set(); try { offline = new Set(JSON.parse(localStorage.getItem('spotiroh.offline') || '[]')); } catch (e) {}
const saveOff = () => { try { localStorage.setItem('spotiroh.offline', JSON.stringify([...offline])); } catch (e) {} };
const offlineIds = () => [...offline].filter(id => S.byId.has(id));
const absUrl = u => new URL(u, location.href).href;
let offBusy = false;
async function downloadTracks(ids, label) {
  if (!('caches' in window)) { toast('Ce navigateur ne gère pas l\'écoute hors ligne'); return; }
  if (offBusy) { toast('Un téléchargement est déjà en cours'); return; }
  ids = [...new Set(ids)].filter(id => S.byId.has(id) && !offline.has(id));
  if (!ids.length) { toast('Déjà disponible hors ligne ✓'); return; }
  if (!navigator.onLine) { toast('Pas de réseau : reconnecte-toi pour télécharger'); return; }
  offBusy = true; let done = 0, fail = 0;
  try { await navigator.storage?.persist?.(); } catch (e) {}
  const bar = offProgress(0, ids.length, label);
  try {
    const c = await caches.open(OFF_CACHE);
    for (const id of ids) {
      const t = S.byId.get(id);
      try {
        for (const u of [t.audio_url, t.cover_url].filter(Boolean).map(absUrl)) {
          if (await c.match(u)) continue;
          const r = await fetch(u, { mode: 'cors', credentials: 'omit', cache: 'no-store' });
          if (!r.ok) throw new Error('HTTP ' + r.status);
          // on garde une copie complète (pas une réponse partielle) avec le bon type
          const blob = await r.blob();
          await c.put(u, new Response(blob, { headers: { 'Content-Type': r.headers.get('content-type') || blob.type || (u.endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4'), 'Content-Length': String(blob.size) } }));
        }
        offline.add(id); done++; saveOff();
        document.querySelectorAll(`.trk[data-tid="${CSS.escape(id)}"] .t b`).forEach(b => { if (!b.querySelector('.offd')) b.insertAdjacentHTML('beforeend', OFFD); });
      } catch (e) { fail++; console.warn('hors ligne', t.title, e); if (/quota/i.test(e && (e.name + e.message))) { toast('Plus de place sur l\'appareil'); break; } }
      offProgress(done + fail, ids.length, label, bar);
    }
  } finally { offBusy = false; bar.remove(); chrome(); }
  toast(!fail ? '✅ ' + (label ? '« ' + label + ' »' : 'Son') + ' dispo hors ligne' : done + ' / ' + ids.length + ' sons téléchargés. Réessaie pour les autres.');
  if (location.hash.startsWith('#/library/offline')) route();
}
/* ---------- V5 : télécharger un son en MP3 (comptes connectés ; conversion dans le navigateur si besoin) ---------- */
let mp3Busy = false;
function mp3Bar(title, step, p, el) {
  if (!el) { el = document.createElement('div'); el.className = 'offbar'; document.body.appendChild(el); }
  el.innerHTML = `${I.mp3}<span><b>MP3 · ${esc(title)}</b><small>${esc(step)}</small></span><i style="--p:${Math.round(p * 100)}%"></i>`;
  return el;
}
async function coverJpeg(url) {     // pochette redimensionnée en JPEG 600 px pour l'étiquette du fichier
  try {
    const r = await fetch(absUrl(url)); if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob()); const k = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise(res => c.toBlob(res, 'image/jpeg', .88)); return b ? { mime: 'image/jpeg', bytes: new Uint8Array(await b.arrayBuffer()) } : null;
  } catch (e) { return null; }
}
async function encodeMp3(buf, onP) {
  const Ctx = window.AudioContext || window.webkitAudioContext; let ac;
  try { ac = new Ctx({ sampleRate: 44100 }); } catch (e) { ac = new Ctx(); }
  let ab; try { ab = await ac.decodeAudioData(buf); } finally { try { ac.close(); } catch (e) {} }
  const M = window.SpotirohMp3, L = M.toInt16(ab.getChannelData(0)), R = ab.numberOfChannels > 1 ? M.toInt16(ab.getChannelData(1)) : null;
  return new Promise((res, rej) => {
    const w = new Worker('js/v4/mp3-worker.js');
    w.onmessage = e => { const d = e.data; if (d.p != null) onP(d.p); else { w.terminate(); d.mp3 ? res(d.mp3) : rej(new Error(d.err || 'encodage')); } };
    w.onerror = e => { w.terminate(); rej(new Error(e.message || 'encodage')); };
    w.postMessage({ L, R, rate: ab.sampleRate, kbps: 192 }, R ? [L.buffer, R.buffer] : [L.buffer]);
  });
}
function saveFile(file) {
  // iPhone/iPad : feuille de partage (« Enregistrer dans Fichiers »), le lien de téléchargement y est capricieux en appli installée
  if (isIOS && navigator.canShare && navigator.canShare({ files: [file] })) {
    const share = () => navigator.share({ files: [file] }).catch(() => {});
    share(); return toast('MP3 prêt', { action: 'Enregistrer', fn: share, duration: 12000 });
  }
  const u = URL.createObjectURL(file), a = document.createElement('a'); a.href = u; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  toast('Téléchargé : ' + file.name);
}
async function downloadMp3(id) {
  const t = S.byId.get(id); if (!t) return;
  if (sb && needLogin('Connecte-toi pour télécharger les sons en MP3')) return;
  if (mp3Busy) { toast('Un téléchargement MP3 est déjà en cours'); return; }
  const M = window.SpotirohMp3; if (!M) { toast('Recharge la page pour télécharger'); return; }
  mp3Busy = true; let bar = mp3Bar(t.title, 'Récupération du son…', .05);
  try {
    // un son gardé hors ligne se télécharge même sans réseau
    let r = offline.has(id) && 'caches' in window ? await caches.open(OFF_CACHE).then(c => c.match(absUrl(t.audio_url), { ignoreVary: true })).catch(() => null) : null;
    if (!r) { r = await fetch(absUrl(t.audio_url)); if (!r.ok) throw new Error('HTTP ' + r.status); }
    const raw = new Uint8Array(await r.arrayBuffer());
    let audio;
    if (M.isMp3(raw)) audio = M.stripTags(raw);
    else { mp3Bar(t.title, 'Conversion en MP3…', .1, bar); audio = await encodeMp3(raw.buffer, p => mp3Bar(t.title, `Conversion en MP3… ${Math.round(p * 100)} %`, .1 + p * .85, bar)); }
    mp3Bar(t.title, 'Ajout du titre et de la pochette…', .97, bar);
    const year = String(t.release_at || t.approved_at || t.created_at || '').slice(0, 4);
    const tag = M.id3({ title: t.title, artist: artistText(t), album: 'Spotiroh', year: /^\d{4}$/.test(year) ? year : '', cover: t.cover_url ? await coverJpeg(t.cover_url) : null });
    saveFile(new File([tag, audio], M.fileName(artistText(t), t.title), { type: 'audio/mpeg' }));
  } catch (e) {
    console.warn('mp3', e);
    toast(navigator.onLine ? 'Le téléchargement a échoué, réessaie' : 'Pas de réseau : reconnecte-toi pour télécharger');
  } finally { mp3Busy = false; bar.remove(); }
}
function offProgress(n, total, label, el) {
  if (!el) { el = document.createElement('div'); el.className = 'offbar'; document.body.appendChild(el); }
  el.innerHTML = `${I.arrDown}<span><b>Téléchargement${label ? ' · ' + esc(label) : ''}</b><small>${n} / ${total}</small></span><i style="--p:${Math.round(n / total * 100)}%"></i>`;
  return el;
}
async function removeOffline(ids) {
  const c = await caches.open(OFF_CACHE);
  for (const id of ids) { const t = S.byId.get(id); if (t) { await c.delete(absUrl(t.audio_url)); if (t.cover_url) await c.delete(absUrl(t.cover_url)); } offline.delete(id); }
  saveOff(); chrome(); toast('Retiré du hors ligne');
}
const OFFD = '<span class="offd" title="Disponible hors ligne">' + '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v12M6 11l6 6 6-6M5 21h14"/></svg></span>';
// le lecteur lit la copie locale si le son est téléchargé (marche sans réseau et le défilement reste fluide)
const offUrl = t => new URL('offline-audio/' + encodeURIComponent(absUrl(t.audio_url)), location.href.split('#')[0].replace(/[^/]*$/, '')).href;
let lastBlobUrl = null;
async function offlineSrc(t) {
  if (!offline.has(t.id) || !('caches' in window)) return null;
  try { const r = await (await caches.open(OFF_CACHE)).match(absUrl(t.audio_url)); if (!r) return null; if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl); return (lastBlobUrl = URL.createObjectURL(await r.blob())); } catch (e) { return null; }
}

/* ---------- chargement rapide : le catalogue est gardé sur l'appareil ---------- */
const CAT_KEY = 'spotiroh.catalog.v3';
function saveCatalog() {
  try {
    const m = x => [...x.entries()];
    localStorage.setItem(CAT_KEY, JSON.stringify({ t: Date.now(), tracks: S.tracks, albums: S.albums, mixes: S.mixes, home: S.home, radioCfg: S.radioCfg, rewindCfg: S.rewindCfg, pushKey: S.pushKey, upcoming: S.upcoming,
      badges: S.badges, pbadges: m(S.pbadges), tiers: S.tiers, awards: m(S.awards), likeN: m(S.likeN), artists: m(S.artists), week: m(S.week) }));
  } catch (e) {}
}
function restoreCatalog() {
  try {
    const d = JSON.parse(localStorage.getItem(CAT_KEY) || 'null'); if (!d || !d.tracks) return false;
    Object.assign(S, { tracks: d.tracks, albums: d.albums || [], mixes: d.mixes || [], home: d.home || {}, radioCfg: d.radioCfg, rewindCfg: d.rewindCfg || {}, pushKey: d.pushKey, upcoming: (d.upcoming || []).filter(u => new Date(u.release_at) > Date.now()),
      badges: d.badges || [], pbadges: new Map(d.pbadges || []), tiers: d.tiers || [], awards: new Map(d.awards || []), likeN: new Map(d.likeN || []), artists: new Map(d.artists || []), week: new Map(d.week || []) });
    S.albumById = new Map(S.albums.map(a => [a.id, a])); S.badgeById = new Map(S.badges.map(b => [b.id, b]));
    S.byId = new Map(S.tracks.map(t => [t.id, t])); S.allById = new Map(S.byId); S.loaded = true;
    return true;
  } catch (e) { return false; }
}

/* ---------- V4 : enchaînements (crossfade pro, gapless, normalisation) ---------- */
const xfSecs = () => Math.max(0, Math.min(12, Number(prefs.xf) || 0));
const AUDIO_PREFS = ['xf', 'gapless', 'albumGapless', 'normalize', 'lufs', 'trim', 'skipFade'];
const lufsCache = loadJSON('spotiroh.lufs', {});
const lufsOf = t => { const f = t && t.features; if (f && isFinite(f.lufs)) return Number(f.lufs); const c = lufsCache[t.id]; return c && isFinite(c.l) ? c.l : null; };
// loudness mesurée pendant l'écoute : resservie la fois suivante (le son démarre directement au bon niveau)
function rememberLoudness(id, lufs, secs) {
  const t = S.byId.get(id); if (!t || (t.features && isFinite(t.features.lufs))) return;
  const c = lufsCache[id]; if (c && c.s >= secs) return;
  lufsCache[id] = { l: lufs, s: Math.round(secs) }; saveJSON('spotiroh.lufs', lufsCache);
}
const srcFor = t => (offline.has(t.id) && navigator.serviceWorker?.controller) ? offUrl(t) : t.audio_url;
const engineTrack = t => ({ id: t.id, src: srcFor(t), duration: t.duration || null, lufs: lufsOf(t) });
function applyAudioPrefs() {
  engine.configure({ crossfade: xfSecs(), gapless: prefs.gapless !== false, normalize: prefs.normalize !== false, targetLufs: Number(prefs.lufs) || -14, trimSilence: prefs.trim !== false, skipFade: prefs.skipFade !== false });
  updateXfBtn();
}
// réglage d'enchaînement selon le contexte : radio et blind test = rien d'automatique, album = sans blanc, sinon le crossfade choisi
function transitionFor() {
  if (S.radio || S.bt || S.sleep === 'end') return null;
  if (S.repeat === 'one') return { crossfade: 0, gapless: true };
  if (!S.shuffle && /^alb-/.test(S.ctxKey || '') && prefs.albumGapless !== false) return { crossfade: 0, gapless: true };
  return { crossfade: xfSecs(), gapless: prefs.gapless !== false };
}
// le son qui viendra après, sans avancer la file
function peekNext() {
  if (S.radio || S.bt || jamGuest()) return null;
  if (S.repeat === 'one') return S.curId;
  if (S.upNext.length) return S.upNext[0];
  if (S.qi + 1 < S.queue.length) return S.queue[S.qi + 1];
  if (S.repeat === 'all' && S.queue.length) return S.queue[0];
  return null;
}
// l'enchaînement automatique a démarré : la file avance pour de bon
function commitNext(id) {
  if (S.repeat === 'one' && id === S.curId) return;
  if (S.upNext[0] === id) { S.upNext.shift(); return; }
  if (S.queue[S.qi + 1] === id) { S.qi++; return; }
  if (S.repeat === 'all' && S.queue[0] === id) { S.qi = 0; return; }
  const k = S.queue.indexOf(id); if (k >= 0) S.qi = k;
}
function onAutoAdvance(id, kind) {
  const t = S.byId.get(id); if (!t) return;
  endListen('ended');
  commitNext(id);
  if (S.curId && S.curId !== id) pushHistory(S.curId);
  S.curId = id;
  beginListen(t, S.flow ? 'flux' : 'app');
  refillFlow();
  afterTrackChange(t);
  if (kind === 'crossfade') { const p = $('player'); p.classList.add('mixing'); setTimeout(() => p.classList.remove('mixing'), Math.max(1500, xfSecs() * 1000)); }
}
function onTrackEnded() {
  if (S.bt || jamGuest()) return;
  if (S.sleep === 'end') { S.sleep = null; endListen('ended'); if (S.radio) radioStop(true); toast('Bonne nuit'); updateControls(); return; }
  next(true);
}
let errStreak = 0;
function onTrackError() {
  if (S.bt) { btBroken(); return; }
  if (!S.curId) return;
  if (!navigator.onLine && !offline.has(S.curId)) {
    toast('Pas de réseau : ce son n\'est pas téléchargé, on passe au suivant');
    const nxt = S.queue.slice(S.qi + 1).find(id => offline.has(id));
    if (nxt) { S.qi = S.queue.indexOf(nxt); playTrack(nxt); } else engine.pause();
    return;
  }
  // un son illisible ne bloque plus la lecture : on passe au suivant (3 échecs d'affilée = on s'arrête)
  if (++errStreak > 3) { errStreak = 0; engine.pause(); toast('Lecture impossible pour le moment, vérifie ta connexion'); return; }
  toast('« ' + (cur()?.title || 'Ce son') + ' » ne peut pas être lu, on passe au suivant');
  setTimeout(() => { if (!S.bt) next(true); }, 700);
}
function setXf(sec) { setPref('xf', sec); toast(sec ? 'Crossfade : ' + sec + ' s entre les sons' : 'Crossfade coupé'); }
function updateXfBtn() {
  const b = $('djBtn'); if (!b) return;
  const s = xfSecs(), on = s > 0 && engine.advanced;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  b.title = !engine.advanced ? 'Crossfade indisponible sur iPhone et iPad' : on ? 'Crossfade ' + s + ' s' : 'Crossfade coupé';
  b.setAttribute('aria-label', b.title);
}
function xfMenu(anchor) {
  if (!engine.advanced) { toast('Sur iPhone et iPad, Safari empêche de mixer deux sons : lecture directe, fiable écran verrouillé'); return; }
  const s = xfSecs();
  openMenu(anchor, [
    ...[[0, 'Coupé'], [3, 'Court · 3 s'], [6, 'Doux · 6 s'], [10, 'Long · 10 s']].map(([v, l]) => ({ label: (s === v ? '✓  ' : '') + 'Crossfade ' + l.toLowerCase(), icon: I.wave, fn: () => setXf(v) })),
    '-', { label: 'Réglages audio avancés', icon: I.gear, fn: () => location.hash = '#/settings' },
  ]);
}

/* ---------- V4 : écoutes validées (anti-abus) + signaux de goût ---------- */
let LS = null;                                   // session d'écoute du son en cours
let listenLog = loadJSON('spotiroh.listenlog', []); // écoutes validées des dernières 24 h (règles locales)
let listenRpc = !!sb;                            // false tant que la migration V4 n'est pas passée côté serveur
let hist = loadJSON('spotiroh.hist', []);        // historique local : {id, at, o (issue), c (compté), src, s (secondes)}
const saveHist = debounce(() => saveJSON('spotiroh.hist', hist.slice(0, 300)), 800);
const missingFn = e => !!e && (e.code === 'PGRST202' || e.code === '42883' || /could not find the function|does not exist/i.test(e.message || ''));
const bumpPlays = (t, d) => { t.plays = Math.max(0, (t.plays || 0) + d); S.week.set(t.id, Math.max(0, (S.week.get(t.id) || 0) + d)); };
function beginListen(t, source) { LS = new V4.G.ListenSession(t.id, t.duration || 0, Date.now(), { source }); }
function tickListen() {
  const ls = LS; if (!ls || engine.track?.id !== ls.trackId) return;
  const playing = !engine.paused;
  ls.tick(Date.now(), { playing, audible: !engine.muted && engine.vol > 0.02, position: engine.currentTime, played: V4.G.playedSeconds(engine.played) });
  if (ls.source === 'blindtest') return;
  if (playing && !ls.req) { ls.req = true; startServerListen(ls); }
  if (ls.qualifies()) validateListen(ls);
}
function startServerListen(ls) {
  if (!sb || !listenRpc) return;
  ls.reqP = sb.rpc('start_listen', { p_track: ls.trackId, p_source: ls.source }).then(({ data, error }) => {
    if (error) { if (missingFn(error)) listenRpc = false; return; }
    ls.serverId = data || null;
  }, () => {});
}
async function validateListen(ls) {
  ls.counted = 'pending';
  const now = Date.now(), t = S.byId.get(ls.trackId); if (!t) return;
  const local = V4.G.evaluate(listenLog, ls.trackId, now);
  if (!local.ok) { ls.counted = 'filtered'; ls.filterReason = local.reason; markHist(ls); return; }
  listenLog = V4.G.prune([...listenLog, { trackId: ls.trackId, at: now }], now); saveJSON('spotiroh.listenlog', listenLog);
  bumpPlays(t, 1);
  if (!sb) { ls.counted = 'counted'; markHist(ls); return; }
  let ok = false, reason = null;
  if (listenRpc) {
    if (ls.reqP) await ls.reqP;
    if (listenRpc && ls.serverId) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error } = await sb.rpc('validate_listen', { p_session: ls.serverId, p_listened_ms: Math.round(ls.effectiveSec() * 1000) });
        if (error) { if (missingFn(error)) listenRpc = false; else reason = 'network'; break; }
        ok = !!(data && data.counted); reason = data && data.reason;
        if (ok || !(data && data.retry)) break;
        await new Promise(r => setTimeout(r, 4000)); // l'horloge du serveur n'a pas encore vu passer le seuil
      }
    } else if (listenRpc) reason = 'session';
  }
  if (!listenRpc && !ok && reason == null) { const { error } = await sb.from('plays').insert({ track_id: t.id, user_id: S.user ? S.user.id : null }); ok = !error; }
  ls.counted = ok ? 'counted' : 'filtered'; ls.filterReason = ok ? null : reason;
  if (!ok) bumpPlays(t, -1);
  markHist(ls);
}
function markHist(ls) { if (ls.histRef) { ls.histRef.c = ls.counted === 'counted' ? 1 : 0; ls.histRef.r = ls.filterReason || undefined; saveHist(); drawHistIfOpen(); } }
// fin d'une écoute : issue (terminé / passé vite / passé / partiel) → goûts, Flux Continu, historique
function endListen(how) {
  const ls = LS; LS = null; if (!ls) return;
  if (engine.track?.id === ls.trackId) ls.tick(Date.now(), { playing: false, audible: false, position: engine.currentTime, played: V4.G.playedSeconds(engine.played) });
  if (ls.source === 'blindtest') return;
  const eff = ls.effectiveSec();
  if (eff < 1 && how !== 'ended') return; // rien entendu : pas un signal
  const o = ls.outcome(how);
  // changer d'avis en lançant autre chose n'est pas un rejet du son
  if (!(how === 'switch' && o === 'quickskip')) {
    taste.record(ls.trackId, o, Date.now()); saveTaste();
    if (S.flow) { S.flow.onOutcome(ls.trackId, o); if (o === 'quickskip' || o === 'skip') S.flowPivot = true; }
  }
  const entry = { id: ls.trackId, at: Date.now(), o, c: ls.counted === 'counted' ? 1 : ls.counted === 'pending' ? 2 : 0, src: ls.source, s: Math.round(eff) };
  if (ls.filterReason) entry.r = ls.filterReason;
  ls.histRef = entry; hist.unshift(entry); if (hist.length > 300) hist.length = 300; saveHist(); drawHistIfOpen();
}
function pushHistory(id) { S.history.push(id); if (S.history.length > 60) S.history.shift(); }

/* ---------- V4 : Spotiroh IA (modèle de goûts sur l'appareil, js/v4/taste.js) ---------- */
let taste = new V4.T.TasteModel(loadJSON('spotiroh.taste', null));
const saveTaste = debounce(() => saveJSON('spotiroh.taste', taste.toJSON()), 1000);
let colikes = { at: 0, map: null };
async function loadColikes() {
  if (!sb || Date.now() - colikes.at < 10 * 60e3) return;
  colikes.at = Date.now();
  const { data } = await sb.from('likes').select('user_id,track_id').limit(5000);
  const m = new Map(); (data || []).forEach(r => { if (!m.has(r.track_id)) m.set(r.track_id, new Set()); m.get(r.track_id).add(r.user_id); });
  colikes.map = m;
}
function artistKeys(t) { const a = artistsOf(t); return a.length ? a.map(p => p.id) : ['n:' + norm(t.artist || 'Les Roh')]; }
function tasteCtx() {
  const names = new Map();
  S.tracks.forEach(t => { const a = artistsOf(t); if (a.length) a.forEach(p => names.set(p.id, p.username)); else names.set('n:' + norm(t.artist || 'Les Roh'), t.artist || 'Les Roh'); });
  const recent = []; const seen = new Set(); for (const h of hist) { if (!seen.has(h.id)) { seen.add(h.id); recent.push(h.id); } if (recent.length >= 30) break; }
  return {
    tracks: S.tracks.filter(t => t.audio_url).map(t => ({ id: t.id, title: t.title, artists: artistKeys(t), album: t.album_id || null, duration: t.duration, plays: t.plays, week: S.week.get(t.id) || 0, prevWeek: S.prevWeek.get(t.id) || 0, approvedAt: t.approved_at ? Date.parse(t.approved_at) : 0, genre: t.genre || null, f: t.features || null })),
    likes: S.likes, following: S.following, colikes: colikes.map || undefined, artistName: names, now: Date.now(), recent,
  };
}
const REASON_IC = { love: 'heartF', follow: 'bell', artist: 'user', colike: 'users', novelty: 'spark', vibe: 'wave', pop: 'fire', trend: 'up', fresh: 'disc', comeback: 'clock', vein: 'flow', pivot: 'flow', pick: 'spark' };
const whyChip = r => r ? `<span class="why k-${esc(r.kind)}">${I[REASON_IC[r.kind]] || I.spark}<span>${esc(r.text)}</span></span>` : '';
function aiFeedback(id, v) {
  const t = S.byId.get(id); if (!t) return;
  const prev = taste.t[id]?.fb || 0, nv = prev === v ? 0 : v;
  taste.feedback(id, nv); saveTaste();
  if (S.flow && nv) { S.flow.onOutcome(id, nv > 0 ? 'love' : 'nope'); reshapeFlow(); }
  if (nv === -1 && id === S.curId && !engine.paused && !S.radio) next();
  refreshAI();
  toast(nv === 1 ? 'Noté : plus de sons comme « ' + t.title + ' »' : nv === -1 ? 'Compris : on ne te propose plus « ' + t.title + ' »' : 'Retour annulé', { action: 'Annuler', fn: () => { taste.feedback(id, prev); saveTaste(); refreshAI(); } });
}
function artistLess(aid) {
  const name = tasteCtx().artistName.get(aid) || 'cet artiste';
  taste.artistFeedback(aid, -1); saveTaste(); refreshAI();
  toast('Moins de ' + name + ' dans tes propositions', { action: 'Annuler', fn: () => { taste.artistFeedback(aid, 0); saveTaste(); refreshAI(); } });
}
function aiCard(p, key) {
  const t = S.byId.get(p.id); if (!t) return '';
  const fb = taste.t[t.id]?.fb || 0;
  return `<div class="aic trk" data-tid="${esc(t.id)}">
    <button class="aic-art" data-play="${esc(t.id)}" data-ctx="${esc(key)}" aria-label="Lire ${esc(t.title)}">${art(t)}<span class="aic-play">${I.play}</span></button>
    <div class="aic-txt"><a href="#/track/${esc(t.id)}"><b>${esc(t.title)}</b></a><small>${esc(artistText(t))}</small>${whyChip(p.reason)}</div>
    <div class="aic-fb"><button class="ic sm ${fb === 1 ? 'on' : ''}" data-aifb="1" data-id="${esc(t.id)}" aria-pressed="${fb === 1}" aria-label="J'adore, plus comme ça" title="J'adore">${I.heartF}</button><button class="ic sm ${fb === -1 ? 'on nope' : ''}" data-aifb="-1" data-id="${esc(t.id)}" aria-pressed="${fb === -1}" aria-label="Pas pour moi" title="Pas pour moi">${I.x}</button></div>
  </div>`;
}
function aiMomentHtml(n = 6) {
  if (!S.tracks.length) return '';
  const picks = taste.recommend(tasteCtx(), n, { seed: V4.T.hash(new Date().toDateString() + ':' + Object.keys(taste.t).length + ':' + aiBump) });
  taste.markSeen(picks.map(p => p.id)); saveTaste();
  ctx('ai-moment', picks.map(p => p.id));
  return `<div class="aigrid">${picks.map(p => aiCard(p, 'ai-moment')).join('')}</div>`;
}
function aiMixesHtml() {
  const mixes = taste.mixes(tasteCtx());
  if (!mixes.length) return '';
  return `<div class="shelf">${mixes.map(m => { const ids = m.picks.map(p => p.id); ctx('aimix-' + m.key, ids); const cov = ids.slice(0, 4).map(id => S.byId.get(id)?.cover_url).filter(Boolean);
    return `<div class="card aimix h-${esc(m.hue)}"><a href="#/ia/${esc(m.key)}" style="display:block"><div class="art aimix-art">${cov.map(c => `<img src="${esc(c)}" alt="" loading="lazy">`).join('')}<span class="aimix-badge">${I.spark}IA</span></div><b>${esc(m.title)}</b><span>${esc(m.subtitle)}</span></a><button class="fab" data-playall="aimix-${esc(m.key)}" aria-label="Lire ${esc(m.title)}">${I.play}</button></div>`; }).join('')}</div>`;
}
function refreshAI() {
  document.querySelectorAll('[data-aiblock]').forEach(el => { const f = AI_BLOCKS[el.dataset.aiblock]; if (f) el.innerHTML = f(); });
  markPlaying();
}
const AI_BLOCKS = { moment: () => aiMomentHtml(6), momentBig: () => aiMomentHtml(9), mixes: aiMixesHtml, artists: () => aiArtistsHtml(), albums: () => aiAlbumsHtml(), dna: () => aiDnaHtml() };
function aiArtistsHtml() {
  const c = tasteCtx(), list = taste.artists(c, 8);
  const byId = new Map(); S.tracks.forEach(t => artistsOf(t).forEach(p => byId.set(p.id, p)));
  const items = list.map(r => { const p = byId.get(r.id); return p ? `<div class="card acard aiart"><a href="#/u/${esc(p.id)}" style="display:block">${avatar(p, 132)}<b>${esc(p.username)}${cert(p, 15)}</b><span>${esc(r.reason.text)}</span></a><button class="ic sm aiart-less" data-ailess="${esc(p.id)}" aria-label="Moins de ${esc(p.username)}" title="Moins de cet artiste">${I.x}</button></div>` : ''; }).join('');
  return items ? `<div class="shelf">${items}</div>` : '<div class="empty">Écoute quelques sons et l\'IA te proposera des artistes.</div>';
}
function aiAlbumsHtml() {
  const m = new Map(); S.albums.forEach(a => m.set(a.id, albumTracks(a.id).map(t => t.id)));
  const list = taste.albums(tasteCtx(), m, 6);
  if (!list.length) return '<div class="empty">Pas encore d\'album sur Spotiroh.</div>';
  return `<div class="shelf">${list.map(r => { const a = S.albumById.get(r.id); if (!a) return ''; const tr = albumTracks(a.id); ctx('alb-' + a.id, tr.map(t => t.id)); const cov = a.cover_url || tr[0]?.cover_url; return `<div class="card"><a href="#/album/${esc(a.id)}" style="display:block">${cov ? `<img class="art" src="${esc(cov)}" alt="" loading="lazy">` : `<div class="art ph">${esc(a.title[0])}</div>`}<b>${esc(a.title)}</b><span>${esc(r.reason.text)}</span></a><button class="fab" data-playall="alb-${esc(a.id)}" aria-label="Lire ${esc(a.title)}">${I.play}</button></div>`; }).join('')}</div>`;
}
function aiDnaHtml() {
  const p = taste.profile(tasteCtx());
  const meter = (label, v, lo, hi) => `<div class="dna-m"><span>${label}</span><span class="dna-bar"><i style="width:${Math.max(3, Math.min(100, v))}%"></i></span><small>${lo}<b>${hi}</b></small></div>`;
  return `<div class="dna">
    <div class="dna-stats"><div><b>${p.complete}</b><small>écoutés en entier</small></div><div><b>${p.skipRate}%</b><small>passés</small></div><div><b>${p.explored}%</b><small>du catalogue exploré</small></div><div><b>${p.loved + p.likes}</b><small>coups de cœur</small></div></div>
    ${p.topArtists.length ? `<div class="dna-art"><small>Ton noyau dur</small>${p.topArtists.map(a => `<span class="dna-chip"><b>${esc(a.name)}</b><i style="--v:${a.v}%"></i></span>`).join('')}</div>` : '<p class="muted">Ton ADN se dessine au fil des écoutes : termine, passe, like… l\'IA apprend de tout.</p>'}
    ${p.energy != null ? meter('Énergie de tes favoris', p.energy, 'Calme', 'Intense') : ''}
    ${meter('Goût de la découverte', p.discovery, 'Valeurs sûres', 'Aventure')}
  </div>`;
}
// curseurs Découverte / Énergie (partagés par l'IA et le Flux Continu)
function aiControlsHtml() {
  const d = Math.round(taste.prefs.disc * 100), e = taste.prefs.energy;
  return `<div class="aictl">
    <label class="aisl"><span>${I.spark} Découverte <b id="discV">${d < 25 ? 'Valeurs sûres' : d < 60 ? 'Équilibré' : 'Aventure'}</b></span><input type="range" min="0" max="100" value="${d}" data-aidisc aria-label="Dosage de découverte"><small><span>Valeurs sûres</span><span>Aventure</span></small></label>
    <label class="aisl"><span>${I.wave} Énergie <b id="enV">${e == null ? 'Auto' : e < -0.3 ? 'Calme' : e > 0.3 ? 'Intense' : 'Posé'}</b></span><input type="range" min="-100" max="100" value="${e == null ? 0 : Math.round(e * 100)}" data-aienergy aria-label="Énergie" ${e == null ? 'data-auto="1"' : ''}><small><span>Calme</span><button type="button" class="link" data-aienergyauto>${e == null ? 'auto ✓' : 'auto'}</button><span>Intense</span></small></label>
  </div>`;
}

/* ---------- V4 : Flux Continu (« Endless Taste Radio ») ---------- */
function flowExclude() { const n = Math.max(3, Math.floor(S.tracks.length * 0.6)); return S.queue.slice(-n); }
function startFlow(seed) {
  if (!S.tracks.length) return;
  if (S.radio) radioStop(true);
  const seedIds = (seed ? [seed] : []).filter(id => S.byId.has(id));
  const flow = new V4.T.FlowSession(taste, { seed: seedIds });
  const picks = flow.next(tasteCtx(), seedIds.length ? 4 : 5, seedIds);
  if (!picks.length && !seedIds.length) { toast('Pas assez de sons pour lancer le flux'); return; }
  S.flowOff = null; S.flow = flow; S.flowWhy = new Map(picks.map(p => [p.id, p.reason]));
  const ids = [...seedIds, ...picks.map(p => p.id)];
  S.shuffle = false; if (S.repeat !== 'off') S.repeat = 'off';
  S.queue = ids; S.queueOrig = null; S.qi = 0; S.upNext = []; S.ctxKey = 'flux';
  document.documentElement.classList.add('flowing');
  // lancé depuis le son en cours : il continue sans coupure, seule la suite change
  if (seedIds[0] && seedIds[0] === S.curId && engine.track && engine.track.id === S.curId) {
    engine.invalidateNext(); if (engine.paused) engine.play();
    renderQueue(); renderSidePanel();
  } else playTrack(ids[0], { source: 'flux' });
  toast('Flux Continu lancé : il s\'adapte à chacune de tes réactions');
  refreshFlowUI();
}
function refillFlow() {
  if (!S.flow) return;
  const left = S.queue.length - S.qi - 1; if (left >= 3) return;
  const picks = S.flow.next(tasteCtx(), 4 - left, flowExclude());
  if (!picks.length) return;
  picks.forEach(p => S.flowWhy.set(p.id, p.reason));
  S.queue.push(...picks.map(p => p.id));
  if (left === 0) engine.invalidateNext();
  if (S.queue.length > 400) { const cut = S.queue.length - 300; S.queue.splice(0, cut); S.qi -= cut; }
}
// après un skip rapide, un « pas pour moi » ou un changement de cap : la suite est recalculée tout de suite
function reshapeFlow() {
  if (!S.flow) return;
  S.queue = S.queue.slice(0, S.qi + 1); engine.invalidateNext(); refillFlow();
  renderQueue(); renderSidePanel(); refreshFlowUI();
}
function steerFlow(k) {
  if (!S.flow) { startFlow(S.curId); if (!S.flow) return; }
  S.flow.steer(k); reshapeFlow();
  toast({ calm: 'Cap : plus calme', energy: 'Cap : plus d\'énergie', discover: 'Cap : plus de découvertes', safe: 'Cap : valeurs sûres', reset: 'Flux remis à zéro' }[k]);
}
function pauseFlow() { if (!S.flow) return; S.flowOff = S.flow; S.flow = null; document.documentElement.classList.remove('flowing'); toast('Flux Continu en pause : la file actuelle continue'); refreshFlowUI(); }
function resumeFlow() { if (!S.flowOff) { startFlow(S.curId); return; } S.flow = S.flowOff; S.flowOff = null; S.ctxKey = 'flux'; document.documentElement.classList.add('flowing'); reshapeFlow(); toast('Flux Continu relancé'); }
function stopFlow() { if (!S.flow && !S.flowOff) return; S.flow = null; S.flowOff = null; document.documentElement.classList.remove('flowing'); refreshFlowUI(); }
function refreshFlowUI() {
  const chip = $('flowChip');
  if (chip) { chip.hidden = !S.flow; chip.querySelector('span').textContent = S.flow ? S.flow.status() : ''; }
  const box = $('fluxLive'); if (box) box.innerHTML = fluxLiveHtml();
  document.querySelectorAll('[data-fluxlbl]').forEach(el => { el.textContent = S.flow ? 'Ouvrir le Flux en cours' : S.flowOff ? 'Relancer le Flux Continu' : 'Lancer le Flux Continu'; });
}
function flowMenu(anchor) {
  openMenu(anchor, [
    { label: S.flow ? S.flow.status() : 'Flux en pause', icon: I.flow, fn: () => location.hash = '#/flux' },
    '-',
    { label: 'Plus calme', icon: I.wave, fn: () => steerFlow('calm') },
    { label: 'Plus d\'énergie', icon: I.fire, fn: () => steerFlow('energy') },
    { label: 'Plus de découvertes', icon: I.spark, fn: () => steerFlow('discover') },
    { label: 'Valeurs sûres', icon: I.heartF, fn: () => steerFlow('safe') },
    '-',
    { label: 'Mettre le flux en pause', icon: I.pause, fn: pauseFlow },
  ]);
}

/* ---------- V4 : reprise instantanée (le lecteur revient là où tu l'avais laissé) ---------- */
function saveResume() {
  if (S.bt || S.radio || !S.curId) return;
  saveJSON('spotiroh.resume', { id: S.curId, pos: Math.floor(engine.currentTime || 0), queue: S.queue.slice(Math.max(0, S.qi - 50), S.qi + 150), qi: Math.min(S.qi, 50), ctxKey: S.ctxKey || null, flux: !!S.flow, at: Date.now() });
}
const saveResumeSoon = debounce(saveResume, 4000);
function readResume() { const r = loadJSON('spotiroh.resume', null); return r && S.byId.has(r.id) && Date.now() - r.at < 21 * 864e5 ? r : null; }
// au démarrage : le dernier son est prêt (en pause) dans le lecteur, un appui sur ▶ et c'est reparti
function restoreResume() {
  if (S.curId) return;
  const r = readResume(); if (!r) return;
  const q = (r.queue || []).filter(id => S.byId.has(id));
  S.queue = q.length ? q : [r.id]; S.qi = Math.max(0, S.queue.indexOf(r.id)); S.ctxKey = r.ctxKey; S.queueOrig = null;
  const t = S.byId.get(r.id); S.curId = r.id;
  engine.load(engineTrack(t), { autoplay: false, offset: r.pos > 5 && t.duration && r.pos < t.duration - 5 ? r.pos : 0 });
  beginListen(t, 'app');
  updatePlayer(); media(t); renderSidePanel(); applyTint();
  document.title = t.title + ' · Spotiroh';
}
addEventListener('pagehide', saveResume);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveResume(); });

/* ---------- carte à partager en story ---------- */
const loadImg = src => new Promise(ok => { if (!src) return ok(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src + (src.startsWith('http') && !src.includes(location.host) ? (src.includes('?') ? '&' : '?') + 'story=1' : ''); });
function rr(x, X, y, w, h, r) { x.beginPath(); x.moveTo(X + r, y); x.arcTo(X + w, y, X + w, y + h, r); x.arcTo(X + w, y + h, X, y + h, r); x.arcTo(X, y + h, X, y, r); x.arcTo(X, y, X + w, y, r); x.closePath(); }
function wrapText(x, text, maxW, maxLines) {
  const words = String(text).split(/\s+/), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
  return lines;
}
function drawBlurBg(x, img, W, H, tint) {
  x.fillStyle = tint || '#1a1214'; x.fillRect(0, 0, W, H);
  if (img) { const sm = document.createElement('canvas'); sm.width = 18; sm.height = 32; const sx = sm.getContext('2d'); const s = Math.max(18 / img.width, 32 / img.height); sx.drawImage(img, (18 - img.width * s) / 2, (32 - img.height * s) / 2, img.width * s, img.height * s); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.globalAlpha = .9; x.drawImage(sm, -60, -60, W + 120, H + 120); x.globalAlpha = 1; }
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(0,0,0,.15)'); g.addColorStop(.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,.8)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function drawLogo(x, W, H) {
  const bx = W / 2 - 150, by = H - 170;
  const g = x.createLinearGradient(bx, by, bx + 64, by + 64); g.addColorStop(0, '#ff5b2e'); g.addColorStop(.5, '#ff2e93'); g.addColorStop(1, '#7b2ff7');
  x.fillStyle = g; rr(x, bx, by, 64, 64, 18); x.fill();
  x.fillStyle = '#fff'; [[.45, 0], [.95, 1], [.65, 2], [.35, 3]].forEach(([h, i]) => { const bh = 40 * h; rr(x, bx + 14 + i * 10, by + 52 - bh, 6, bh, 3); x.fill(); });
  x.font = '800 54px Outfit, sans-serif'; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('spotiroh', bx + 84, by + 50);
  x.font = '500 30px Inter, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText(location.host || 'spotiroh.netlify.app', W / 2, H - 60);
}
async function storyTrack(t) {
  await Promise.all(['800 80px Outfit', '600 40px Inter', '500 30px Inter'].map(f => document.fonts?.load(f).catch(() => {})));
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const img = await loadImg(t.cover_url);
  drawBlurBg(x, img, W, H);
  const S0 = 760, cx = (W - S0) / 2, cy = 300;
  x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 80; x.shadowOffsetY = 30; rr(x, cx, cy, S0, S0, 40); x.fillStyle = '#222'; x.fill(); x.restore();
  x.save(); rr(x, cx, cy, S0, S0, 40); x.clip(); if (img) x.drawImage(img, cx, cy, S0, S0); else { const g = x.createLinearGradient(cx, cy, cx + S0, cy + S0); g.addColorStop(0, '#ff5b2e'); g.addColorStop(1, '#7b2ff7'); x.fillStyle = g; x.fillRect(cx, cy, S0, S0); } x.restore();
  x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '700 30px Inter, sans-serif';
  x.fillText((S.curId === t.id && !audio.paused ? 'J\'ÉCOUTE EN CE MOMENT' : 'À ÉCOUTER SUR SPOTIROH'), W / 2, 220);
  x.fillStyle = '#fff'; x.font = '800 88px Outfit, sans-serif';
  const lines = wrapText(x, t.title, W - 140, 2); lines.forEach((l, i) => x.fillText(l, W / 2, cy + S0 + 140 + i * 96));
  let y = cy + S0 + 140 + (lines.length - 1) * 96 + 70;
  x.font = '600 44px Inter, sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(artistText(t), W / 2, y);
  const aw = trackAwards(t)[0];
  if (aw) {
    y += 90; const di = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(discSvg(aw.color, 64).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')));
    x.font = '700 38px Inter, sans-serif'; const tw = x.measureText(aw.name).width, bw = tw + 120, bx = (W - bw) / 2;
    x.fillStyle = 'rgba(255,255,255,.14)'; rr(x, bx, y - 50, bw, 80, 40); x.fill();
    if (di) x.drawImage(di, bx + 18, y - 42, 64, 64);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.fillText(aw.name, bx + 96, y + 4); x.textAlign = 'center';
  } else if (t.plays) { y += 80; x.font = '600 34px Inter, sans-serif'; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText(num(t.plays) + ' écoutes', W / 2, y); }
  drawLogo(x, W, H);
  return c;
}
async function storyRewind(r, tops, yr) {
  await Promise.all(['800 80px Outfit', '600 40px Inter'].map(f => document.fonts?.load(f).catch(() => {})));
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff5b2e'); g.addColorStop(.5, '#ff2e93'); g.addColorStop(1, '#7b2ff7'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const v = x.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.fillStyle = '#fff';
  x.font = '800 40px Inter, sans-serif'; x.fillText('MON SPOTIROH REWIND ' + yr, W / 2, 200);
  x.font = '800 230px Outfit, sans-serif'; x.fillText(num(r.minutes), W / 2, 450);
  x.font = '600 46px Inter, sans-serif'; x.fillText('minutes écoutées', W / 2, 530);
  x.textAlign = 'left'; x.font = '800 44px Outfit, sans-serif'; x.fillText('Mon top', 120, 680);
  let y = 730;
  for (let i = 0; i < Math.min(5, tops.length); i++) {
    const t = tops[i].t, im = await loadImg(t.cover_url);
    x.fillStyle = 'rgba(255,255,255,.14)'; rr(x, 100, y, W - 200, 150, 28); x.fill();
    x.fillStyle = '#fff'; x.font = '800 60px Outfit, sans-serif'; x.fillText(String(i + 1), 135, y + 98);
    if (im) { x.save(); rr(x, 200, y + 20, 110, 110, 16); x.clip(); x.drawImage(im, 200, y + 20, 110, 110); x.restore(); }
    x.font = '700 42px Inter, sans-serif'; x.fillText(wrapText(x, t.title, 560, 1)[0], 340, y + 70);
    x.font = '500 32px Inter, sans-serif'; x.fillStyle = 'rgba(255,255,255,.75)'; x.fillText(wrapText(x, artistText(t), 560, 1)[0], 340, y + 115);
    y += 175;
  }
  drawLogo(x, W, H);
  return c;
}
async function shareStory(canvas, name, title) {
  const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png'));
  if (!blob) { toast('Image impossible à créer'); return; }
  const file = new File([blob], name + '.png', { type: 'image/png' }), url = URL.createObjectURL(blob);
  openModal(`<h2>Ta carte à partager</h2><p>Parfaite pour une story Insta, TikTok ou Snap.</p><img class="storyprev" src="${url}" alt="Aperçu de la carte"><div class="row" style="margin-top:14px">${navigator.canShare && navigator.canShare({ files: [file] }) ? `<button class="pill" data-sh>${I.share} Partager</button>` : ''}<a class="pill ${navigator.canShare && navigator.canShare({ files: [file] }) ? 'ghost' : ''}" href="${url}" download="${esc(name)}.png">${I.arrDown} Télécharger</a><button class="pill ghost" data-no>Fermer</button></div>`, b => {
    b.querySelector('[data-no]').onclick = () => closeModal();
    b.querySelector('[data-sh]')?.addEventListener('click', async () => { try { await navigator.share({ files: [file], title }); } catch (e) {} });
  });
}
async function storyFor(id) {
  const t = S.byId.get(id); if (!t) return;
  toast('Création de la carte…');
  try { shareStory(await storyTrack(t), 'spotiroh-' + slugify(t.title), t.title + ' — Spotiroh'); } catch (e) { toast('Image impossible à créer'); }
}

/* ---------- lecteur ---------- */
// aléatoire = vraie permutation de la file (pas de répétition, l'ordre affiché est l'ordre joué)
const shuffledWith = (list, first) => { const rest = V4.B.shuffle(list.filter(x => x !== first), Math.random); return first != null && list.includes(first) ? [first, ...rest] : rest; };
function setQueue(list, startId, key) {
  if (S.flow || S.flowOff) stopFlow();
  S.ctxKey = key || null; S.queueOrig = list.slice();
  S.queue = S.shuffle ? shuffledWith(list, startId) : list.slice();
  S.qi = Math.max(0, S.queue.indexOf(startId));
  engine.invalidateNext();
}
function setShuffle(on) {
  S.shuffle = on;
  const base = S.queueOrig || S.queue.slice();
  if (on) { S.queueOrig = base; S.queue = shuffledWith(base, S.curId); S.qi = S.queue.indexOf(S.curId); }
  else { S.queue = base.slice(); S.qi = S.queue.indexOf(S.curId); }
  if (S.qi < 0) S.qi = -1;
  engine.invalidateNext();
  toast(on ? 'Lecture aléatoire' : 'Lecture dans l\'ordre'); updateControls(); renderQueue(); renderSidePanel(); saveResumeSoon();
}
function playFrom(id, key) {
  const list = S.ctx.get(key) || S.tracks.map(t => t.id);
  setQueue(list.includes(id) ? list : [id, ...list], id, key);
  playTrack(id);
}
function playAll(key, shuffle) {
  const list = (S.ctx.get(key) || []).slice(); if (!list.length) return;
  if (shuffle) S.shuffle = true;
  const first = S.shuffle ? list[Math.floor(Math.random() * list.length)] : list[0];
  setQueue(list, first, key); playTrack(first); updateControls();
}
function playTrack(id, opt = {}) {
  const t = S.byId.get(id); if (!t) return;
  if (jamGuard('play', id)) return;
  if (S.bt) btQuit(true);
  if (!opt.radio && S.radio) radioStop(true);
  endListen(opt.how || 'switch');
  if (!opt.back && !opt.radio && S.curId && S.curId !== id) pushHistory(S.curId);
  S.curId = id;
  const swOk = navigator.serviceWorker && navigator.serviceWorker.controller;
  // son téléchargé sans service worker actif : on lit la copie locale (blob)
  if (offline.has(id) && !swOk) offlineSrc(t).then(u => { if (S.curId === id) engine.load({ ...engineTrack(t), src: u || t.audio_url }, { offset: opt.offset }); });
  else engine.load(engineTrack(t), { offset: opt.offset, autoplay: opt.autoplay !== false });
  beginListen(t, opt.radio ? 'radio' : S.flow ? 'flux' : 'app');
  refillFlow();
  afterTrackChange(t);
}
function afterTrackChange(t) {
  updatePlayer(); markPlaying(); applyTint(); renderQueue(); media(t); renderSidePanel(); refreshFlowUI();
  document.title = t.title + ' · Spotiroh';
  shareNowPlaying(t); saveResumeSoon(); jamPoke();
}
function next(auto) {
  if (S.bt) return;
  if (auto ? jamGuest() : jamGuard('next')) return;
  if (S.radio) { if (auto) radioTune(false); else toast('C\'est du direct : la radio choisit le prochain son'); return; }
  if (auto && S.repeat === 'one' && S.curId) { playTrack(S.curId, { how: 'ended', back: true }); return; }
  const how = auto ? 'ended' : 'skip';
  // Flux Continu : la réaction au son qu'on quitte décide de la suite AVANT de la choisir
  if (S.flow) { endListen(how); if (S.flowPivot) { S.flowPivot = false; reshapeFlow(); } else refillFlow(); }
  if (S.upNext.length) { playTrack(S.upNext.shift(), { how }); return; }
  if (!S.queue.length) return;
  if (S.qi + 1 < S.queue.length) S.qi++;
  else if (S.repeat === 'all' || !auto) S.qi = 0;
  else { endListen('ended'); engine.pause(); engine.seek(0); return; }
  playTrack(S.queue[S.qi], { how });
}
function prev(force) {
  if (S.bt) return;
  if (jamGuard('prev')) return;
  if (S.radio) { toast('En direct : pas de retour en arrière'); return; }
  if (!force && engine.currentTime > 3) { engine.seek(0); return; }
  if (S.qi > 0 && S.queue[S.qi] === S.curId) { S.qi--; playTrack(S.queue[S.qi], { back: true, how: 'skip' }); return; }
  if (S.history.length) { const id = S.history.pop(); const k = S.queue.indexOf(id); if (k >= 0) S.qi = k; playTrack(id, { back: true, how: 'skip' }); return; }
  if (S.repeat === 'all' && S.queue.length > 1) { S.qi = S.queue.length - 1; playTrack(S.queue[S.qi], { back: true, how: 'skip' }); return; }
  engine.seek(0);
}
function toggle() {
  if (jamGuard('toggle')) return;
  if (S.bt) { engine.toggle(); return; } // pendant le Blind Test : pause de l'extrait (le chrono s'arrête aussi)
  if (!S.curId) { const r = readResume(); if (r) { restoreResume(); engine.play(); return; } if (S.tracks[0]) playFrom(S.tracks[0].id, 'all'); return; }
  if (S.radio && engine.paused) { radioTune(true); return; } // la radio reprend en direct, pas là où on l'a laissée
  engine.toggle();
}
function addNext(id, last) {
  if (jamGuard('add', id)) return;
  if (last) S.upNext.push(id); else S.upNext.unshift(id);
  engine.invalidateNext(); renderQueue(); renderSidePanel();
  toast(last ? 'Ajouté à la file d\'attente' : 'Lu juste après', { action: 'Annuler', fn: () => { const k = last ? S.upNext.lastIndexOf(id) : S.upNext.indexOf(id); if (k >= 0) S.upNext.splice(k, 1); engine.invalidateNext(); renderQueue(); } });
}

/* ---------- radio 24h/24 : tout le monde entend le même son au même moment ---------- */
const RADIO_EPOCH = Date.UTC(2026, 0, 1);
let radioPlanCache = null, radioCount = 0;
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function radioPool() {
  const ex = new Set(S.radioCfg?.exclude || []);
  return S.tracks.filter(t => !ex.has(t.id) && t.audio_url).sort((a, b) => a.id < b.id ? -1 : 1);
}
function radioOrder(n, pool) {
  const r = mulberry(n * 7919 + 1234), a = pool.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function radioPlan() {
  const pool = radioPool(), key = pool.map(t => t.id + ':' + (t.duration || 180)).join();
  if (radioPlanCache && radioPlanCache.key === key) return radioPlanCache;
  return (radioPlanCache = { key, pool, len: pool.reduce((x, t) => x + (t.duration || 180), 0) * 1000 });
}
// ce qui passe à l'antenne à l'instant ms, et les suivants
function radioAt(ms, count = 1) {
  const P = radioPlan(); if (!P.pool.length || !P.len) return [];
  const el = ms - RADIO_EPOCH; let n = Math.floor(el / P.len), off = el - n * P.len, order = radioOrder(n, P.pool), i = 0;
  while (off >= (order[i].duration || 180) * 1000) { off -= (order[i].duration || 180) * 1000; i++; }
  const out = []; let start = ms - off;
  while (out.length < count) {
    const t = order[i]; out.push({ t, n, i, start, offset: (ms - start) / 1000 });
    start += (t.duration || 180) * 1000; i++;
    if (i >= order.length) { n++; i = 0; order = radioOrder(n, P.pool); }
  }
  return out;
}
const radioOn = () => S.radioCfg?.enabled !== false;
function radioStart() {
  if (!radioOn() && !S.isAdmin) { toast('La radio est en pause pour le moment'); return; }
  if (!S.tracks.length) return;
  S.radio = true; S.upNext = []; radioCount = 0;
  document.documentElement.classList.add('radio');
  radioTune(true);
}
function radioStop(silent) {
  S.radio = false; S.radioItem = null; stopVoice();
  document.documentElement.classList.remove('radio');
  if (!silent) { audio.pause(); toast('Radio coupée'); }
  updatePlayer(); if (location.hash.startsWith('#/radio')) route();
}
function radioToggle() { S.radio && !audio.paused ? radioStop() : radioStart(); }
function radioTune(first) {
  let [it, nx] = radioAt(Date.now(), 2);
  if (!it) return;
  // le son précédent était un peu plus court qu'annoncé : on n'le rejoue pas, on passe au suivant depuis le début
  if (!first && S.radioItem && S.radioItem.t.id === it.t.id && S.radioItem.start === it.start) it = { ...nx, offset: 0 };
  S.radioItem = it; S.queue = [it.t.id]; S.qi = 0;
  playTrack(it.t.id, { radio: true, offset: it.offset });
  radioVoice(it, first);
  if (location.hash.startsWith('#/radio')) drawRadioLive();
}
/* l'animateur : jingle importé par l'admin, sinon voix de synthèse */
let jingle = null;
function duck(on) { engine.duck(on); }
function stopVoice() { try { speechSynthesis.cancel(); } catch (e) {} if (jingle) { jingle.pause(); jingle = null; } duck(false); }
function frVoice() { try { const v = speechSynthesis.getVoices(); return v.find(x => /^fr(-|_)FR/i.test(x.lang) && /google|thomas|amelie|audrey|denise|henri/i.test(x.name)) || v.find(x => /^fr/i.test(x.lang)) || null; } catch (e) { return null; } }
/* annonces intégrées (dossier radio/) + celles importées dans le panel admin */
let builtinJingles = [];
fetch('radio/jingles.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(d => { builtinJingles = ((d && d.jingles) || []).map(j => ({ url: 'radio/' + j.file, name: j.name, when: j.when, builtin: true })); }).catch(() => {});
const isNight = () => { const h = new Date().getHours(); return h >= 22 || h < 6; };
let jingleBag = [], lastJingle = null;
// sac mélangé : chaque annonce passe une fois avant qu'une autre repasse, jamais deux fois de suite
function pickJingle(list) {
  const ok = list.filter(j => j.when !== 'night' || isNight());
  if (!ok.length) return null;
  jingleBag = jingleBag.filter(u => ok.some(j => j.url === u));
  if (!jingleBag.length) { jingleBag = ok.map(j => j.url).sort(() => Math.random() - .5); if (jingleBag.length > 1 && jingleBag[0] === lastJingle) jingleBag.push(jingleBag.shift()); }
  lastJingle = jingleBag.shift();
  return ok.find(j => j.url === lastJingle);
}
function radioVoice(it, first) {
  const C = S.radioCfg || {}; if (audio.muted) return;
  if (!first && it.offset > 4) return;
  radioCount++;
  const name = C.name || 'Spotiroh Radio', js = (C.builtin === false ? [] : builtinJingles).concat(C.jingles || []);
  const every = Math.max(1, Number(C.every) || 3);
  const slot = Math.floor(radioCount / every);
  if (js.length && (first || (radioCount % every === 0 && (C.announce === false || slot % 2 === 0)))) {
    const j = pickJingle(js); if (!j) return;
    jingle = new Audio(j.url); jingle.volume = engine.muted ? 0 : V4.AE.volCurve(engine.vol);
    duck(true); jingle.onended = jingle.onerror = () => { jingle = null; duck(false); };
    setTimeout(() => jingle && jingle.play().catch(() => duck(false)), first ? 300 : 900);
    return;
  }
  if (C.announce === false || !('speechSynthesis' in window)) return;
  const who = artistText(it.t);
  const lines = first
    ? [`Bienvenue sur ${name} ! En ce moment : ${it.t.title}, de ${who}.`, `Vous êtes bien sur ${name}. On écoute ${it.t.title}, de ${who}.`]
    : [`${name}. Voici ${it.t.title}, de ${who}.`, `Tout de suite, ${who}, avec ${it.t.title}.`, `Vous écoutez ${name}, la radio des Roh. ${it.t.title}, par ${who}.`, `On enchaîne avec ${it.t.title}. C'est ${who}, sur ${name}.`];
  if (!first && radioCount % every !== 0) return;
  const u = new SpeechSynthesisUtterance(lines[Math.floor(Math.random() * lines.length)]);
  u.lang = 'fr-FR'; const v = frVoice(); if (v) u.voice = v; u.rate = 1.04; u.pitch = 1.02;
  u.onend = u.onerror = () => duck(false);
  setTimeout(() => { duck(true); try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { duck(false); } }, first ? 400 : 1200);
}
try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => {}; } catch (e) {}
const hhmm = ms => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
function drawRadioLive() {
  const box = $('radioLive'); if (!box) return;
  const list = radioAt(Date.now(), 7), it = list[0]; if (!it) return;
  const live = S.radio && !audio.paused, d = it.t.duration || 180;
  if (box.dataset.tid !== it.t.id || box.dataset.live !== String(live)) {
    box.dataset.tid = it.t.id; box.dataset.live = String(live);
    box.innerHTML = `<div class="rl-bg" style="background-image:url('${esc(it.t.cover_url || '')}')"></div>
      <div class="rl-in">${art(it.t)}<div class="rl-txt"><span class="onair"><i></i>EN DIRECT</span><small>${esc(S.radioCfg?.name || 'Spotiroh Radio')}</small><h2>${esc(it.t.title)}${awardMini(it.t)}</h2><p>${artistLinks(it.t)}</p>
        <div class="rl-bar"><span id="rlCur"></span><span class="meter big"><i id="rlProg"></i></span><span>${fmt(d)}</span></div>
        <div class="row"><button class="bigplay" data-radio aria-label="${live ? 'Couper la radio' : 'Écouter la radio en direct'}">${live ? I.pause : I.play}</button><span class="muted rl-hint">${live ? 'Tu écoutes en direct' : 'Rejoins le direct : tout le monde entend la même chose'}</span>${radioOn() ? '' : '<span class="status rejected">Radio en pause (visible par les admins)</span>'}</div></div></div>`;
    const nx = $('radioNext');
    if (nx) nx.innerHTML = list.slice(1).map(x => `<li class="trk" data-tid="${esc(x.t.id)}"><span class="rtime">${hhmm(x.start)}</span>${art(x.t)}<div class="t"><b>${esc(x.t.title)}${awardMini(x.t)}</b><span>${esc(artistText(x.t))}</span></div><span class="d">${fmt(x.t.duration)}</span></li>`).join('');
  }
  const el = Math.min(d, it.offset);
  const c = $('rlCur'), pg = $('rlProg'); if (c) c.textContent = fmt(el); if (pg) pg.style.width = (el / d * 100) + '%';
}
async function vRadio() {
  if (!S.loaded) return '';
  if (!radioOn() && !S.isAdmin) return '<section class="band"><div class="empty">La radio est en pause pour le moment. Elle revient vite !</div></section>';
  onMount(() => { drawRadioLive(); const iv = setInterval(drawRadioLive, 1000); cleanup.push(() => clearInterval(iv)); });
  return `<section class="band"><div class="radiolive" id="radioLive"></div></section>
    <section class="band"><div class="hd"><h2>À suivre à l'antenne</h2>${S.isAdmin ? `<a class="chip" href="#/admin/radio">${I.edit} Régler la radio</a>` : ''}</div><ol class="list" id="radioNext"></ol>
    <p class="muted" style="font-size:13px;margin-top:14px">La radio tourne 24h/24 avec ${radioPool().length} sons de Spotiroh. Les écoutes à la radio comptent dans le Top.</p></section>`;
}
function updateControls() {
  const on = !engine.paused;
  document.documentElement.classList.toggle('playing', on);
  [$('pp'), $('nPP')].forEach(b => { b.innerHTML = on ? I.pause : I.play; b.setAttribute('aria-label', on ? 'Pause' : 'Lecture'); });
  [$('shuf'), $('nShuf')].forEach(b => { b.innerHTML = I.shuf; b.classList.toggle('on', S.shuffle); b.setAttribute('aria-pressed', S.shuffle); });
  [$('rep'), $('nRep')].forEach(b => { b.innerHTML = S.repeat === 'one' ? I.rep1 : I.rep; b.classList.toggle('on', S.repeat !== 'off'); b.setAttribute('aria-label', S.repeat === 'off' ? 'Répéter' : S.repeat === 'all' ? 'Répéter tout (activé)' : 'Répéter ce son (activé)'); });
  $('np').classList.toggle('playing', on);
  document.querySelectorAll('[data-playall]').forEach(b => { const k = b.dataset.playall; const inCtx = S.curId && S.ctxKey === k && (S.ctx.get(k) || []).includes(S.curId); b.innerHTML = inCtx && on ? I.pause : I.play; });
  markPlaying(); drawPip();
}
function updatePlayer() {
  const t = S.bt ? null : cur();
  const img = S.bt ? 'icons/icon-512.png' : t && t.cover_url ? t.cover_url : (featured()?.cover_url || 'icons/icon-512.png');
  $('pArt').src = img; $('npArt').src = img; $('npBg').style.backgroundImage = `url("${img.replace(/"/g, '%22')}")`;
  if (!$('np').hidden && !S.bt) { loadLyrics(); renderAbout(); }
  $('pTitle').textContent = S.bt ? 'Blind Test' : t ? t.title : 'Rien en lecture';
  $('pArtist').innerHTML = S.bt ? 'Devine le son…' : t ? (S.radio ? '<span class="onair sm"><i></i>Direct</span> ' : '') + esc(artistText(t)) : 'Choisis un son';
  $('npKicker').textContent = S.radio ? (S.radioCfg?.name || 'Spotiroh Radio') + ' · en direct' : S.flow ? 'Flux Continu' : 'En lecture';
  $('npTitle').textContent = t ? t.title : ''; $('npArtist').innerHTML = t ? artistLinks(t) : '';
  $('player').classList.toggle('idle', !t && !S.bt);
  const liked = t && S.likes.has(t.id);
  [$('likeP'), $('npLike')].forEach(b => { b.innerHTML = liked ? I.heartF : I.heart; b.classList.toggle('on', !!liked); b.setAttribute('aria-pressed', !!liked); if (t) b.dataset.like = t.id; else delete b.dataset.like; });
  updateControls(); paintProgress(engine.currentTime, engine.duration || t?.duration || 0, true);
  drawFocus();
}

/* ---------- file d'attente : réordonnable, avec temps restant et historique ---------- */
let qTab = 'queue';
const upcomingIds = () => S.queue.slice(S.qi + 1).concat(S.repeat === 'all' ? S.queue.slice(0, Math.max(0, S.qi)) : []);
function renderQueue() {
  jamPoke();
  const q = $('queue'); if (q.hidden) return;
  if (S.bt) { q.innerHTML = `<div class="hd"><h2>File d'attente</h2><button class="ic" data-qclose aria-label="Fermer">${I.x}</button></div><p class="muted">Pendant le Blind Test, la file reste secrète 🤫</p>`; return; }
  const t = cur(), up = upcomingIds().slice(0, 60);
  const secs = [...S.upNext, ...up].reduce((a, id) => a + (S.byId.get(id)?.duration || 0), 0) + Math.max(0, (engine.duration || 0) - engine.currentTime);
  const why = id => S.flow && S.flowWhy.get(id) ? whyChip(S.flowWhy.get(id)) : '';
  const it = (id, i, kind) => { const x = S.byId.get(id); if (!x) return ''; return `<li class="trk" data-tid="${esc(id)}" data-qk="${kind}" data-qi="${i}"><span class="n" data-n="${i + 1}">${kind === 'cur' ? '' : i + 1}</span>${art(x)}<button class="t" data-qplay="${kind}:${i}"><b>${esc(x.title)}</b><span>${esc(artistText(x))}</span>${why(id)}</button><span class="d">${x.duration ? fmt(x.duration) : ''}</span>${kind !== 'cur' ? `<button class="ic sm" data-qdel="${kind}:${i}" aria-label="Retirer ${esc(x.title)} de la file">${I.x}</button>` : ''}</li>`; };
  const tabs = `<div class="qtabs seg"><button data-qtab="queue" class="${qTab === 'queue' ? 'on' : ''}">File</button><button data-qtab="hist" class="${qTab === 'hist' ? 'on' : ''}">Historique</button></div>`;
  if (qTab === 'hist') { q.innerHTML = `<div class="hd"><h2>Historique</h2><button class="ic" data-qclose aria-label="Fermer">${I.x}</button></div>${tabs}${histHtml()}`; markPlaying(); return; }
  q.innerHTML = `<div class="hd"><h2>File d'attente</h2><button class="ic" data-qclose aria-label="Fermer">${I.x}</button></div>${tabs}
    ${S.flow ? `<div class="qflow">${I.flow}<span><b>Flux Continu actif</b><small>${esc(S.flow.status())} · la suite s'adapte à tes réactions</small></span><button class="chip" data-flowmenu>Orienter</button></div>` : ''}
    <small class="qlab">En cours${secs > 60 ? ` · encore ${Math.round(secs / 60)} min de musique` : ''}</small>${t ? `<ol class="list">${it(t.id, 0, 'cur')}</ol>` : '<p class="muted">Rien en lecture.</p>'}
    ${S.upNext.length ? `<div class="row qlab" style="justify-content:space-between"><small>Dans ta file</small><button class="chip" data-qclear>Vider</button></div><ol class="list sortable" data-sort="queue-up">${S.upNext.map((id, i) => it(id, i, 'up')).join('')}</ol>` : ''}
    ${up.length ? `<small class="qlab">À suivre${S.shuffle ? ' · aléatoire' : ''}${S.repeat === 'all' ? ' · en boucle' : ''}</small><ol class="list sortable" data-sort="queue-next">${up.map((id, i) => it(id, i, 'next')).join('')}</ol>` : `<p class="muted qlab">${S.flow ? 'Le flux prépare la suite…' : 'Plus rien après ce son. Lance le Flux Continu pour ne jamais t\'arrêter.'}</p>${S.flow ? '' : `<button class="pill sm" data-flux="${esc(S.curId || '')}">${I.flow} Lancer le Flux Continu</button>`}`}
    <p class="muted qhint">Astuce : fais glisser un son pour changer l'ordre.</p>`;
  markPlaying();
}
const OUT_LAB = { complete: 'Écouté en entier', partial: 'Écouté en partie', skip: 'Passé', quickskip: 'Passé vite' };
function histHtml() {
  if (!hist.length) return '<div class="empty">Ton historique apparaîtra ici : ce que tu as écouté, terminé ou passé.</div>';
  const day = at => { const d = new Date(at), t0 = new Date(); t0.setHours(0, 0, 0, 0); const k = Math.floor((t0 - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return k <= 0 ? 'Aujourd\'hui' : k === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); };
  let last = '', out = '';
  ctx('hist', [...new Set(hist.map(h => h.id))].filter(id => S.byId.has(id)));
  hist.slice(0, 120).forEach(h => {
    const x = S.byId.get(h.id); if (!x) return;
    const d = day(h.at); if (d !== last) { out += (last ? '</ol>' : '') + `<small class="qlab">${esc(d)}</small><ol class="list hist">`; last = d; }
    const badge = h.c === 1 ? '<span class="hb ok" title="Écoute validée : elle compte dans le Top">Comptée</span>' : h.c === 2 ? '<span class="hb">En cours</span>' : h.r ? `<span class="hb no" title="${esc(V4.G.REASON_TEXT[h.r] || 'Non comptée')}">Non comptée</span>` : '';
    out += `<li class="trk" data-tid="${esc(h.id)}"><span class="n hn">${new Date(h.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>${art(x)}<button class="t" data-play="${esc(h.id)}" data-ctx="hist"><b>${esc(x.title)}</b><span>${esc(artistText(x))} · <i class="ho o-${h.o}">${OUT_LAB[h.o] || ''}</i>${h.src === 'flux' ? ' · Flux' : h.src === 'radio' ? ' · Radio' : ''}</span></button>${badge}</li>`;
  });
  return out + '</ol><div class="row" style="margin-top:14px"><button class="chip" data-histclear>Effacer l\'historique</button></div>';
}
function drawHistIfOpen() { if (!$('queue').hidden && qTab === 'hist') renderQueue(); }

/* ---------- Media Session : contrôles du téléphone, du casque et de l'écran verrouillé ---------- */
const MS = 'mediaSession' in navigator ? navigator.mediaSession : null;
function media(t) {
  if (!MS) return;
  try {
    if (S.bt) { MS.metadata = new MediaMetadata({ title: 'Blind Test Spotiroh', artist: 'Devine le son…', album: 'Spotiroh', artwork: [{ src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }] }); return; }
    if (!t) { MS.metadata = null; return; }
    MS.metadata = new MediaMetadata({ title: t.title, artist: artistText(t), album: (S.albumById.get(t.album_id) || {}).title || (S.radio ? (S.radioCfg?.name || 'Spotiroh Radio') : 'Spotiroh'), artwork: t.cover_url ? [96, 256, 512].map(s => ({ src: new URL(t.cover_url, location.href).href, sizes: s + 'x' + s, type: 'image/jpeg' })) : [] });
  } catch (e) { /* navigateur sans MediaMetadata */ }
  updateMediaState();
}
function updateMediaState() { if (!MS) return; try { MS.playbackState = !S.curId ? 'none' : engine.paused ? 'paused' : 'playing'; } catch (e) {} }
let posAt = 0;
function updatePositionState(c, d, force) {
  if (!MS || !MS.setPositionState) return;
  const now = performance.now(); if (!force && now - posAt < 1000) return; posAt = now;
  try { if (S.radio || S.bt || !d || !isFinite(d)) MS.setPositionState(); else MS.setPositionState({ duration: d, playbackRate: 1, position: Math.max(0, Math.min(c, d)) }); } catch (e) {}
}
if (MS) {
  const live = () => S.radio || S.bt;
  [['play', () => { if (engine.paused) toggle(); }], ['pause', () => { if (!engine.paused) engine.pause(); }], ['stop', () => { engine.pause(); engine.seek(0); }],
   ['previoustrack', () => prev()], ['nexttrack', () => next()],
   ['seekbackward', d => { if (!live()) engine.seek(engine.currentTime - (d.seekOffset || 10)); }],
   ['seekforward', d => { if (!live()) engine.seek(engine.currentTime + (d.seekOffset || 10)); }],
   ['seekto', d => { if (!live() && d.seekTime != null) engine.seek(d.seekTime); }]].forEach(([a, f]) => { try { MS.setActionHandler(a, f); } catch (e) {} });
}

/* ---------- progression fluide (60 i/s) et événements du moteur ---------- */
let seekDrag = false, lastSec = -1, lastVal = -1, rafOn = false;
function paintProgress(c, d, force) {
  if (!seekDrag) {
    const v = d ? Math.round(Math.min(1, c / d) * 1000) : 0;
    if (v !== lastVal || force) { lastVal = v; ['seek', 'nSeek'].forEach(k => { const r = $(k); r.value = v; r.style.setProperty('--p', v / 10 + '%'); }); }
    const s = Math.floor(c);
    if (s !== lastSec || force) { lastSec = s; $('tCur').textContent = $('nCur').textContent = S.bt ? '' : fmt(c); $('tDur').textContent = $('nDur').textContent = S.bt ? '' : fmt(d); }
  }
  const k = d ? Math.min(1, c / d) : 0;
  $('progMini').style.transform = `scaleX(${k})`;
  if (pipWin) { const el = pipWin.document.getElementById('pipProg'); if (el) el.style.transform = `scaleX(${k})`; }
}
function progressLoop() {
  if (engine.paused || document.hidden) { rafOn = false; return; }
  paintProgress(engine.currentTime, engine.duration);
  requestAnimationFrame(progressLoop);
}
function startProgress() { if (!rafOn && !engine.paused && !document.hidden) { rafOn = true; requestAnimationFrame(progressLoop); } }
document.addEventListener('visibilitychange', startProgress);
function onEngineTime(c, d) {
  if (engine.paused || document.hidden) paintProgress(c, d || cur()?.duration || 0);
  syncLyrics(c);
  tickListen();
  if (c > 2) errStreak = 0;
  if (typeof S.sleep === 'number' && Date.now() >= S.sleep) { S.sleep = null; engine.pause(); toast('Minuteur terminé, bonne nuit'); }
  updatePositionState(c, d);
  if (!engine.paused) saveResumeSoon();
}
function onEngineState() {
  jamPoke();
  if (engine.want) kpYield();
  updateControls(); updateMediaState(); startProgress(); tickListen();
  updatePositionState(engine.currentTime, engine.duration, true);
  if (engine.paused) saveResume();
  if (S.focus) drawFocus();
}
['seek', 'nSeek'].forEach(k => {
  const r = $(k);
  const commit = () => { if (!seekDrag) return; seekDrag = false; const d = engine.duration; if (d && !S.radio && !S.bt) engine.seek(r.value / 1000 * d); else paintProgress(engine.currentTime, engine.duration, true); };
  r.addEventListener('pointerdown', () => { seekDrag = true; });
  r.addEventListener('input', () => { seekDrag = true; const d = engine.duration || 0; r.style.setProperty('--p', r.value / 10 + '%'); $('tCur').textContent = $('nCur').textContent = fmt(r.value / 1000 * d); });
  r.addEventListener('change', commit);
  r.addEventListener('pointerup', commit);
  r.addEventListener('pointercancel', () => { seekDrag = false; });
  r.addEventListener('blur', () => { seekDrag = false; });
});

/* ---------- volume (courbe perceptive, mémorisé) ---------- */
{ const v0 = Number(localStorage.getItem('spotiroh.vol') ?? 1); engine.setVolume(isFinite(v0) ? v0 : 1); }
function volIcon() { const m = engine.muted || engine.vol === 0; $('muteBtn').innerHTML = m ? I.mute : I.vol; $('muteBtn').setAttribute('aria-pressed', m); $('muteBtn').setAttribute('aria-label', m ? 'Remettre le son' : 'Couper le son'); }
function paintVol() { const v = Math.round(engine.vol * 100); $('vol').value = v; $('vol').style.setProperty('--p', v + '%'); volIcon(); }
function setVol(v) { engine.setVolume(Math.max(0, Math.min(1, v))); if (engine.muted && engine.vol > 0) engine.setMuted(false); try { localStorage.setItem('spotiroh.vol', String(engine.vol)); } catch (x) {} paintVol(); }
function toggleMute() { engine.setMuted(!engine.muted); volIcon(); toast(engine.muted ? 'Son coupé' : 'Son remis'); }
$('vol').addEventListener('input', e => setVol(e.target.value / 100));
$('muteBtn').onclick = () => { engine.setMuted(!engine.muted); volIcon(); };
paintVol();

/* boutons du lecteur */
$('pp').onclick = $('nPP').onclick = toggle;
$('next').onclick = $('nNext').onclick = () => next();
$('prev').onclick = $('nPrev').onclick = () => prev();
$('shuf').onclick = $('nShuf').onclick = () => setShuffle(!S.shuffle);
$('rep').onclick = $('nRep').onclick = () => { S.repeat = S.repeat === 'off' ? 'all' : S.repeat === 'all' ? 'one' : 'off'; engine.invalidateNext(); toast({ off: 'Répétition désactivée', all: 'Répéter tout', one: 'Répéter ce son' }[S.repeat]); updateControls(); renderQueue(); };
$('meta').onclick = () => { if (!S.bt) openNP(false); };
function openNP(lyr) {
  if (!S.curId || S.bt) { if (!S.bt) toast('Lance un son d\'abord'); return; }
  const np = $('np'); np.hidden = false; np.classList.toggle('lyr-mode', !!lyr); $('npLyrBtn').setAttribute('aria-pressed', !!lyr); $('npLyrBtn').classList.toggle('on', !!lyr);
  loadLyrics(); renderAbout(); $('np').scrollTop = 0; $('npClose').focus();
}
$('lyrBtn').innerHTML = I.mic;
$('lyrBtn').onclick = () => openNP(true);
$('npLyrBtn').onclick = () => { const np = $('np'), on = !np.classList.contains('lyr-mode'); np.classList.toggle('lyr-mode', on); $('npLyrBtn').setAttribute('aria-pressed', on); $('npLyrBtn').classList.toggle('on', on); if (on) np.classList.add('has-lyr'); else if (!lyrLines.length) np.classList.remove('has-lyr'); lyrIdx = -1; syncLyrics(engine.currentTime); };
addEventListener('scroll', () => document.querySelector('.top').classList.toggle('scrolled', scrollY > 8), { passive: true });
$('npClose').innerHTML = I.down; $('npMore').innerHTML = I.more;
$('prev').innerHTML = $('nPrev').innerHTML = I.prev; $('next').innerHTML = $('nNext').innerHTML = I.next;
$('npClose').onclick = () => { $('np').hidden = true; $('meta').focus(); };
$('npMore').onclick = e => S.curId && trackMenu(e.currentTarget, S.curId, S.ctxKey || 'all');
$('likeP').onclick = $('npLike').onclick = e => { const id = e.currentTarget.dataset.like; if (id) toggleLike(id); };
$('queueBtn').innerHTML = I.queue;
const openQueue = (tab) => { const q = $('queue'); if (tab) { qTab = tab; q.hidden = false; } else q.hidden = !q.hidden; renderQueue(); };
$('queueBtn').onclick = () => openQueue();
$('npQueue').onclick = () => { $('np').hidden = true; openQueue('queue'); };
$('npShare').onclick = e => S.curId && shareMenu(e.currentTarget, S.curId);
$('npSleep').onclick = e => openMenu(e.currentTarget, [
  ...[15, 30, 60].map(m => ({ label: m + ' minutes', icon: I.clock, fn: () => { S.sleep = Date.now() + m * 60000; toast('Arrêt dans ' + m + ' min'); } })),
  { label: 'À la fin du son', icon: I.clock, fn: () => { S.sleep = 'end'; engine.invalidateNext(); toast('Arrêt à la fin du son'); } },
  ...(S.sleep ? ['-', { label: 'Annuler le minuteur', icon: I.x, fn: () => { S.sleep = null; toast('Minuteur annulé'); } }] : []),
]);

/* ---------- V4 : Blind Test ---------- */
const BT_DEF = { src: 'all', guess: 'title', mode: 'choice', extract: 'chorus', len: 15, n: 10 };
let btCfg = { ...BT_DEF, ...loadJSON('spotiroh.btcfg', {}) };
let btRaf = 0, btLast = 0, btDone = null; // btDone : la dernière partie terminée (écran de fin)
const btTrack = t => ({ id: t.id, title: t.title, artist: artistText(t), duration: t.duration || 0, chorus: t.features && isFinite(t.features.chorus) ? Number(t.features.chorus) : null });
const btAll = () => S.tracks.filter(t => t.audio_url);
function btSources() {
  const all = btAll(), out = [{ k: 'all', l: 'Tout Spotiroh', n: all.length }];
  const likes = all.filter(t => S.likes.has(t.id)).length; if (likes) out.push({ k: 'likes', l: 'Mes likes', n: likes });
  if (hist.length >= 3 || likes) out.push({ k: 'taste', l: 'Mes goûts (IA)', n: null });
  [...new Set(all.map(t => t.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b)).forEach(g => out.push({ k: 'g:' + g, l: g, n: all.filter(t => t.genre === g).length }));
  [...S.playlists, ...S.sharedPl].forEach(p => out.push({ k: 'pl:' + p.id, l: p.name, n: null, pl: true }));
  return out;
}
async function btPool(src) {
  const all = btAll();
  if (src === 'likes') return all.filter(t => S.likes.has(t.id));
  if (src === 'taste') {
    const ids = new Set(S.likes);
    hist.forEach(h => { if (h.o === 'complete' || h.o === 'partial') ids.add(h.id); });
    Object.entries(taste.t).forEach(([id, st]) => { if (st.fb === 1 || st.n >= 1) ids.add(id); });
    let list = all.filter(t => ids.has(t.id));
    if (list.length < 8) list = [...new Map([...list, ...taste.recommend(tasteCtx(), 12, { discovery: 0 }).map(p => S.byId.get(p.id)).filter(Boolean)].map(t => [t.id, t])).values()];
    return list;
  }
  if (src.startsWith('g:')) return all.filter(t => t.genre === src.slice(2));
  if (src.startsWith('pl:')) {
    if (!sb) return [];
    const { data } = await sb.from('playlist_tracks').select('track_id').eq('playlist_id', src.slice(3));
    const ids = new Set((data || []).map(r => r.track_id)); return all.filter(t => ids.has(t.id));
  }
  return all;
}
function btSet(k, v) {
  if (!(k in BT_DEF)) return;
  btCfg[k] = typeof BT_DEF[k] === 'number' ? Number(v) : v; saveJSON('spotiroh.btcfg', btCfg);
  const box = $('btBox'); if (box) box.innerHTML = btSetupHtml();
}
async function btStart() {
  if (S.bt) { if (S.bt.multi) toast('Une partie de salon est en cours'); return; }
  const go = document.querySelector('[data-btstart]'); if (go) { go.disabled = true; go.innerHTML = '<span class="spin"></span>'; }
  const pool = await btPool(btCfg.src);
  if (go) { go.disabled = false; go.innerHTML = `${I.play} Lancer la partie`; }
  if (!pool.length) { toast('Aucun son dans cette source'); return; }
  if (btCfg.mode === 'choice' && btAll().length < 4) { toast('Il faut au moins 4 sons sur Spotiroh pour le QCM'); return; }
  const rounds = V4.B.makeRounds(pool.map(btTrack), btCfg.n, { guess: btCfg.guess, extract: btCfg.extract, len: btCfg.len, decoys: btAll().map(btTrack) });
  // le lecteur est mis de côté : il revient (en pause, au même endroit) à la fin de la partie
  const prev = S.curId ? { id: S.curId, pos: engine.currentTime, queue: S.queue.slice(), qi: S.qi, ctxKey: S.ctxKey, upNext: S.upNext.slice(), queueOrig: S.queueOrig } : null;
  if (S.radio) radioStop(true);
  if (S.flow) { S.flowOff = S.flow; S.flow = null; document.documentElement.classList.remove('flowing'); }
  endListen('switch');
  btDone = null;
  S.bt = { rounds, i: -1, score: 0, streak: 0, bestStreak: 0, results: [], phase: 'play', prev, cfg: { ...btCfg } };
  S.curId = null;
  document.documentElement.classList.add('bt');
  $('queue').hidden = true; $('np').hidden = true; if (S.focus) toggleFocus(false);
  document.title = 'Blind Test · Spotiroh';
  updatePlayer(); media(null); renderSidePanel(); refreshFlowUI();
  btNext();
}
function btNext() {
  const g = S.bt; if (!g) return;
  clearTimeout(g.autoT);
  g.i++;
  if (g.i >= g.rounds.length) { btEnd(); return; }
  const r = g.rounds[g.i], t = S.byId.get(r.track.id);
  if (!t) { g.rounds.splice(g.i, 1); g.i--; btNext(); return; }
  Object.assign(g, { phase: 'play', elapsed: 0, msTotal: g.cfg.len * 1000, found: { title: false, artist: false }, picked: null, wrong: 0, started: false, loadAt: performance.now(), last: null });
  beginListen(t, 'blindtest');
  engine.load(engineTrack(t), { offset: r.start, autoplay: true });
  btDraw();
  btLoop();
  setTimeout(() => document.querySelector('#btForm input:not([disabled])')?.focus({ preventScroll: true }), 60);
}
// le chrono ne tourne que pendant que l'extrait joue vraiment (pas pendant un chargement ou une pause)
function btLoop() {
  cancelAnimationFrame(btRaf); btLast = performance.now();
  const step = now => {
    const g = S.bt; if (!g || g.phase !== 'play') return;
    const dt = Math.min(250, now - btLast); btLast = now;
    const playing = !engine.paused && !document.documentElement.classList.contains('buffering') && engine.currentTime > 0;
    if (playing) { g.elapsed += dt; g.started = true; }
    else if (!g.started && !engine.paused && now - g.loadAt > 12000) { btBroken(); return; }
    const left = Math.max(0, g.msTotal - g.elapsed), k = left / g.msTotal;
    const ring = $('btRing'); if (ring) ring.style.strokeDashoffset = String(339.3 * (1 - k));
    const sec = $('btLeft'); if (sec) { const s = String(Math.ceil(left / 1000)); if (sec.textContent !== s) sec.textContent = s; }
    const stage = $('btStage'); if (stage) { stage.classList.toggle('hurry', left < 4000); stage.classList.toggle('waiting', !playing); }
    if (left <= 0) { btReveal(false, 'time'); return; }
    btRaf = requestAnimationFrame(step);
  };
  btRaf = requestAnimationFrame(step);
}
// son illisible : la manche est retirée sans pénalité
function btBroken() {
  const g = S.bt; if (g && g.multi) { rmBroken(); return; }
  if (!g || g.phase !== 'play') return;
  cancelAnimationFrame(btRaf);
  toast('Ce son ne se charge pas, manche suivante');
  g.rounds.splice(g.i, 1); g.i--;
  btNext();
}
function btAnswerChoice(idx) {
  const g = S.bt; if (!g || g.phase !== 'play') return;
  const r = g.rounds[g.i], c = r.choices[idx]; if (!c) return;
  g.picked = idx;
  const ok = c.id === r.track.id || (g.cfg.guess === 'artist' && V4.B.clean(c.artist) === V4.B.clean(r.track.artist));
  btReveal(ok, 'choice');
}
function btAnswerTyped(form) {
  const g = S.bt; if (!g || g.phase !== 'play') return;
  const r = g.rounds[g.i], t = S.byId.get(r.track.id);
  const ti = form.querySelector('[name=title]'), ar = form.querySelector('[name=artist]');
  let hit = false, miss = false;
  if (ti && !g.found.title && ti.value.trim()) {
    if (V4.B.isMatch(ti.value, r.track.title)) { g.found.title = true; hit = true; ti.value = r.track.title; ti.disabled = true; ti.classList.add('ok'); }
    else { miss = true; ti.classList.remove('bad'); void ti.offsetWidth; ti.classList.add('bad'); }
  }
  if (ar && !g.found.artist && ar.value.trim()) {
    const names = [r.track.artist, ...(t ? artistsOf(t).map(p => p.username) : [])];
    if (names.some(n => V4.B.isMatch(ar.value, n))) { g.found.artist = true; hit = true; ar.value = r.track.artist; ar.disabled = true; ar.classList.add('ok'); }
    else { miss = true; ar.classList.remove('bad'); void ar.offsetWidth; ar.classList.add('bad'); }
  }
  const need = g.cfg.guess === 'both' ? ['title', 'artist'] : [g.cfg.guess];
  if (need.every(k => g.found[k])) { btReveal(true, 'typed'); return; }
  if (miss) { g.wrong++; const m = $('btMsg'); if (m) { m.textContent = ['Pas tout à fait…', 'Non, réessaie !', 'Toujours pas', 'Écoute bien…'][Math.min(3, g.wrong - 1)]; m.className = 'bt-msg no'; } }
  if (hit) { const m = $('btMsg'); if (m) { m.textContent = 'Bien vu ! Il en reste une'; m.className = 'bt-msg ok'; } }
  form.querySelector('input:not([disabled])')?.focus();
}
function btReveal(correct, how) {
  const g = S.bt; if (!g || g.phase !== 'play') return;
  cancelAnimationFrame(btRaf);
  g.phase = 'reveal';
  const r = g.rounds[g.i];
  const partial = !correct && g.cfg.guess === 'both' && (g.found.title || g.found.artist);
  g.streak = correct ? g.streak + 1 : 0; g.bestStreak = Math.max(g.bestStreak, g.streak);
  const pts = correct ? V4.B.points({ correct: true, msLeft: Math.max(0, g.msTotal - g.elapsed), msTotal: g.msTotal, streak: g.streak, both: g.cfg.guess === 'both' }) : partial ? 60 : 0;
  g.score += pts;
  g.results.push({ id: r.track.id, ok: correct, partial, pts, ms: Math.round(g.elapsed), how });
  g.last = { ok: correct, partial, pts, how };
  try { navigator.vibrate && navigator.vibrate(correct ? 18 : [25, 40, 25]); } catch (e) {}
  btDraw();
  // la musique continue pour profiter de la réponse, la manche suivante démarre seule
  g.autoT = setTimeout(() => { if (S.bt === g && g.phase === 'reveal') btNext(); }, 7000);
}
function btEnd() {
  const g = S.bt; if (!g) return;
  const n = g.results.length, ok = g.results.filter(x => x.ok).length, acc = n ? ok / n : 0;
  const best = loadJSON('spotiroh.btbest', null);
  const record = g.score > 0 && (!best || g.score > best.score);
  if (record) saveJSON('spotiroh.btbest', { score: g.score, acc, n, at: Date.now() });
  btDone = { ...g, n, ok, acc, rank: V4.B.rankFor(acc), record, prevBest: best ? best.score : 0 };
  btQuit(false);
}
// fin de partie ou abandon : le lecteur retrouve le son d'avant, en pause (silent = un autre son prend la main)
function btQuit(silent) {
  const g = S.bt; if (!g) return;
  cancelAnimationFrame(btRaf); clearTimeout(g.autoT);
  S.bt = null; LS = null;
  document.documentElement.classList.remove('bt');
  if (!silent) {
    engine.pause();
    const p = g.prev, t = p && S.byId.get(p.id);
    if (t) {
      Object.assign(S, { queue: p.queue, qi: p.qi, ctxKey: p.ctxKey, upNext: p.upNext, queueOrig: p.queueOrig, curId: p.id });
      engine.load(engineTrack(t), { autoplay: false, offset: p.pos > 3 && p.pos < (t.duration || 1e9) - 3 ? p.pos : 0 });
      beginListen(t, 'app');
    }
    document.title = cur() ? cur().title + ' · Spotiroh' : 'Spotiroh';
    updatePlayer(); media(cur()); renderSidePanel(); applyTint(); markPlaying(); refreshFlowUI();
    if (location.hash.startsWith('#/blindtest')) btDraw();
  }
}
function btDraw() { const box = $('btBox'); if (box) box.innerHTML = S.bt ? btGameHtml() : btDone ? btEndHtml() : btSetupHtml(); }
function btSetupHtml() {
  const c = btCfg, srcs = btSources();
  if (!srcs.some(s => s.k === c.src)) c.src = 'all';
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-btset="${k}:${esc(v)}" class="${String(c[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const best = loadJSON('spotiroh.btbest', null);
  return `<div class="bt-setup">
    <div class="bt-hero"><div class="bt-disc" aria-hidden="true"><i></i><span>?</span></div><div><small class="ai-k">${I.target}Blind Test</small><h1>Devine le son.</h1><p>Un extrait, un chrono, ton oreille. Plus tu réponds vite, plus tu marques ; enchaîne les bonnes réponses pour multiplier tes points.</p>${best ? `<span class="bt-best">${I.crown} Record : <b>${num(best.score)} pts</b> · ${Math.round(best.acc * 100)} % de bonnes réponses</span>` : ''}</div></div>
    <div class="bt-opts">
      <div class="bt-opt"><h3>Source</h3><div class="gchips">${srcs.map(s => `<button class="chip ${c.src === s.k ? 'on' : ''}" data-btset="src:${esc(s.k)}">${s.pl ? I.lib : ''}${esc(s.l)}${s.n != null ? ` <small>${s.n}</small>` : ''}</button>`).join('')}</div></div>
      <div class="bt-opt"><h3>Trouver</h3>${seg('guess', [['title', 'Le titre'], ['artist', 'L\'artiste'], ['both', 'Les deux']])}</div>
      <div class="bt-opt"><h3>Réponse</h3>${seg('mode', [['choice', '4 choix'], ['typed', 'Je l\'écris']])}</div>
      <div class="bt-opt"><h3>Extrait</h3>${seg('extract', [['start', 'Début'], ['chorus', 'Refrain'], ['random', 'Au hasard']])}</div>
      <div class="bt-opt"><h3>Chrono</h3>${seg('len', [[10, '10 s'], [15, '15 s'], [20, '20 s']])}</div>
      <div class="bt-opt"><h3>Manches</h3>${seg('n', [[5, '5'], [10, '10'], [15, '15']])}</div>
    </div>
    <div class="row bt-go"><button class="pill big" data-btstart>${I.play} Lancer la partie</button><small class="muted">Touches 1 à 4 pour répondre, Entrée pour la suite.${S.curId ? ' Ton son en cours reprendra après la partie.' : ''}</small></div>
  </div>`;
}
function btGameHtml() {
  const g = S.bt, r = g.rounds[g.i]; if (!r) return '';
  const t = S.byId.get(r.track.id), reveal = g.phase === 'reveal', L = g.last;
  const label = c => g.cfg.guess === 'artist' ? esc(c.artist) : g.cfg.guess === 'both' ? `<b>${esc(c.title)}</b><small>${esc(c.artist)}</small>` : esc(c.title);
  const dots = g.rounds.map((x, i) => { const res = g.results[i]; return `<i class="${res ? res.ok ? 'ok' : res.partial ? 'half' : 'no' : i === g.i ? 'now' : ''}"></i>`; }).join('');
  const ask = g.cfg.guess === 'artist' ? 'Qui chante ?' : g.cfg.guess === 'both' ? 'Quel son, et de qui ?' : 'Quel est ce son ?';
  let answers;
  if (g.cfg.mode === 'choice') answers = `<div class="bt-choices">${r.choices.map((c, i) => { const right = c.id === r.track.id || (g.cfg.guess === 'artist' && V4.B.clean(c.artist) === V4.B.clean(r.track.artist)); const cls = reveal ? (right ? 'right' : g.picked === i ? 'wrong' : 'dim') : ''; return `<button class="bt-choice ${cls}" data-btchoice="${i}" ${reveal ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${label(c)}</span></button>`; }).join('')}</div>`;
  else answers = reveal ? '' : `<form id="btForm" class="bt-form" autocomplete="off">${g.cfg.guess !== 'artist' ? `<input class="input" name="title" placeholder="Titre du son" aria-label="Titre du son" ${g.found.title ? 'disabled' : ''} enterkeyhint="send">` : ''}${g.cfg.guess !== 'title' ? `<input class="input" name="artist" placeholder="Artiste" aria-label="Artiste" ${g.found.artist ? 'disabled' : ''} enterkeyhint="send">` : ''}<button class="pill">Valider</button></form><p id="btMsg" class="bt-msg" aria-live="polite"></p>`;
  const verdict = reveal ? `<div class="bt-verdict ${L.ok ? 'ok' : L.partial ? 'half' : 'no'}"><b>${L.ok ? (g.streak >= 3 ? 'Série de ' + g.streak + ' !' : ['Bien joué !', 'Exact !', 'Bravo !', 'Trouvé !'][g.i % 4]) : L.partial ? 'À moitié !' : L.how === 'time' ? 'Temps écoulé' : L.how === 'skip' ? 'Passé' : 'Raté'}</b>${L.pts ? `<span>+${num(L.pts)} pts</span>` : ''}</div>` : '';
  return `<div class="bt-game ${reveal ? 'is-reveal' : ''}">
    <div class="bt-top"><span class="bt-round">Manche <b>${g.i + 1}</b>/${g.rounds.length}</span><span class="bt-dots" aria-hidden="true">${dots}</span><span class="bt-score"><b>${num(g.score)}</b> pts</span>${g.streak >= 2 ? `<span class="bt-streak">${I.fire}×${g.streak}</span>` : ''}<button class="chip" data-btquit>Quitter</button></div>
    <div class="bt-stage" id="btStage">
      ${reveal && t ? `<div class="bt-cover">${art(t)}</div>` : `<svg class="bt-timer" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="trk"/><circle cx="60" cy="60" r="54" class="bar" id="btRing" style="stroke-dashoffset:0"/></svg><div class="bt-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><span class="bt-left" id="btLeft" aria-label="Secondes restantes">${g.cfg.len}</span>`}
    </div>
    ${reveal && t ? `<div class="bt-answer"><h2>${esc(t.title)}</h2><p>${esc(artistText(t))}</p>${verdict}</div>` : `<h2 class="bt-ask">${ask}</h2>`}
    ${answers}
    <div class="row bt-actions">${reveal ? `<button class="pill" data-btnext>${g.i + 1 >= g.rounds.length ? 'Voir le résultat' : 'Manche suivante'} <kbd>Entrée</kbd></button>${t ? `<button class="ic heart ${S.likes.has(t.id) ? 'on' : ''}" data-like="${esc(t.id)}" aria-label="J'aime">${S.likes.has(t.id) ? I.heartF : I.heart}</button>` : ''}` : `<button class="chip" data-btskip>Je passe</button>`}</div>
  </div>`;
}
function btEndHtml() {
  const g = btDone; if (!g) return btSetupHtml();
  const ids = g.results.map(x => x.id).filter(id => S.byId.has(id)); ctx('bt-recap', ids);
  return `<div class="bt-end">
    <div class="bt-res"><small>${g.record ? `${I.crown} Nouveau record !` : 'Partie terminée'}</small><h1>${esc(g.rank)}</h1>
      <div class="bt-stats"><div><b>${num(g.score)}</b><small>points</small></div><div><b>${g.ok}/${g.n}</b><small>bonnes réponses</small></div><div><b>${Math.round(g.acc * 100)} %</b><small>précision</small></div><div><b>×${g.bestStreak}</b><small>meilleure série</small></div></div>
      ${!g.record && g.prevBest ? `<p class="muted">Ton record : ${num(g.prevBest)} pts</p>` : ''}
      <div class="row"><button class="pill" data-btagain>${I.rep} Rejouer</button><button class="pill ghost" data-btsetup>Changer les réglages</button><button class="pill ghost" data-btshare>${I.share} Défier mes amis</button></div></div>
    <h2 class="sec-h">Les sons de la partie</h2>
    <ol class="list">${g.results.map((x, i) => { const t = S.byId.get(x.id); if (!t) return ''; return `<li class="trk" data-tid="${esc(t.id)}"><span class="n" data-n="${i + 1}">${i + 1}</span>${art(t)}<button class="t" data-play="${esc(t.id)}" data-ctx="bt-recap"><b>${esc(t.title)}</b><span>${esc(artistText(t))}</span></button><span class="bt-r ${x.ok ? 'ok' : x.partial ? 'half' : 'no'}">${x.ok ? '✓' : x.partial ? '½' : '✗'}${x.ok ? ' ' + (x.ms / 1000).toFixed(1) + ' s' : ''}</span><span class="d">${x.pts ? '+' + num(x.pts) : ''}</span><button class="ic sm heart ${S.likes.has(t.id) ? 'on' : ''}" data-like="${esc(t.id)}" aria-label="J'aime">${S.likes.has(t.id) ? I.heartF : I.heart}</button></li>`; }).join('')}</ol>
  </div>`;
}
function btShare() {
  const g = btDone; if (!g) return;
  const url = location.origin + location.pathname + '#/blindtest';
  const txt = `J'ai fait ${g.score} pts au Blind Test Spotiroh (${g.ok}/${g.n}, « ${g.rank} »). À toi de jouer !`;
  if (navigator.share) navigator.share({ title: 'Blind Test Spotiroh', text: txt, url }).catch(() => {});
  else copyText(txt + ' ' + url, 'Défi copié : colle-le à tes amis');
}
// touches pendant une partie : 1-4 pour répondre, Entrée pour la suite
function btKey(e) {
  const g = S.bt; if (!g) return false;
  if (g.multi) return rmKey(e);
  if (g.phase === 'play' && g.cfg.mode === 'choice' && /^[1-4]$/.test(e.key)) { e.preventDefault(); btAnswerChoice(Number(e.key) - 1); return true; }
  if (g.phase === 'reveal' && e.key === 'Enter') { e.preventDefault(); btNext(); return true; }
  return false;
}
async function vBlindTest() {
  if (!S.loaded) return '';
  // quitter la page pendant une partie = abandon (le lecteur d'avant revient)
  if (S.bt && S.bt.multi) return `<section class="band"><div class="empty"><p>Une partie est en cours dans ton salon.</p>${RM ? `<a class="pill" href="#/salon/${esc(RM.code)}">Revenir au salon</a>` : ''}</div></section>`;
  onMount(() => cleanup.push(() => { if (S.bt && !S.bt.multi && !location.hash.startsWith('#/blindtest')) btQuit(false); if (!location.hash.startsWith('#/blindtest')) btDone = null; }));
  if (S.bt && S.bt.phase === 'play') onMount(btLoop);
  return `<section class="band"><div id="btBox">${S.bt ? btGameHtml() : btDone ? btEndHtml() : btSetupHtml()}</div></section>`;
}

/* ---------- V4 : mode Focus (plein écran immersif) ---------- */
let focusRaf = 0, vizBuf = null;
function focusEl() {
  let f = $('focus'); if (f) return f;
  f = document.createElement('div'); f.id = 'focus'; f.className = 'focus'; f.hidden = true;
  f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', 'Mode Focus');
  f.innerHTML = `<div class="focus-bg" id="fBg"></div><canvas id="fViz" class="focus-viz" aria-hidden="true"></canvas>
    <div class="focus-top"><button class="ic" data-fctl="pip" aria-label="Mini-lecteur flottant" title="Mini-lecteur flottant">${I.pip}</button><button class="ic" data-fctl="full" aria-label="Plein écran" title="Plein écran">${I.focus}</button><button class="ic" data-fctl="x" aria-label="Quitter le mode Focus" title="Quitter (F)">${I.x}</button></div>
    <div class="focus-in"><img id="fArt" class="focus-art" alt="">
      <div class="focus-meta"><small id="fKick"></small><h2 id="fTitle"></h2><p id="fArtist"></p></div>
      <div class="focus-bar"><span id="fCur">0:00</span><span class="fprog"><i id="fProg"></i></span><span id="fDur"></span></div>
      <div class="focus-ctl"><button class="ic" data-fctl="prev" aria-label="Précédent">${I.prev}</button><button class="bigplay" data-fctl="pp" aria-label="Lecture/pause">${I.play}</button><button class="ic" data-fctl="next" aria-label="Suivant">${I.next}</button></div>
      <small class="focus-hint">Espace lecture · ← → ±5 s · ↑ ↓ volume · F pour sortir</small></div>`;
  document.body.appendChild(f);
  f.addEventListener('click', e => {
    const a = e.target.closest('[data-fctl]')?.dataset.fctl; if (!a) return;
    if (a === 'pp') toggle(); else if (a === 'next') next(); else if (a === 'prev') prev(); else if (a === 'x') toggleFocus(false); else if (a === 'pip') openPip();
    else if (a === 'full') { try { document.fullscreenElement ? document.exitFullscreen() : f.requestFullscreen(); } catch (x) {} }
  });
  return f;
}
function toggleFocus(on = !S.focus) {
  if (on && (S.bt || !S.curId)) { if (!S.bt) toast('Lance un son d\'abord'); return; }
  S.focus = on;
  const f = on ? focusEl() : $('focus'); if (!f) return;
  f.hidden = !on; document.documentElement.classList.toggle('focus-on', on);
  if (on) { drawFocus(); focusLoop(); f.querySelector('[data-fctl="x"]').focus(); }
  else { cancelAnimationFrame(focusRaf); if (document.fullscreenElement === f) document.exitFullscreen().catch(() => {}); }
}
function drawFocus() {
  if (!S.focus || !$('focus')) return;
  const t = cur(); if (!t || S.bt) { toggleFocus(false); return; }
  const img = t.cover_url || 'icons/icon-512.png';
  if ($('fArt').getAttribute('src') !== img) { $('fArt').src = img; $('fBg').style.backgroundImage = `url("${img.replace(/"/g, '%22')}")`; }
  $('fTitle').textContent = t.title; $('fArtist').textContent = artistText(t);
  $('fKick').textContent = S.radio ? (S.radioCfg?.name || 'Spotiroh Radio') + ' · en direct' : S.flow ? 'Flux Continu · ' + S.flow.status() : 'Mode Focus';
  $('fDur').textContent = fmt(engine.duration || t.duration);
  const pp = $('focus').querySelector('[data-fctl="pp"]'); pp.innerHTML = engine.paused ? I.play : I.pause;
  $('focus').classList.toggle('playing', !engine.paused);
}
// visualiseur : spectre en direct (Web Audio) ; sur iPhone, simple respiration de la pochette (CSS)
function focusLoop() {
  cancelAnimationFrame(focusRaf);
  const cv = $('fViz'), g = cv.getContext('2d'), an = engine.advanced ? engine.analyser() : null;
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#ff5b2e';
  let lastS = -1;
  const step = () => {
    if (!S.focus) return;
    if (!document.hidden) {
      const dpr = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      g.clearRect(0, 0, cv.width, cv.height);
      if (an && !engine.paused) {
        if (!vizBuf || vizBuf.length !== an.frequencyBinCount) vizBuf = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(vizBuf);
        const n = 56, bw = cv.width / n, H = cv.height * 0.42;
        g.fillStyle = acc; g.globalAlpha = 0.5;
        for (let i = 0; i < n; i++) {
          const v = vizBuf[2 + Math.floor(Math.pow(i / n, 1.6) * (vizBuf.length * 0.7))] / 255;
          const bh = Math.max(2 * dpr, Math.pow(v, 1.5) * H);
          g.fillRect(i * bw + bw * 0.18, cv.height - bh, bw * 0.64, bh);
        }
        g.globalAlpha = 1;
      }
      const c = engine.currentTime, d = engine.duration;
      $('fProg').style.transform = `scaleX(${d ? Math.min(1, c / d) : 0})`;
      const s = Math.floor(c); if (s !== lastS) { lastS = s; $('fCur').textContent = fmt(c); }
    }
    focusRaf = requestAnimationFrame(step);
  };
  focusRaf = requestAnimationFrame(step);
}

/* ---------- V4 : mini-lecteur flottant (Document Picture-in-Picture, Chrome/Edge) ---------- */
let pipWin = null;
async function openPip() {
  if (pipWin) { pipWin.close(); pipWin = null; return; }
  if (!('documentPictureInPicture' in window)) { toast('Mini-lecteur flottant indisponible sur ce navigateur : voici le mode Focus'); toggleFocus(true); return; }
  if (!S.curId) { toast('Lance un son d\'abord'); return; }
  try { pipWin = await window.documentPictureInPicture.requestWindow({ width: 320, height: 400 }); }
  catch (e) { pipWin = null; toast('Mini-lecteur impossible'); return; }
  const d = pipWin.document;
  [...document.styleSheets].forEach(ss => {
    try { const st = d.createElement('style'); st.textContent = [...ss.cssRules].map(r => r.cssText).join('\n'); d.head.appendChild(st); }
    catch (e) { if (ss.href) { const l = d.createElement('link'); l.rel = 'stylesheet'; l.href = ss.href; d.head.appendChild(l); } }
  });
  d.documentElement.dataset.theme = document.documentElement.dataset.theme;
  ['--acc', '--accInk', '--tint'].forEach(k => d.documentElement.style.setProperty(k, document.documentElement.style.getPropertyValue(k)));
  d.title = 'Spotiroh'; d.body.className = 'pip-body';
  d.body.addEventListener('click', e => { const a = e.target.closest('[data-pip]')?.dataset.pip; if (a === 'pp') toggle(); else if (a === 'next') next(); else if (a === 'prev') prev(); else if (a === 'like' && S.curId) toggleLike(S.curId); });
  d.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.code === 'Space' || k === 'k') { e.preventDefault(); toggle(); } else if (k === 'n') next(); else if (k === 'p') prev(); });
  pipWin.addEventListener('pagehide', () => { pipWin = null; });
  drawPip();
}
function drawPip() {
  if (!pipWin) return;
  const t = S.bt ? null : cur(), on = !engine.paused, liked = t && S.likes.has(t.id);
  pipWin.document.body.innerHTML = `<div class="pip">${S.bt ? '<div class="art ph">?</div>' : t ? art(t) : '<div class="art ph">♪</div>'}
    <div class="pip-meta"><b>${S.bt ? 'Blind Test' : t ? esc(t.title) : 'Rien en lecture'}</b><span>${S.bt ? 'Devine le son…' : t ? esc(artistText(t)) : ''}</span></div>
    <div class="pip-bar"><i id="pipProg"></i></div>
    <div class="pip-ctl"><button class="ic" data-pip="prev" aria-label="Précédent">${I.prev}</button><button class="bigplay" data-pip="pp" aria-label="${on ? 'Pause' : 'Lecture'}">${on ? I.pause : I.play}</button><button class="ic" data-pip="next" aria-label="Suivant">${I.next}</button>${t ? `<button class="ic heart ${liked ? 'on' : ''}" data-pip="like" aria-label="J'aime">${liked ? I.heartF : I.heart}</button>` : ''}</div></div>`;
  const d = engine.duration; pipWin.document.getElementById('pipProg').style.transform = `scaleX(${d ? Math.min(1, engine.currentTime / d) : 0})`;
}

/* ---------- V4 : partage, aide clavier ---------- */
const trackUrl = (id, at) => location.origin + location.pathname + '#/track/' + id + (at ? '/' + Math.floor(at) : '');
async function copyText(txt, ok = 'Lien copié') {
  try { await navigator.clipboard.writeText(txt); toast(ok); return; } catch (e) { /* presse-papiers refusé : plan B */ }
  const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0';
  document.body.appendChild(ta); ta.select(); let done = false; try { done = document.execCommand('copy'); } catch (x) {} ta.remove();
  toast(done ? ok : txt);
}
function shareMenu(anchor, id) {
  const t = S.byId.get(id); if (!t) return;
  const at = id === S.curId && !S.radio && engine.currentTime > 5 ? engine.currentTime : 0;
  openMenu(anchor, [
    ...(navigator.share ? [{ label: 'Partager…', icon: I.share, fn: () => navigator.share({ title: t.title + ' — Spotiroh', text: t.title + ' · ' + artistText(t), url: trackUrl(id) }).catch(() => {}) }] : []),
    { label: 'Copier le lien', icon: I.link, fn: () => copyText(trackUrl(id)) },
    ...(at ? [{ label: 'Copier le lien à ' + fmt(at), icon: I.clock, fn: () => copyText(trackUrl(id, at), 'Lien copié : la lecture démarrera à ' + fmt(at)) }] : []),
    { label: 'Carte pour ma story', icon: I.gift, fn: () => storyFor(id) },
  ]);
}
// petit affichage furtif (volume, avance rapide…) sans empiler des toasts
let hudT = null;
function hud(txt) {
  let h = $('hud'); if (!h) { h = document.createElement('div'); h.id = 'hud'; h.className = 'hud'; h.setAttribute('role', 'status'); document.body.appendChild(h); }
  h.textContent = txt; h.classList.add('on'); clearTimeout(hudT); hudT = setTimeout(() => h.classList.remove('on'), 900);
}
const KEYS = [['Espace / K', 'Lecture / pause'], ['← →', 'Reculer / avancer de 5 s'], ['Maj + ← →', 'Son précédent / suivant'], ['N / P', 'Son suivant / précédent'], ['↑ ↓', 'Volume'], ['M', 'Couper le son'], ['L', 'J\'aime'], ['S', 'Aléatoire'], ['Q', 'File d\'attente'], ['F', 'Mode Focus'], ['/', 'Rechercher'], ['?', 'Cette aide'], ['1 à 4 · Entrée', 'Blind Test : répondre · suite']];
function showKeys() {
  openModal(`<h2>Raccourcis clavier</h2><div class="keys">${KEYS.map(([k, l]) => `<div><kbd>${esc(k)}</kbd><span>${esc(l)}</span></div>`).join('')}</div><div class="row" style="margin-top:16px"><button class="pill" data-ok>Compris</button></div>`, b => b.querySelector('[data-ok]').onclick = () => closeModal());
}

/* ---------- V4 : admin — analyse audio (loudness, tempo, refrain) et genres ---------- */
const GENRES = () => [...new Set(['Rap', 'Trap', 'Drill', 'R&B', 'Pop', 'Afro', 'Électro', 'Rock', 'Chill', 'Freestyle', ...S.tracks.map(t => t.genre).filter(Boolean)])];
const missingCol = e => !!e && (e.code === '42703' || e.code === 'PGRST204' || /column .* does not exist|could not find the .* column/i.test(e.message || ''));
function adminAudioHtml() {
  const list = S.tracks.filter(t => t.audio_url);
  if (list.length && !('features' in list[0])) return '<div class="empty">Cette rubrique a besoin de la mise à jour V4 du serveur (fichier <code>supabase/v4_migration.sql</code>, voir LISEZMOI-V4).</div>';
  const done = list.filter(t => t.features && isFinite(t.features.lufs)).length;
  onMount(loadListenReport);
  return `<div class="ablock" id="lrep"><div class="ab-head"><h2>Qualité des écoutes · 7 jours</h2><p>Écoutes validées par le serveur (elles comptent dans le Top) et tentatives filtrées par l'anti-abus.</p></div><p class="muted">Chargement…</p></div>
    <div class="ablock"><div class="ab-head"><h2>Analyse audio</h2><p>Mesure le volume perçu (LUFS), le tempo, l'énergie et l'emplacement du refrain de chaque son. Sert au volume homogène, à l'IA (énergie, ambiances), au Flux Continu et au Blind Test (extrait « refrain »). L'analyse tourne dans ce navigateur, un son après l'autre.</p></div>
    <div class="row"><button class="pill" data-analyze="missing" ${done === list.length ? 'disabled' : ''}>${I.wave} Analyser ${list.length - done} son${list.length - done > 1 ? 's' : ''}</button><button class="chip" data-analyze="all">Tout réanalyser</button><span class="muted" id="anaState">${done}/${list.length} analysés</span></div>
    <span class="meter big" style="margin-top:12px;display:block"><i id="anaBar" style="width:${list.length ? done / list.length * 100 : 0}%"></i></span></div>
    ${lyAdminHtml()}
    <div class="ablock"><div class="ab-head"><h2>Genres</h2><p>Le genre alimente les filtres du Top, les sources du Blind Test et les mixes de l'IA. Enregistré dès que tu quittes le champ.</p></div>
    <div class="gedit">${list.map(t => `<label class="grow">${art(t)}<span><b>${esc(t.title)}</b><small>${esc(artistText(t))}${t.features && isFinite(t.features.lufs) ? ` · ${t.features.lufs} LUFS${t.features.bpm ? ' · ' + t.features.bpm + ' BPM' : ''}` : ''}</small></span><input class="input" list="genreList" data-genre="${esc(t.id)}" value="${esc(t.genre || '')}" placeholder="Genre" maxlength="30" aria-label="Genre de ${esc(t.title)}"></label>`).join('')}</div>
    <datalist id="genreList">${GENRES().map(g => `<option value="${esc(g)}">`).join('')}</datalist></div>`;
}
// rapport anti-abus (fonction serveur listen_report, réservée aux admins)
const DROP_TEXT = { ...V4.G.REASON_TEXT, 'too-fast': 'validation trop rapide (horloge serveur)', overlap: 'écoutes en parallèle', session: 'session inconnue ou d\'un autre appareil', already: 'déjà validée' };
async function loadListenReport() {
  const box = $('lrep'); if (!box || !sb) return;
  const { data: r, error } = await sb.rpc('listen_report', { p_days: 7 });
  const el = $('lrep'); if (!el) return;
  const body = el.querySelector('p.muted');
  if (error || !r) { if (body) body.textContent = error && /listen_report|function/i.test(error.message || '') ? 'Disponible après la mise à jour V4 du serveur (supabase/v4_migration.sql).' : 'Rapport indisponible pour le moment.'; return; }
  const drops = Object.entries(r.drops || {}).sort((a, b) => b[1] - a[1]);
  const tot = drops.reduce((a, [, n]) => a + n, 0);
  const lab = k => { const legacy = k.startsWith('legacy-'), base = legacy ? k.slice(7) : k; return (DROP_TEXT[base] || base) + (legacy ? ' (ancienne version de l\'app)' : ''); };
  const stat = (n, l) => `<div class="lrs"><b>${num(n || 0)}</b><small>${l}</small></div>`;
  body.outerHTML = `<div class="lrstats">${stat(r.counted, 'écoutes validées')}${stat(r.listeners, 'auditeurs distincts')}${stat(r.sessions, 'lectures lancées')}${stat(tot, 'tentatives filtrées')}${r.legacy ? stat(r.legacy, 'écoutes d\'anciens clients') : ''}</div>`
    + (drops.length ? `<ol class="lrdrops">${drops.map(([k, n]) => `<li><span>${esc(lab(k))}</span><b>${num(n)}</b></li>`).join('')}</ol>` : '<p class="muted">Aucune tentative filtrée sur la période.</p>');
}
let anaBusy = false;
async function analyzeTracks(all) {
  if (anaBusy || !sb) return; anaBusy = true;
  const list = S.tracks.filter(t => t.audio_url && (all || !(t.features && isFinite(t.features.lufs))));
  let ok = 0, fail = 0;
  for (let i = 0; i < list.length; i++) {
    const t = list[i], st = $('anaState'); if (st) st.textContent = `Analyse ${i + 1}/${list.length} : ${t.title}…`;
    try {
      const f = await V4.AA.analyzeUrl(t.audio_url);
      const { error } = await sb.from('tracks').update({ features: f }).eq('id', t.id);
      if (error) throw error;
      t.features = f; ok++;
    } catch (e) { fail++; if (missingCol(e)) break; }
    const bar = $('anaBar'); if (bar) bar.style.width = ((i + 1) / list.length * 100) + '%';
  }
  anaBusy = false;
  toast(`${ok} son${ok > 1 ? 's' : ''} analysé${ok > 1 ? 's' : ''}${fail ? ' · ' + fail + ' échec' + (fail > 1 ? 's' : '') + ' (fichier inaccessible ou CORS)' : ''}`);
  if (location.hash.startsWith('#/admin/audio')) route();
}
// l'IA démarre avec l'historique du compte (une fois par compte et par appareil)
async function bootTaste() {
  if (!sb || !S.user) return;
  const done = loadJSON('spotiroh.tasteboot', []); if (done.includes(S.user.id)) return;
  const { data, error } = await sb.from('plays').select('track_id,created_at').eq('user_id', S.user.id).order('created_at', { ascending: false }).limit(500);
  if (error) return;
  taste.boot = false; taste.bootstrap((data || []).filter(r => S.byId.has(r.track_id)));
  saveTaste(); saveJSON('spotiroh.tasteboot', [...done, S.user.id].slice(-8)); refreshAI();
}

/* ---------- V5 : salons de jeu entre amis (Supabase Realtime ; en démo : les onglets du navigateur) ---------- */
const RC = V4.R;
const ROOM_MAX = 12;
// src : la partie pioche dans une source (tout, genre, likes, playlist) ; lens : choix du chrono
const ROOM_GAMES = {
  bt: { name: 'Blind Test', ic: () => I.target, desc: 'Un extrait, 4 choix. Le plus rapide marque le plus, le premier à trouver gagne un bonus.', src: true, lens: [10, 15, 20], len: 15 },
  lyrics: { name: 'Complète les paroles', ic: () => I.mic, desc: 'L\'extrait s\'arrête net : choisis la phrase qui vient juste après.', src: true, lens: [20, 25, 30], len: 25 },
  cover: { name: 'Pochette floue', ic: () => I.disc, desc: 'La pochette se dévoile peu à peu. Trouve le son avant les autres.', src: true, lens: [10, 15, 20], len: 15 },
  more: { name: 'Plus ou moins', ic: () => I.chart, desc: 'Deux sons face à face : lequel a le plus d\'écoutes sur Spotiroh ?', src: true, lens: [8, 10, 15], len: 10 },
  who: { name: 'Qui écoute ça ?', ic: () => I.users, desc: 'Un son tiré des écoutes d\'un joueur passe : devine à qui il appartient.', src: false, lens: [10, 15, 20], len: 15, min: 2 },
};
const RM_DEF = { game: 'bt', src: 'all', guess: 'title', extract: 'chorus', len: 15, n: 10 };
let RM = null; // le salon où je suis
const rmTabId = (() => { let id = sessionStorage.getItem('spotiroh.gid'); if (!id) { id = 'g-' + Math.random().toString(36).slice(2, 10); sessionStorage.setItem('spotiroh.gid', id); } return id; })();
function roomMeta(at) {
  const p = S.user && S.profile;
  return { id: S.user ? S.user.id : rmTabId, name: RC.cleanName(p ? p.username : localStorage.getItem('spotiroh.gname') || 'Invité'), av: p ? p.avatar_url || null : null, col: p ? p.avatar_color || null : null, at, ready: false };
}
// transport : envoyer, recevoir, savoir qui est là
function roomLink(code, on) {
  const name = 'spotiroh-room-' + code;
  if (sb) {
    const ch = sb.channel(name, { config: { broadcast: { self: false, ack: false }, presence: { key: RM.me.id } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => on.msg(payload));
    ch.on('presence', { event: 'sync' }, () => on.presence(Object.values(ch.presenceState()).flat()));
    ch.subscribe(st => {
      if (st === 'SUBSCRIBED') ch.track(RM.me).then(() => on.open(), () => on.fail());
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') on.fail();
    });
    return { send: m => { ch.send({ type: 'broadcast', event: 'm', payload: m }).catch(() => {}); }, track: meta => ch.track(meta).catch(() => {}), close: () => { ch.untrack().catch(() => {}); sb.removeChannel(ch); } };
  }
  const bc = new BroadcastChannel(name), seen = new Map();
  const pres = () => on.presence([RM.me, ...[...seen.values()].map(x => x.p)]);
  const hello = () => bc.postMessage({ t: 'here', from: RM.me.id, p: RM.me });
  const hb = setInterval(() => { hello(); const now = Date.now(); let gone = false; seen.forEach((v, k) => { if (now - v.at > 6500) { seen.delete(k); gone = true; } }); if (gone) pres(); }, 2000);
  bc.onmessage = e => {
    const m = e.data; if (!m || typeof m.from !== 'string') return;
    if (m.t === 'here') { const was = seen.get(m.from); seen.set(m.from, { p: m.p, at: Date.now() }); if (!was || JSON.stringify(was.p) !== JSON.stringify(m.p)) { pres(); if (!was) hello(); } return; }
    if (m.t === 'bye') { seen.delete(m.from); pres(); return; }
    on.msg(m);
  };
  setTimeout(() => { hello(); pres(); on.open(); }, 50);
  return { send: m => bc.postMessage(m), track: () => { hello(); pres(); }, close: () => { clearInterval(hb); try { bc.postMessage({ t: 'bye', from: RM.me.id }); } catch (e) {} bc.close(); } };
}
const rmHost = () => RM && RM.host === RM.me.id;
const rmPlayer = id => RM && RM.players.find(p => p.id === id);
const rmIds = () => RM ? RM.players.map(p => p.id) : [];
function rmSend(m) { if (RM && RM.link) RM.link.send({ ...m, from: RM.me.id }); }
function joinRoom(code, creating) {
  if (RM && RM.code === code) return;
  if (RM) leaveRoom(true);
  RM = { code, kind: RC.codeKind(code), me: roomMeta(creating ? 0 : Date.now()), players: [], host: null, st: null, v: 0, status: 'connecting', clock: new RC.ClockSync(), match: null, rdy: new Set(), timers: [], round: -1, emos: [], chat: [], sugBy: {}, listening: false, localPause: false };
  RM.me.at = creating ? 0 : Date.now();
  const r = RM;
  r.link = roomLink(code, {
    open: () => { if (RM !== r) return; r.status = 'open'; r.openAt = Date.now(); rmPings(); roomDraw(); setTimeout(() => { if (RM === r && !r.st && rmHost()) { if (r.kind === 'jam') jamBecomeDJ(true); else if (r.kind === 'karaoke') rmBroadcast(kInit()); else rmBroadcast({ phase: 'lobby', cfg: { ...RM_DEF, ...loadJSON('spotiroh.rmcfg', {}) } }); } }, 1600); },
    fail: () => { if (RM !== r) return; r.status = 'fail'; roomDraw(); },
    presence: list => { if (RM !== r) return; onPresence(list); },
    msg: m => { if (RM !== r || !RC.valid(m)) return; onRoomMsg(m); },
  });
  roomPill();
}
function leaveRoom(silent) {
  const r = RM; if (!r) return;
  r.timers.forEach(clearTimeout); clearInterval(r.pingT); cancelAnimationFrame(r.raf);
  try { r.link && r.link.close(); } catch (e) {}
  RM = null;
  if (r.kind === 'jam') jamStop(r);
  if (r.kind === 'karaoke') { kRoleStop(r); cancelAnimationFrame(kRaf); }
  if (S.bt && S.bt.multi) btQuit(false);
  roomPill();
  if (!silent) { toast(r.kind === 'karaoke' ? 'Tu as quitté le karaoké' : 'Tu as quitté le salon'); if (/^#\/(salon|jam|karaoke)\//.test(location.hash)) location.hash = r.kind === 'karaoke' ? '#/karaoke' : '#/jeux'; }
}
function onPresence(list) {
  const r = RM, before = r.host, beforeIds = rmIds().join(',');
  r.players = RC.dedupe(list);
  if (!r.players.some(p => p.id === r.me.id)) r.players.push(r.me); // le temps que ma présence arrive
  const idx = r.players.findIndex(p => p.id === r.me.id);
  if (idx >= ROOM_MAX) { toast('Ce salon est complet (' + ROOM_MAX + ' joueurs)'); leaveRoom(true); location.hash = '#/jeux'; return; }
  r.host = RC.electHost(r.players);
  if (r.host !== before && before) { r.clock.reset(); rmPings(); if (rmHost()) { if (r.kind === 'jam') jamBecomeDJ(false); else if (r.kind === 'karaoke') kHostTakeOver(); else hostTakeOver(); } }
  if (rmHost() && r.st && r.kind === 'salon' && (r.st.phase === 'play' || r.st.phase === 'load')) hostCheck();
  if (r.kind === 'karaoke' && r.st) { kOnPresence(); kPeersSync(); }
  // un nouveau venu reçoit l'état du salon
  if (rmHost() && r.st && rmIds().join(',') !== beforeIds) { clearTimeout(r.reT); r.reT = setTimeout(() => { if (RM === r && rmHost()) rmBroadcast({}); }, 400); }
  roomDraw(true);
}
// horloge commune : l'heure de l'hôte, estimée par aller-retour
function rmPings() {
  const r = RM; clearInterval(r.pingT); let n = 0;
  const ping = () => { if (RM !== r) return; if (!rmHost()) rmSend({ t: 'ping', s: performance.now() + performance.timeOrigin }); n++; if (n === 6) { clearInterval(r.pingT); r.pingT = setInterval(ping, 10000); } };
  ping(); r.pingT = setInterval(ping, 1500);
}
const nowMs = () => performance.now() + performance.timeOrigin;
const hostNow = () => rmHost() ? nowMs() : RM.clock.toHost(nowMs());
function onRoomMsg(m) {
  const r = RM;
  if (m.t === 'ping') { if (rmHost()) rmSend({ t: 'pong', to: m.from, s: m.s, h: nowMs() }); return; }
  if (m.t === 'pong') {
    if (m.to !== r.me.id || m.from !== r.host) return;
    const first = !r.clock.ok; r.clock.add(m.s, m.h, nowMs());
    if (first && r.st && (r.st.phase === 'play' || r.kind === 'jam')) applyState(r.st, r.v); // arrivé en pleine manche : on cale l'extrait maintenant
    return;
  }
  if (m.t === 'state') { if (m.v > r.v || (m.v === r.v && m.from === r.host)) applyState(m.st, m.v); return; }
  if (r.kind === 'karaoke' && kOnMsg(m)) return;
  if (m.t === 'ans') { if (rmHost()) hostAnswer(m.from, m.i, m.c, m.ms); return; }
  if (m.t === 'rdy') { if (rmHost() && r.st && r.st.phase === 'load' && m.i === r.match?.i) { r.rdy.add(m.from); hostCheck(); } return; }
  if (m.t === 'emo') { showEmo(m.from, m.e); return; }
  if (m.t === 'chat' || m.t === 'sug' || m.t === 'cmd') { jamOnMsg(m); return; }
}

/* ----- côté hôte : il arbitre la partie et diffuse l'état ----- */
function rmBroadcast(patch) {
  const r = RM; if (!r || !rmHost()) return;
  const st = { ...(r.st || {}), ...patch, m: r.match ? r.match.snapshot() : null };
  r.v++;
  rmSend({ t: 'state', v: r.v, st });
  applyState(st, r.v);
}
function rmLater(f, ms) { const r = RM; const id = setTimeout(() => { if (RM === r) f(); }, ms); r.timers.push(id); return id; }
function rmClear() { RM.timers.forEach(clearTimeout); RM.timers = []; }
async function hostStart() {
  const r = RM; if (!rmHost() || !r.st) return;
  const cfg = r.st.cfg, game = ROOM_GAMES[cfg.game] ? cfg.game : 'bt';
  if (btAll().length < 4) { toast('Il faut au moins 4 sons sur Spotiroh'); return; }
  let rounds = null;
  try { rounds = await partyRounds(game, cfg); } catch (e) { toast('Impossible de préparer la partie pour le moment'); }
  if (RM !== r || !rounds) return;
  r.match = new RC.Match(rounds, { guess: game === 'bt' ? cfg.guess : 'title', len: cfg.len });
  hostLoad();
}
function hostLoad() {
  const r = RM; rmClear();
  r.match.next(); r.rdy = new Set();
  rmBroadcast({ phase: 'load', playAt: null });
  rmLater(hostPlay, 6000); // on n'attend pas indéfiniment un joueur dont le réseau rame
}
function hostCheck() {
  const r = RM; if (!rmHost() || !r.st || !r.match) return;
  if (r.st.phase === 'load' && rmIds().every(id => r.rdy.has(id))) hostPlay();
  else if (r.st.phase === 'play' && r.match.allAnswered(rmIds())) { rmClear(); rmLater(hostReveal, 500); }
}
function hostPlay() {
  const r = RM; if (!r.st || r.st.phase !== 'load') return;
  rmClear();
  rmBroadcast({ phase: 'play', playAt: nowMs() + 1500 });
  rmLater(hostReveal, 1500 + r.match.cfg.len * 1000 + 900);
}
function hostAnswer(pid, i, c, ms) {
  const r = RM; if (!r.st || r.st.phase !== 'play' || !r.match) return;
  if (!rmPlayer(pid)) return;
  if (!r.match.answer(pid, i, c, ms)) return;
  rmBroadcast({});
  hostCheck();
}
function hostReveal() {
  const r = RM; if (!r.st || r.st.phase !== 'play') return;
  rmClear();
  r.match.close(rmIds());
  rmBroadcast({ phase: 'reveal' });
  rmLater(hostNext, 7000);
}
function hostNext() {
  const r = RM; rmClear();
  if (r.match.done) rmBroadcast({ phase: 'end' });
  else hostLoad();
}
function hostLobby() { const r = RM; if (!rmHost()) return; rmClear(); r.match = null; rmBroadcast({ phase: 'lobby', playAt: null }); }
function hostCfg(k, v) {
  const r = RM; if (!rmHost() || !r.st || r.st.phase !== 'lobby' || !(k in RM_DEF)) return;
  if (k === 'game' && !ROOM_GAMES[v]) return;
  const cfg = { ...r.st.cfg, [k]: typeof RM_DEF[k] === 'number' ? Number(v) : v };
  const g = ROOM_GAMES[cfg.game] || ROOM_GAMES.bt;
  if (!g.lens.includes(cfg.len)) cfg.len = g.len;
  saveJSON('spotiroh.rmcfg', cfg);
  rmBroadcast({ cfg });
}
// l'hôte est parti : je reprends là où il en était
function hostTakeOver() {
  const r = RM; if (!r.st) { rmBroadcast({ phase: 'lobby', cfg: { ...RM_DEF, ...loadJSON('spotiroh.rmcfg', {}) } }); return; }
  rmClear();
  if (r.st.m) r.match = RC.Match.from(r.st.m);
  const ph = r.st.phase;
  if (ph === 'load') { r.rdy = new Set(rmIds()); rmLater(hostPlay, 800); }
  else if (ph === 'play') {
    const at = r.localPlayAt || nowMs();
    rmBroadcast({ playAt: at }); // désormais exprimé dans MON horloge
    rmLater(hostReveal, Math.max(300, at + r.match.cfg.len * 1000 + 900 - nowMs()));
  } else if (ph === 'reveal') rmLater(hostNext, 3000);
  toast('Tu es maintenant l\'hôte du salon');
}

/* ----- chez chaque joueur ----- */
function applyState(st, v) {
  const r = RM; if (!r) return;
  if (r.kind === 'jam') { r.st = st; r.v = Math.max(r.v, v); jamApply(); roomDraw(true); roomPill(); return; }
  if (r.kind === 'karaoke') { r.st = st; r.v = Math.max(r.v, v); kApply(); roomDraw(true); roomPill(); return; }
  const prev = r.st; r.st = st; r.v = Math.max(r.v, v);
  if (!rmHost() && st.m) r.match = RC.Match.from(st.m);
  const m = st.m, i = m ? m.i : -1;
  if (st.phase === 'load' && i !== r.round) { r.round = i; r.picked = null; r.localPlayAt = null; rmLoadRound(); }
  if (st.phase === 'play') {
    if (i !== r.round) { r.round = i; r.picked = null; rmLoadRound(); }
    if (rmHost() || r.clock.ok) {
      const at = rmHost() ? st.playAt : r.clock.toLocal(st.playAt);
      if (r.localPlayAt == null || Math.abs(r.localPlayAt - at) > 150) { r.localPlayAt = at; rmSchedulePlay(); }
    }
  }
  if (st.phase === 'end' || st.phase === 'lobby') { if (S.bt && S.bt.multi && (st.phase === 'lobby' || prev?.phase !== 'end')) rmAudioOff(st.phase === 'end'); r.round = -1; }
  if (st.phase === 'reveal' && (prev?.phase !== 'reveal' || (prev.m?.i ?? -1) !== i)) partyReveal();
  if (st.phase === 'lobby') partyTaste();
  const same = prev && prev.phase === st.phase && (prev.m?.i ?? -1) === i;
  roomDraw(same); roomPill();
}
// le lecteur est mis de côté pendant la partie (comme au Blind Test solo), il revient en pause à la fin
function rmAudioOn() {
  if (S.bt && S.bt.multi) return;
  if (S.bt) btQuit(true);
  const prev = S.curId ? { id: S.curId, pos: engine.currentTime, queue: S.queue.slice(), qi: S.qi, ctxKey: S.ctxKey, upNext: S.upNext.slice(), queueOrig: S.queueOrig } : null;
  if (S.radio) radioStop(true);
  if (S.flow) { S.flowOff = S.flow; S.flow = null; document.documentElement.classList.remove('flowing'); }
  endListen('switch');
  S.bt = { multi: true, prev, phase: 'play', rounds: [], results: [] };
  S.curId = null; LS = null;
  document.documentElement.classList.add('bt');
  $('queue').hidden = true; $('np').hidden = true; if (S.focus) toggleFocus(false);
  updatePlayer(); media(null); renderSidePanel(); refreshFlowUI();
}
function rmAudioOff(keepEnd) { if (keepEnd) { setTimeout(() => { if (S.bt && S.bt.multi && (!RM || RM.st?.phase !== 'play')) btQuit(false); }, 4000); return; } btQuit(false); }
function rmLoadRound() {
  clearTimeout(RM.playT);
  const r = RM, rd = r.match && r.match.round; if (!rd) return;
  const i = r.match.i, a = rmAud(rd);
  const ready = () => { if (!RM || RM !== r || r.round !== i) return; if (rmHost()) { r.rdy.add(r.me.id); hostCheck(); } else rmSend({ t: 'rdy', i }); };
  if (!a) { // jeu sans extrait (pochette, plus ou moins) : la musique de chacun continue
    r.loadOk = false;
    if (rd.cover) { let done = false; const fin = () => { if (!done) { done = true; ready(); } }; const img = new Image(); img.onload = img.onerror = fin; img.src = rd.cover; setTimeout(fin, 5000); }
    else ready();
    return;
  }
  rmAudioOn();
  const t = S.byId.get(a.id);
  r.loadOk = !!(t && t.audio_url);
  if (!r.loadOk) { ready(); return; }
  engine.load(engineTrack(t), { offset: a.start, autoplay: false });
  const t0 = Date.now();
  const poll = () => {
    if (!RM || RM.round !== i) return;
    const el = engine.active && engine.active.el;
    if ((el && el.readyState >= 3) || Date.now() - t0 > 5000) { ready(); return; }
    setTimeout(poll, 120);
  };
  poll();
}
// l'extrait d'une manche : Blind Test → le son à deviner ; autres jeux → rd.audio (ou rien)
const rmAud = rd => rd.kind ? rd.audio || null : { id: rd.track.id, start: rd.start };
function rmSchedulePlay() {
  const r = RM, i = r.round;
  clearTimeout(r.playT);
  const go = () => {
    if (!RM || RM.round !== i || RM.st.phase !== 'play') return;
    const late = (nowMs() - r.localPlayAt) / 1000, rd = r.match.round, a = rd && rmAud(rd);
    if (!a) return;
    if (a.stop && a.start + late >= a.stop) return; // arrivé trop tard pour cet extrait
    if (late > 0.35) engine.seek(a.start + late);
    engine.play();
  };
  const wait = r.localPlayAt - nowMs();
  if (wait > 0) r.playT = setTimeout(go, wait); else go();
  rmLoop();
}
function rmLoop() {
  const r = RM; cancelAnimationFrame(r.raf);
  const step = () => {
    if (!RM || RM !== r || r.st.phase !== 'play') return;
    const total = r.match.cfg.len * 1000, el = nowMs() - r.localPlayAt;
    const left = Math.max(0, total - Math.max(0, el)), k = left / total;
    const ring = $('rmRing'); if (ring) ring.style.strokeDashoffset = String(339.3 * (1 - k));
    const sec = $('rmLeft'); if (sec) { const s = el < 0 ? '…' : String(Math.ceil(left / 1000)); if (sec.textContent !== s) sec.textContent = s; }
    const stage = $('rmStage'); if (stage) { stage.classList.toggle('hurry', el > 0 && left < 4000); stage.classList.toggle('waiting', el < 0); }
    const cov = $('rmCover'); if (cov) cov.style.setProperty('--b', (el < 0 ? 40 : 40 * Math.pow(k, 1.4)).toFixed(1) + 'px');
    const rd = r.match.round, a = rd && rmAud(rd);
    if (a && a.stop && r.loadOk && el > 0 && engine.currentTime >= a.stop - 0.15 && !engine.paused) engine.pause(); // « Complète les paroles » : on coupe juste avant la phrase
    r.raf = requestAnimationFrame(step);
  };
  r.raf = requestAnimationFrame(step);
}
function rmAnswer(c) {
  const r = RM; if (!r || !r.st || r.st.phase !== 'play' || r.picked != null) return;
  const rd = r.match && r.match.round; if (!rd || c >= rd.choices.length || (rd.skip || []).includes(r.me.id)) return;
  const ms = Math.max(0, nowMs() - (r.localPlayAt || nowMs()));
  if (ms <= 0 && r.localPlayAt > nowMs()) return; // l'extrait n'a pas commencé
  r.picked = c;
  try { navigator.vibrate && navigator.vibrate(12); } catch (e) {}
  if (rmHost()) hostAnswer(r.me.id, r.match.i, c, ms); else { rmSend({ t: 'ans', i: r.match.i, c, ms: Math.round(ms) }); roomDraw(true); }
}
function rmBroken() { const r = RM; if (r && r.st?.phase === 'play') toast('Ce son ne se charge pas chez toi : réponds quand même !'); }
function rmKey(e) {
  const r = RM; if (!r || !r.st || !location.hash.startsWith('#/salon/')) return false;
  if (r.st.phase === 'play' && /^[1-4]$/.test(e.key)) { e.preventDefault(); rmAnswer(Number(e.key) - 1); return true; }
  return false;
}
let emoLast = 0;
function sendEmo(e) {
  if (!RM || !RC.EMOJIS.includes(e) || Date.now() - emoLast < 700) return;
  emoLast = Date.now(); rmSend({ t: 'emo', e }); showEmo(RM.me.id, e);
}
function showEmo(from, e) {
  if (!RC.EMOJIS.includes(e)) return;
  const box = $('rmEmos'); if (!box) return;
  const p = rmPlayer(from), el = document.createElement('span');
  el.className = 'rm-emo'; el.style.left = (10 + Math.random() * 80) + '%';
  el.innerHTML = `<b>${e}</b><small>${esc(p ? p.name : '')}</small>`;
  box.appendChild(el); setTimeout(() => el.remove(), 2600);
}

/* ----- affichage ----- */
const rmAv = (p, size = 36) => avatar(p ? { avatar_url: p.av, avatar_color: p.col, username: p.name } : null, size);
function rmShareUrl() { return location.origin + location.pathname + '#/' + RM.kind + '/' + RM.code; }
function rmShare() {
  const url = rmShareUrl(), txt = RM.kind === 'jam' ? `Viens écouter avec moi sur Spotiroh, en direct (Jam ${RM.code}) !` : RM.kind === 'karaoke' ? `Viens chanter avec moi au karaoké Spotiroh (code ${RM.code}) 🎤` : `Rejoins mon salon Spotiroh (code ${RM.code}) : on joue au ${ROOM_GAMES[RM.st?.cfg?.game || 'bt'].name} !`;
  if (navigator.share) navigator.share({ title: 'Salon Spotiroh', text: txt, url }).catch(() => {});
  else copyText(url, 'Lien du salon copié : envoie-le à tes amis');
}
function roomDraw(soft) {
  const box = $('roomBox'); if (!box) return;
  if (RM && RM.kind === 'jam') { jamDraw(box); return; }
  if (RM && RM.kind === 'karaoke') { kDraw(box); return; }
  const y = scrollY;
  box.innerHTML = roomHtml();
  if (soft) scrollTo(0, y);
  if (RM && RM.st && RM.st.phase === 'play') rmLoop();
}
function roomHtml() {
  const r = RM;
  if (!r) return '';
  if (r.status === 'connecting' || (r.status === 'open' && !r.st)) return `<div class="empty"><span class="spin"></span><p>Connexion au salon <b>${esc(r.code)}</b>…</p></div>`;
  if (r.status === 'fail') return `<div class="empty"><p>Impossible de rejoindre le salon pour l'instant (réseau).</p><div class="row" style="justify-content:center"><button class="pill" data-rmretry>Réessayer</button><a class="pill ghost" href="#/jeux">Retour</a></div></div>`;
  const ph = r.st.phase;
  if (ph === 'lobby') return rmLobbyHtml();
  if (ph === 'end') return rmEndHtml();
  return rmGameHtml();
}
function rmPlayersHtml(mode) {
  const r = RM, m = r.match, st = m ? m.standings(r.players) : [];
  const score = id => (st.find(s => s.id === id) || { score: 0 }).score;
  const list = mode === 'game' ? r.players.slice().sort((a, b) => score(b.id) - score(a.id)) : r.players;
  return `<ul class="rm-players ${mode}">${list.map(p => {
    const a = m && m.ans[p.id], answered = r.st.phase === 'play' && a;
    const tag = p.id === r.host ? `<span class="rm-host" title="Hôte">${I.crown}</span>` : '';
    const right = mode === 'game' ? (r.st.phase === 'reveal' && a ? `<span class="rm-gain ${a.ok ? 'ok' : 'no'}">${a.ok ? '+' + num(a.pts) : '0'}</span>` : answered ? `<span class="rm-done" title="A répondu">${I.check || '✓'}</span>` : '') + `<b class="rm-sc">${num(score(p.id))}</b>` : p.ready || p.id === r.host ? `<span class="rm-ready">${p.id === r.host ? 'Hôte' : 'Prêt'}</span>` : '<span class="rm-wait">En attente</span>';
    return `<li class="${p.id === r.me.id ? 'me' : ''}">${rmAv(p, mode === 'game' ? 30 : 40)}<span class="rm-name">${esc(p.name)}${p.id === r.me.id ? ' <small>(toi)</small>' : ''}${tag}</span>${right}</li>`;
  }).join('')}</ul>`;
}
function rmLobbyHtml() {
  const r = RM, host = rmHost(), c = { ...RM_DEF, ...r.st.cfg }, g = ROOM_GAMES[c.game] || ROOM_GAMES.bt;
  if (!ROOM_GAMES[c.game]) c.game = 'bt';
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-rmcfg="${k}:${esc(v)}" class="${String(c[k]) === String(v) ? 'on' : ''}" ${host ? '' : 'disabled'}>${l}</button>`).join('')}</div>`;
  const srcs = btSources().filter(s => s.k === 'all' || s.k.startsWith('g:') || (host && (s.k === 'likes' || s.k.startsWith('pl:'))));
  const srcLabel = (btSources().find(s => s.k === c.src) || { l: 'Tout Spotiroh' }).l;
  const alone = r.players.length < 2;
  return `<div class="rm-lobby">
    <div class="rm-head">
      <div><small class="ai-k">${I.users}Salon de jeu</small><h1>Salon <span class="rm-code">${esc(r.code)}</span></h1><p class="muted">${alone ? 'Tu es seul pour l\'instant : envoie le code ou le lien à tes amis.' : r.players.length + ' joueurs dans le salon.'}</p></div>
      <div class="row"><button class="pill" data-rmshare>${I.share} Inviter</button><button class="chip" data-rmcopy>Copier le code</button></div>
    </div>
    ${!S.user ? `<label class="rm-guest"><span>Ton pseudo</span><input class="input" id="rmName" maxlength="24" value="${esc(r.me.name === 'Invité' ? '' : r.me.name)}" placeholder="Invité" autocomplete="nickname"></label>` : ''}
    <div class="rm-grid">
      <div class="rm-card"><h3>Joueurs <small>${r.players.length}/${ROOM_MAX}</small></h3>${rmPlayersHtml('lobby')}</div>
      <div class="rm-card">
        <h3>Jeu</h3>
        ${host ? `<div class="rm-games">${Object.entries(ROOM_GAMES).map(([k, x]) => `<button class="rm-game ${k === c.game ? 'on' : ''}" data-rmcfg="game:${k}"><span class="mode-ic">${x.ic()}</span><div><b>${x.name}</b><small>${x.desc}</small></div></button>`).join('')}</div>`
          : `<div class="rm-game on"><span class="mode-ic">${g.ic()}</span><div><b>${g.name}</b><small>${g.desc}</small></div></div>`}
        ${c.game === 'who' ? partyTasteHtml() : ''}
        ${host ? `<div class="bt-opts rm-opts">
          ${g.src ? `<div class="bt-opt"><h3>Source</h3><div class="gchips">${srcs.map(s => `<button class="chip ${c.src === s.k ? 'on' : ''}" data-rmcfg="src:${esc(s.k)}">${esc(s.l)}</button>`).join('')}</div></div>` : ''}
          ${c.game === 'bt' ? `<div class="bt-opt"><h3>Trouver</h3>${seg('guess', [['title', 'Le titre'], ['artist', 'L\'artiste']])}</div>
          <div class="bt-opt"><h3>Extrait</h3>${seg('extract', [['start', 'Début'], ['chorus', 'Refrain'], ['random', 'Au hasard']])}</div>` : ''}
          <div class="bt-opt"><h3>Chrono</h3>${seg('len', g.lens.map(n => [n, n + ' s']))}</div>
          <div class="bt-opt"><h3>Manches</h3>${seg('n', [[5, '5'], [10, '10'], [15, '15']])}</div>
        </div>` : `<p class="muted rm-cfgtxt">${g.src ? esc(srcLabel) + ' · ' : ''}${c.game === 'bt' ? `trouver ${c.guess === 'artist' ? 'l\'artiste' : 'le titre'} · extrait ${({ start: 'du début', chorus: 'du refrain', random: 'au hasard' })[c.extract]} · ` : ''}${c.len} s · ${c.n} manches</p>`}
      </div>
    </div>
    <div class="row bt-go">${host ? `<button class="pill big" data-rmstart>${I.play} Lancer la partie</button><small class="muted">${alone ? (c.game === 'who' ? 'Ce jeu se joue à 2 ou plus.' : 'Tu peux lancer seul pour essayer.') : ['bt', 'lyrics', 'who'].includes(c.game) ? 'Tout le monde entend le même extrait au même moment.' : 'Tout le monde voit la même manche au même moment.'}</small>` : `<button class="pill big ${r.me.ready ? 'ghost' : ''}" data-rmready>${r.me.ready ? 'Je ne suis plus prêt' : 'Je suis prêt'}</button><small class="muted">L'hôte lance la partie. Monte le son !</small>`}<button class="chip" data-rmleave>Quitter le salon</button></div>
  </div>`;
}
function rmGameHtml() {
  const r = RM, m = r.match, rd = m && m.round; if (!rd) return '';
  const ph = r.st.phase, reveal = ph === 'reveal', kind = rd.kind || 'bt', guess = m.cfg.guess;
  const t = S.byId.get((rd.song || rd.track).id);
  const mine = m.ans[r.me.id], picked = mine ? mine.c : r.picked;
  const skip = (rd.skip || []).includes(r.me.id);
  const label = c => kind === 'bt' && guess === 'artist' ? esc(c.artist) : esc(c.title);
  const who = i => reveal ? r.players.filter(p => m.ans[p.id] && m.ans[p.id].c === i).map(p => rmAv(p, 22)).join('') : '';
  const lock = reveal || picked != null || ph !== 'play' || skip;
  const cls = i => reveal ? (m.isRight(i) ? 'right' : picked === i ? 'wrong' : 'dim') : picked === i ? 'picked' : '';
  const choices = kind === 'more'
    ? `<div class="pm-duel">${rd.choices.map((c, i) => { const x = S.byId.get(c.id) || c; return `<button class="bt-choice pm-card ${cls(i)}" data-rmans="${i}" ${lock ? 'disabled' : ''}>${art(x)}<kbd>${i + 1}</kbd><b>${esc(c.title)}</b><small>${esc(c.artist)}</small><span class="pm-plays">${reveal ? num(c.plays) + ' écoute' + (c.plays > 1 ? 's' : '') : '? écoutes'}</span><span class="rm-who">${who(i)}</span></button>`; }).join('<span class="pm-vs">VS</span>')}</div>`
    : `<div class="bt-choices ${kind === 'lyrics' ? 'ly-choices' : ''}">${rd.choices.map((c, i) => `<button class="bt-choice ${cls(i)}" data-rmans="${i}" ${lock ? 'disabled' : ''}><kbd>${i + 1}</kbd><span>${label(c)}</span><span class="rm-who">${who(i)}</span></button>`).join('')}</div>`;
  const ask = ph === 'load' ? 'Préparez-vous…'
    : kind === 'lyrics' ? `<div class="ly-prompt"><small>${esc(rd.song.title)}${rd.song.artist ? ' · ' + esc(rd.song.artist) : ''}</small><p>« ${esc(rd.prompt)} »</p><b>Et ensuite ?</b></div>`
    : kind === 'cover' ? 'Quel son se cache derrière cette pochette ?'
    : kind === 'more' ? 'Lequel a le plus d\'écoutes ?'
    : kind === 'who' ? (skip ? 'C\'est ton son ! Les autres cherchent à qui il appartient.' : 'Qui écoute ce son ?')
    : guess === 'artist' ? 'Qui chante ?' : 'Quel est ce son ?';
  const need = r.players.filter(p => !(rd.skip || []).includes(p.id));
  const waitN = need.filter(p => !m.ans[p.id] && !(p.id === r.me.id && picked != null)).length;
  const owner = kind === 'who' ? rmPlayer(rd.track.id) || { name: rd.track.title } : null;
  const verdict = !reveal ? '' : skip ? '<div class="bt-verdict"><b>Ton son !</b></div>' : mine ? `<div class="bt-verdict ${mine.ok ? 'ok' : 'no'}"><b>${mine.ok ? (mine.pts > 200 ? 'Le plus rapide !' : 'Bien joué !') : 'Raté'}</b>${mine.pts ? `<span>+${num(mine.pts)} pts</span>` : ''}</div>` : '<div class="bt-verdict no"><b>Pas de réponse</b></div>';
  const answer = kind === 'lyrics' ? `<h2>« ${esc(rd.track.title)} »</h2><p>${esc(rd.song.title)}</p>`
    : kind === 'who' ? `<h2>C'est le son de ${esc(owner.name)}</h2><p>${t ? esc(t.title) + ' · ' + esc(artistText(t)) : ''}</p>`
    : t ? `<h2>${esc(t.title)}</h2><p>${esc(artistText(t))}</p>` : '';
  const timer = `<svg class="bt-timer" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" class="trk"/><circle cx="60" cy="60" r="54" class="bar" id="rmRing" style="stroke-dashoffset:0"/></svg>`;
  const stage = kind === 'cover'
    ? `<div class="pf-cover ${reveal ? 'clear' : ''}" id="rmCover"><img src="${esc(rd.cover)}" alt="" draggable="false"></div>${reveal ? '' : timer + `<span class="bt-left" id="rmLeft">${ph === 'load' ? '…' : ''}</span>`}`
    : reveal && t && kind !== 'more' ? `<div class="bt-cover">${art(t)}</div>`
    : reveal ? `<span class="bt-left">${I.check || '✓'}</span>`
    : timer + (kind === 'more' ? '' : '<div class="bt-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>') + `<span class="bt-left" id="rmLeft">${ph === 'load' ? '…' : ''}</span>`;
  const status = reveal ? (m.done ? 'Résultats dans un instant…' : 'Manche suivante dans un instant…')
    : ph === 'load' ? (rmAud(rd) ? 'Chargement de l\'extrait chez tout le monde…' : 'Préparation de la manche…')
    : skip ? 'Tu ne réponds pas à cette manche : regarde les autres chercher…'
    : picked != null ? `Réponse envoyée · en attente de ${waitN} joueur${waitN > 1 ? 's' : ''}`
    : `Touches 1 à ${rd.choices.length} pour répondre`;
  return `<div class="bt-game rm-match k-${kind} ${reveal ? 'is-reveal' : ''}">
    <div class="bt-top"><span class="bt-round">Manche <b>${m.i + 1}</b>/${m.rounds.length}</span><span class="rm-codesm">${esc((ROOM_GAMES[kind] || ROOM_GAMES.bt).name)} · Salon ${esc(r.code)}</span><button class="chip" data-rmleave>Quitter</button></div>
    <div class="rm-play">
      <div class="rm-main">
        <div class="bt-stage ${kind === 'more' ? 'sm' : ''}" id="rmStage">
          ${stage}
          <div class="rm-emos" id="rmEmos" aria-hidden="true"></div>
        </div>
        ${reveal ? `<div class="bt-answer">${answer}${verdict}</div>` : kind === 'lyrics' && ph !== 'load' ? ask : `<h2 class="bt-ask">${ask}</h2>`}
        ${choices}
        <div class="rm-status muted">${status}</div>
        <div class="rm-react">${RC.EMOJIS.map(e => `<button data-rmemo="${e}" aria-label="Réaction ${e}">${e}</button>`).join('')}${reveal && t ? `<button class="ic heart ${S.likes.has(t.id) ? 'on' : ''}" data-like="${esc(t.id)}" aria-label="J'aime">${S.likes.has(t.id) ? I.heartF : I.heart}</button>` : ''}</div>
      </div>
      <aside class="rm-side"><h3>Classement</h3>${rmPlayersHtml('game')}</aside>
    </div>
  </div>`;
}
function rmEndHtml() {
  const r = RM, m = r.match; if (!m) return rmLobbyHtml();
  const st = m.standings(r.players).filter(s => rmPlayer(s.id) || s.score > 0);
  const name = id => { const p = rmPlayer(id); return p ? p.name : 'Parti'; };
  const pod = st.slice(0, 3), medal = ['🥇', '🥈', '🥉'];
  const mePos = st.findIndex(s => s.id === r.me.id);
  const ids = [...new Set(m.rounds.map(x => (x.song || x.track).id))].filter(id => S.byId.has(id)); ctx('rm-recap', ids);
  return `<div class="bt-end rm-end">
    <div class="bt-res"><small>Partie terminée · Salon ${esc(r.code)}</small><h1>${mePos === 0 ? 'Tu gagnes !' : esc(name(st[0]?.id)) + ' gagne !'}</h1>
      <ol class="rm-podium">${pod.map((s, i) => `<li class="p${i + 1}">${rmAv(rmPlayer(s.id), i === 0 ? 64 : 48)}<b>${medal[i]} ${esc(name(s.id))}</b><span>${num(s.score)} pts</span><small>${s.ok}/${m.rounds.length} · série ×${s.best}</small></li>`).join('')}</ol>
      ${st.length > 3 ? `<ol class="rm-rest" start="4">${st.slice(3).map(s => `<li><span>${esc(name(s.id))}</span><b>${num(s.score)} pts</b></li>`).join('')}</ol>` : ''}
      <div class="row">${rmHost() ? `<button class="pill" data-rmagain>${I.rep} Rejouer</button>` : '<span class="muted">L\'hôte peut relancer une partie.</span>'}<button class="pill ghost" data-rmleave>Quitter le salon</button></div></div>
    <h2 class="sec-h">Les sons de la partie</h2>
    <ol class="list">${ids.map((id, i) => { const t = S.byId.get(id); if (!t) return ''; return `<li class="trk" data-tid="${esc(t.id)}"><span class="n" data-n="${i + 1}">${i + 1}</span>${art(t)}<button class="t" data-play="${esc(t.id)}" data-ctx="rm-recap"><b>${esc(t.title)}</b><span>${esc(artistText(t))}</span></button></li>`; }).join('')}</ol>
  </div>`;
}
// pastille « salon en cours » quand on navigue ailleurs
function roomPill() {
  let el = $('roomPill');
  const show = RM && !location.hash.startsWith('#/' + RM.kind + '/');
  if (!show) { if (el) el.hidden = true; return; }
  if (!el) { el = document.createElement('a'); el.id = 'roomPill'; el.className = 'room-pill'; document.body.appendChild(el); }
  const st = RM.st, m = RM.match;
  el.href = '#/' + RM.kind + '/' + RM.code; el.hidden = false;
  if (RM.kind === 'karaoke') { const c = st && st.cur && st.phase === 'sing' ? S.byId.get(st.cur.id) : null; el.innerHTML = `${I.mic}<span>Karaoké <b>${esc(RM.code)}</b>${c ? ' · ' + esc(st.cur.name) + ' chante' : ''}</span><b class="rp-go">Revenir</b>`; return; }
  if (RM.kind === 'jam') { const t = st && st.jam && S.byId.get(st.jam.id); el.innerHTML = `${I.disc}<span>Jam <b>${esc(RM.code)}</b>${t ? ' · ' + esc(t.title) : ''}</span><b class="rp-go">Revenir</b>`; return; }
  el.innerHTML = `${I.users}<span>Salon <b>${esc(RM.code)}</b>${st && m && st.phase !== 'lobby' && st.phase !== 'end' ? ` · manche ${m.i + 1}/${m.rounds.length}` : st?.phase === 'end' ? ' · partie finie' : ''}</span><b class="rp-go">Revenir</b>`;
}
addEventListener('hashchange', roomPill);
function vSalon(code) {
  const c = RC.normCode(code || '');
  if (!c) { toast('Code de salon invalide'); location.hash = '#/jeux'; return null; }
  if (!S.loaded) return '';
  if (RC.codeKind(c) !== 'salon') { location.replace('#/' + RC.codeKind(c) + '/' + c); return null; }
  if (c !== (code || '')) { location.replace('#/salon/' + c); return null; }
  joinRoom(c, RM_CREATE === c);
  RM_CREATE = null;
  onMount(() => { roomPill(); if (RM && RM.st && RM.st.phase === 'play') rmLoop(); });
  return `<section class="band"><div id="roomBox">${roomHtml()}</div></section>`;
}
let RM_CREATE = null;
function createRoom(kind = 'salon') { const c = RC.makeCode(Math.random, kind); RM_CREATE = c; if (RM) leaveRoom(true); location.hash = '#/' + kind + '/' + c; }
function vJeux() {
  if (!S.loaded) return '';
  const best = loadJSON('spotiroh.btbest', null), req = S.fr && S.fr.incoming ? S.fr.incoming.length : 0;
  const live = RM ? `<a class="cm-live" href="#/${RM.kind}/${esc(RM.code)}"><span class="live-dot"></span><span><b>${RM.kind === 'jam' ? 'Jam' : RM.kind === 'karaoke' ? 'Karaoké' : 'Salon'} ${esc(RM.code)} en cours</b><small>${RM.players.length} ${RM.players.length > 1 ? 'personnes' : 'personne'} · touche pour revenir</small></span><span class="pill">Revenir</span></a>` : '';
  return `<section class="band cm">
    <header class="cm-head"><small class="ai-k">${I.users}Communauté</small><h1>Jams & jeux</h1><p>Écoute en direct ou joue avec tes amis. Envoie le code : tout le monde vit la même chose au même moment.</p></header>
    ${live}
    <div class="cm-duo">
      <button class="cm-big jam" data-rmcreate="jam"><span class="cm-ic">${I.disc}</span><span class="cm-txt"><b>Lancer une Jam</b><small>Tu choisis les sons, tes amis écoutent avec toi en direct, proposent des sons et discutent.</small></span><span class="cm-go">${I.play}</span></button>
      <button class="cm-big play" data-rmcreate="salon"><span class="cm-ic">${I.target}</span><span class="cm-txt"><b>Créer un salon de jeu</b><small>${Object.keys(ROOM_GAMES).length} jeux au choix, jusqu'à ${ROOM_MAX} joueurs. Le plus rapide gagne.</small></span><span class="cm-go">${I.play}</span></button>
    </div>
    <a class="cm-kara" href="#/karaoke"><span class="cm-ic">${I.mic}</span><span class="cm-txt"><b>Karaoké</b><small>Chante sur n'importe quel son : la voix est retirée, les paroles défilent en grand. À la maison sur un seul écran, ou en ligne chacun chez soi.</small></span><span class="cm-kara-b"><span class="chip">À la maison</span><span class="chip">En ligne</span></span><span class="cm-go">${I.play}</span></a>
    <form class="cm-join" id="rmJoin" autocomplete="off"><span class="cm-join-l">${I.link}<span>Un ami t'a donné un code ?</span></span><input class="input" name="code" placeholder="K7QX2" maxlength="60" aria-label="Code de la Jam, du salon ou du karaoké" autocapitalize="characters" spellcheck="false"><button class="pill">Rejoindre</button></form>
    <div class="hd cm-h"><h2>Jeux en salon</h2><small class="muted">Choisis un jeu : le salon s'ouvre directement dessus</small></div>
    <div class="cm-games">${Object.entries(ROOM_GAMES).map(([k, g]) => `<button class="cm-game g-${k}" data-rmcreate="salon" data-rmgame="${k}"><span class="cm-ic">${g.ic()}</span><span class="cm-txt"><b>${g.name}</b><small>${g.desc}</small></span><span class="g-tag">${g.min ? g.min + ' joueurs min.' : 'Seul ou à plusieurs'}</span></button>`).join('')}</div>
    <div class="cm-more">
      <a class="cm-row" href="#/blindtest"><span class="cm-ic">${I.target}</span><span class="cm-txt"><b>Blind Test solo</b><small>${best ? 'Ton record : ' + num(best.score) + ' pts' : 'Entraîne ton oreille avant d\'affronter tes amis'}</small></span><span class="cm-chev" aria-hidden="true">›</span></a>
      <a class="cm-row friends" href="#/friends"><span class="cm-ic">${I.users}</span><span class="cm-txt"><b>Amis</b><small>${req ? req + ' demande' + (req > 1 ? 's' : '') + ' en attente' : 'Ajoute tes potes et vois ce qu\'ils écoutent'}</small></span>${req ? `<span class="badge">${req}</span>` : '<span class="cm-chev" aria-hidden="true">›</span>'}</a>
    </div>
  </section>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-rmcreate],[data-rmstart],[data-rmans],[data-rmcfg],[data-rmleave],[data-rmshare],[data-rmcopy],[data-rmready],[data-rmagain],[data-rmemo],[data-rmretry]');
  if (!t) return;
  const d = t.dataset;
  if ('rmcreate' in d) { if (d.rmgame && ROOM_GAMES[d.rmgame]) { const c = { ...RM_DEF, ...loadJSON('spotiroh.rmcfg', {}), game: d.rmgame }; if (!ROOM_GAMES[c.game].lens.includes(c.len)) c.len = ROOM_GAMES[c.game].len; saveJSON('spotiroh.rmcfg', c); } createRoom(['jam', 'karaoke'].includes(d.rmcreate) ? d.rmcreate : 'salon'); return; }
  if (!RM) return;
  if ('rmstart' in d) { if (rmHost()) { t.disabled = true; hostStart().finally(() => { t.disabled = false; }); } return; }
  if ('rmans' in d) { rmAnswer(Number(d.rmans)); return; }
  if ('rmcfg' in d) { const [k, ...v] = d.rmcfg.split(':'); hostCfg(k, v.join(':')); return; }
  if ('rmleave' in d) { leaveRoom(false); return; }
  if ('rmshare' in d) { rmShare(); return; }
  if ('rmcopy' in d) { copyText(RM.code, 'Code copié : ' + RM.code); return; }
  if ('rmready' in d) { RM.me.ready = !RM.me.ready; RM.link.track(RM.me); try { engine.ensureGraph && engine.ensureGraph(); engine.ctx && engine.ctx.resume && engine.ctx.resume().catch(() => {}); } catch (x) {} roomDraw(true); return; }
  if ('rmagain' in d) { hostLobby(); return; }
  if ('rmemo' in d) { sendEmo(d.rmemo); return; }
  if ('rmretry' in d) { const c = RM.code; leaveRoom(true); joinRoom(c, false); roomDraw(); return; }
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'rmJoin') return;
  e.preventDefault();
  const c = RC.normCode(e.target.code.value);
  if (!c) { toast('Code invalide : 5 lettres et chiffres, par exemple K7QX2'); return; }
  location.hash = '#/' + RC.codeKind(c) + '/' + c;
});
document.addEventListener('change', e => {
  if (e.target.id !== 'rmName' || !RM) return;
  const n = RC.cleanName(e.target.value); localStorage.setItem('spotiroh.gname', n);
  RM.me.name = n; RM.link.track(RM.me); roomDraw(true);
});
addEventListener('pagehide', () => { if (RM) try { RM.link.close(); } catch (e) {} });

/* ---------- V5 : Jams — écouter ensemble en direct (le DJ est l'hôte du salon) ---------- */
const jamGuest = () => !!(RM && RM.kind === 'jam' && !rmHost() && RM.listening);
const jamOn = () => !!(RM && RM.kind === 'jam' && RM.status === 'open');
// l'état que le DJ diffuse : quel son, où on en est (dans SON horloge), pause, la suite
function jamSnap() {
  const id = S.bt ? null : S.curId;
  const ids = S.radio || S.bt ? [] : [...S.upNext, ...S.queue.slice(S.qi + 1)].filter(x => x !== id).slice(0, 6);
  return { id, pos: id ? engine.currentTime : 0, at: nowMs(), paused: !id || engine.paused, open: !!RM.open, radio: !!S.radio, next: ids.map(x => ({ id: x, by: RM.sugBy[x] || null })) };
}
let jamPokeT = 0;
function jamPoke() {
  if (!jamOn() || !rmHost()) return;
  clearTimeout(jamPokeT);
  jamPokeT = setTimeout(() => { if (jamOn() && rmHost()) rmBroadcast({ jam: jamSnap() }); }, 120);
}
// je deviens le DJ : à la création, ou quand le DJ précédent s'en va
function jamBecomeDJ(fresh) {
  const r = RM; if (!r) return;
  const j = r.st && r.st.jam;
  if (!fresh && j && r.listening) {
    // je reprends la file là où l'ancien DJ l'avait laissée
    S.queue = [S.curId, ...(j.next || []).map(x => x.id)].filter(id => id && S.byId.has(id)); S.qi = 0; S.upNext = [];
    (j.next || []).forEach(x => { if (x.by) r.sugBy[x.id] = x.by; });
    r.open = !!j.open; engine.invalidateNext(); renderQueue();
    toast('Tu es maintenant le DJ de la Jam');
  }
  r.listening = true; r.localPause = false; r.prev = null;
  clearInterval(r.syncT); clearInterval(r.hbT);
  r.hbT = setInterval(() => { if (RM === r && rmHost()) rmBroadcast({ jam: jamSnap() }); }, 3000);
  rmBroadcast({ jam: jamSnap() });
}
// un invité rejoint l'écoute (il faut un geste : un clic) ; son lecteur est mis de côté
function jamListen() {
  const r = RM; if (!r || rmHost() || r.listening) return;
  if (S.bt) btQuit(true);
  r.prev = S.curId ? { id: S.curId, pos: engine.currentTime, queue: S.queue.slice(), qi: S.qi, ctxKey: S.ctxKey, upNext: S.upNext.slice(), queueOrig: S.queueOrig } : null;
  if (S.radio) radioStop(true);
  if (S.flow) { S.flowOff = S.flow; S.flow = null; document.documentElement.classList.remove('flowing'); }
  endListen('switch');
  try { engine.ensureGraph && engine.ensureGraph(); engine.ctx && engine.ctx.resume && engine.ctx.resume().catch(() => {}); } catch (e) {}
  r.listening = true; r.localPause = false; r.loadedAt = 0;
  clearInterval(r.syncT);
  r.syncT = setInterval(() => { if (RM === r && !rmHost()) jamSync(); }, 2000);
  jamSync();
  refreshFlowUI(); roomDraw();
}
function jamApply() {
  const r = RM, j = r.st && r.st.jam; if (!j) return;
  if (!rmHost()) r.open = !!j.open;
  if (jamGuest() && r.clock.ok) jamSync();
}
// l'invité suit le DJ : même son, même seconde (on recale au-delà de 0,6 s d'écart)
function jamSync(hard) {
  const r = RM, j = r && r.st && r.st.jam; if (!j || !jamGuest()) return;
  if (!j.id) { if (!engine.paused) engine.pause(); return; }
  const t = S.byId.get(j.id); if (!t || !t.audio_url) return;
  const exp = RC.jamPos(j, hostNow());
  const want = !j.paused && !r.localPause;
  if (engine.track?.id !== j.id || S.curId !== j.id) {
    endListen('switch');
    if (S.curId && S.curId !== j.id) pushHistory(S.curId);
    S.curId = j.id; S.queue = [j.id]; S.qi = 0; S.upNext = []; S.ctxKey = null;
    r.loadedAt = Date.now();
    engine.load(engineTrack(t), { offset: Math.max(0, exp + (want ? 0.35 : 0)), autoplay: want });
    beginListen(t, 'jam');
    afterTrackChange(t);
    return;
  }
  if (!want) { if (!engine.paused) engine.pause(); if (!r.localPause && Math.abs(engine.currentTime - exp) > 1) engine.seek(exp); return; } // en pause : on se cale quand même pour la reprise
  if (engine.paused) engine.play();
  const settling = Date.now() - (r.loadedAt || 0) < 2500 || document.documentElement.classList.contains('buffering');
  if ((hard || !settling) && Math.abs(engine.currentTime - exp) > (hard ? 0.25 : 0.6)) engine.seek(exp);
}
// fin de l'écoute commune : l'invité retrouve son son d'avant, en pause
function jamStop(r) {
  clearInterval(r.syncT); clearInterval(r.hbT); clearTimeout(jamPokeT); cancelAnimationFrame(r.jraf);
  if (!r.listening || r.host === r.me.id) return;
  engine.pause(); endListen('switch');
  const p = r.prev, t = p && S.byId.get(p.id);
  if (t) {
    Object.assign(S, { queue: p.queue, qi: p.qi, ctxKey: p.ctxKey, upNext: p.upNext, queueOrig: p.queueOrig, curId: p.id });
    engine.load(engineTrack(t), { autoplay: false, offset: p.pos > 3 && p.pos < (t.duration || 1e9) - 3 ? p.pos : 0 });
    beginListen(t, 'app');
    afterTrackChange(t);
  } else { updatePlayer(); renderQueue(); }
}
// pendant une Jam, les commandes d'un invité vont au DJ (ou restent chez lui : pause perso)
function jamGuard(kind, id) {
  if (!jamGuest()) return false;
  const open = !!RM.open, t = id && S.byId.get(id);
  if (kind === 'add' || (kind === 'play' && !open)) {
    if (!t) return true;
    const j = RM.st.jam;
    if (j && (j.id === id || (j.next || []).some(x => x.id === id))) { toast('Ce son est déjà dans la Jam'); return true; }
    rmSend({ t: 'sug', id }); toast(`« ${t.title} » proposé à la Jam`);
    return true;
  }
  if (kind === 'toggle' && !open) { RM.localPause = !RM.localPause; jamSync(); toast(RM.localPause ? 'En pause chez toi (la Jam continue)' : 'Tu reprends avec la Jam'); roomDraw(); return true; }
  if (!open) { toast('C\'est le DJ qui change de son. Propose-lui le tien !'); return true; }
  rmSend({ t: 'cmd', a: kind, id: id || null });
  return true;
}
function jamOnMsg(m) {
  const r = RM; if (!r || r.kind !== 'jam') return;
  const p = rmPlayer(m.from); if (!p) return;
  if (m.t === 'chat') { jamChat(p, RC.cleanChat(m.x)); return; }
  if (!rmHost()) return;
  const t = m.id && S.byId.get(m.id);
  if (m.t === 'sug') {
    if (!t || !t.audio_url) return;
    if (S.curId === t.id || S.upNext.includes(t.id)) return;
    if (!S.curId) { r.sugBy[t.id] = p.name; playTrack(t.id); jamSys(`${p.name} a lancé « ${t.title} »`); return; }
    S.upNext.push(t.id); r.sugBy[t.id] = p.name;
    engine.invalidateNext(); renderQueue(); renderSidePanel();
    toast(`${p.name} a ajouté « ${t.title} »`);
    jamSys(`${p.name} a ajouté « ${t.title} »`);
    jamPoke(); return;
  }
  if (m.t === 'cmd') {
    if (!r.open) return;
    if (m.a === 'next') next(); else if (m.a === 'prev') prev(true); else if (m.a === 'toggle') toggle(); else if (m.a === 'play' && t) playTrack(t.id);
    jamSys(`${p.name} ${({ next: 'a passé le son', prev: 'est revenu en arrière', toggle: engine.paused ? 'a mis en pause' : 'a relancé', play: 'a lancé « ' + (t ? t.title : '') + ' »' })[m.a]}`);
  }
}
let chatLast = 0;
function jamChat(p, x) {
  if (!x) return;
  RM.chat.push({ id: p.id, name: p.name, av: p.av, col: p.col, x, at: Date.now() });
  if (RM.chat.length > 80) RM.chat.shift();
  jamDrawChat();
}
function jamSys(x) { if (!RM) return; RM.chat.push({ sys: true, x, at: Date.now() }); if (RM.chat.length > 80) RM.chat.shift(); jamDrawChat(); }

/* ----- affichage ----- */
function jamSkeleton() {
  const r = RM;
  return `<div class="jam" data-jam="${esc(r.code)}">
    <div class="rm-head">
      <div><small class="ai-k">${I.disc}Jam en direct</small><h1>Jam <span class="rm-code">${esc(r.code)}</span></h1><p class="muted" id="jamSub"></p></div>
      <div class="row"><button class="pill" data-rmshare>${I.share} Inviter</button><button class="chip" data-rmcopy>Copier le code</button><button class="chip" data-rmleave>Quitter</button></div>
    </div>
    ${!S.user ? `<label class="rm-guest"><span>Ton pseudo</span><input class="input" id="rmName" maxlength="24" value="${esc(r.me.name === 'Invité' ? '' : r.me.name)}" placeholder="Invité" autocomplete="nickname"></label>` : ''}
    <div class="jam-grid">
      <div class="jam-main">
        <div class="jam-stage"><div id="jamNow"></div><div class="rm-emos" id="rmEmos" aria-hidden="true"></div></div>
        <div class="rm-card"><h3>À suivre</h3><div id="jamNext"></div>
          <form class="jam-sug" id="jamSugForm" autocomplete="off" role="search"><input class="input" id="jamQ" placeholder="Proposer un son : titre ou artiste…" aria-label="Chercher un son à proposer"></form>
          <ul class="jam-res" id="jamRes"></ul></div>
      </div>
      <aside class="jam-side">
        <div class="rm-card"><h3>Dans la Jam <small id="jamCount"></small></h3><div id="jamPeople"></div></div>
        <div class="rm-card jam-chat"><h3>Discussion</h3><div class="jam-msgs" id="jamMsgs" aria-live="polite"></div>
          <form class="jam-say" id="jamChatForm" autocomplete="off"><input class="input" id="jamX" maxlength="200" placeholder="Écris un message…" aria-label="Message"><button class="pill">Envoyer</button></form>
          <div class="rm-react">${RC.EMOJIS.map(e => `<button data-rmemo="${e}" aria-label="Réaction ${e}">${e}</button>`).join('')}</div></div>
      </aside>
    </div>
  </div>`;
}
function jamDraw(box) {
  const r = RM; if (!r) return;
  if (r.status === 'fail' || r.status === 'connecting' || !r.st) { box.innerHTML = roomHtml(); return; }
  if (box.firstElementChild?.dataset?.jam !== r.code) { box.innerHTML = jamSkeleton(); r.parts = {}; jamDrawChat(); }
  // une zone n'est réécrite que si elle change : un bouton remplacé pendant un clic ne recevrait pas le clic
  const put = (id, html) => { if (r.parts[id] !== html) { r.parts[id] = html; const el = $(id); if (el) el.innerHTML = html; } };
  // arrivées et départs, dans la discussion
  const ids = new Set(rmIds());
  if (r.seen) { ids.forEach(id => { if (!r.seen.has(id) && id !== r.me.id) jamSys(`${rmPlayer(id)?.name || 'Quelqu\'un'} a rejoint la Jam`); }); r.seen.forEach(id => { if (!ids.has(id)) jamSys('Quelqu\'un est parti'); }); }
  r.seen = ids;
  const host = rmHost(), j = r.st.jam || {}, t = j.id && S.byId.get(j.id), dj = rmPlayer(r.host);
  $('jamSub').textContent = r.players.length < 2 ? 'Tu es seul pour l\'instant : envoie le code ou le lien à tes amis.' : `${r.players.length} personnes écoutent ensemble.`;
  $('jamCount').textContent = r.players.length + '/' + ROOM_MAX;
  put('jamPeople', `<ul class="rm-players">${r.players.map(p => `<li class="${p.id === r.me.id ? 'me' : ''}">${rmAv(p, 32)}<span class="rm-name">${esc(p.name)}${p.id === r.me.id ? ' <small>(toi)</small>' : ''}${p.id === r.host ? `<span class="rm-host" title="DJ">${I.crown}</span>` : ''}</span>${p.id === r.host ? '<span class="rm-ready">DJ</span>' : ''}</li>`).join('')}</ul>`);
  const listening = host || r.listening;
  let ctl;
  if (host) ctl = `<button class="pill" data-jamtoggle>${engine.paused ? I.play + ' Lecture' : I.pause + ' Pause'}</button><button class="pill ghost" data-jamnext>${I.next} Suivant</button>
      <label class="jam-open"><input type="checkbox" data-jamopen ${r.open ? 'checked' : ''}> Tout le monde peut changer de son</label>`;
  else if (!r.listening) ctl = `<button class="pill big" data-jamlisten>${I.disc} Écouter avec eux</button>`;
  else if (r.open) ctl = `<button class="pill" data-jamtoggle>${j.paused ? I.play + ' Lecture' : I.pause + ' Pause'}</button><button class="pill ghost" data-jamnext>${I.next} Suivant</button><button class="chip" data-jamresync>Resynchroniser</button>`;
  else ctl = `<button class="pill ${r.localPause ? '' : 'ghost'}" data-jamtoggle>${r.localPause ? I.play + ' Reprendre avec la Jam' : I.pause + ' Pause chez moi'}</button><button class="chip" data-jamresync>Resynchroniser</button>`;
  put('jamNow', t ? `<div class="jam-now">
      <div class="jam-art">${art(t)}</div>
      <div class="jam-meta">
        <small class="jam-dj">${j.paused ? 'En pause' : '<span class="onair sm"><i></i>En direct</span>'} · choisi par ${esc(dj ? dj.name : 'le DJ')}${j.radio ? ' (radio)' : ''}</small>
        <h2><a href="#/track/${esc(t.id)}">${esc(t.title)}</a></h2><p>${esc(artistText(t))}</p>
        <div class="jam-bar"><i id="jamProg"></i></div><div class="jam-times"><span id="jamCur">0:00</span><span>${fmt(t.duration || 0)}</span></div>
        <div class="row jam-ctl">${ctl}</div>
        ${!host && listening ? `<small class="muted">${r.open ? 'Les commandes sont ouvertes à tous : ce que tu fais change le son pour tout le monde.' : 'Clique sur n\'importe quel son de l\'app pour le proposer au DJ.'}</small>` : ''}
        ${host ? '<small class="muted">Lance ce que tu veux dans l\'app (Top, playlists, Flux Continu…) : tout le monde l\'entend.</small>' : ''}
      </div></div>`
    : `<div class="empty jam-empty"><p>${host ? 'Lance un son n\'importe où dans l\'app : tout le monde l\'entendra avec toi.' : 'Le DJ n\'a encore rien lancé. Ça arrive…'}</p>${host ? `<div class="row" style="justify-content:center"><button class="pill" data-flux="">${I.flow} Lancer le Flux Continu</button><a class="pill ghost" href="#/top">${I.top} Le Top</a></div>` : !r.listening ? `<button class="pill" data-jamlisten>${I.disc} Écouter avec eux</button>` : ''}</div>`);
  const nx = j.next || [];
  put('jamNext', nx.length ? `<ol class="jam-q">${nx.map(x => { const tt = S.byId.get(x.id); return tt ? `<li>${art(tt)}<span><b>${esc(tt.title)}</b><small>${esc(artistText(tt))}${x.by ? ' · proposé par ' + esc(x.by) : ''}</small></span></li>` : ''; }).join('')}</ol>` : `<p class="muted">${j.radio ? 'C\'est la radio qui choisit la suite.' : 'Rien pour l\'instant. Propose un son ci-dessous !'}</p>`);
  jamLoop();
}
function jamDrawChat() {
  const box = $('jamMsgs'); if (!box || !RM) return;
  const stick = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = RM.chat.length ? RM.chat.map(c => c.sys ? `<p class="jam-sys">${esc(c.x)}</p>` : `<p class="jam-msg ${c.id === RM.me.id ? 'me' : ''}">${rmAv(c, 24)}<span><b>${esc(c.name)}</b>${esc(c.x)}</span></p>`).join('') : '<p class="muted">Dis bonjour !</p>';
  if (stick) box.scrollTop = box.scrollHeight;
}
function jamLoop() {
  const r = RM; if (!r) return;
  cancelAnimationFrame(r.jraf);
  const step = () => {
    if (RM !== r || !$('jamProg')) return;
    const j = r.st && r.st.jam, t = j && S.byId.get(j.id); if (!t) return;
    const mine = (rmHost() || r.listening) && engine.track?.id === j.id;
    const pos = mine ? engine.currentTime : RC.jamPos(j, hostNow()), d = (mine && engine.duration) || t.duration || 1;
    $('jamProg').style.width = Math.min(100, pos / d * 100) + '%';
    const c = $('jamCur'), s = fmt(pos); if (c && c.textContent !== s) c.textContent = s;
    r.jraf = requestAnimationFrame(step);
  };
  r.jraf = requestAnimationFrame(step);
}
function jamResults(q) {
  const box = $('jamRes'); if (!box) return;
  const k = V4.B.clean(q);
  if (!k) { box.innerHTML = ''; return; }
  const list = S.tracks.filter(t => t.audio_url && (V4.B.clean(t.title).includes(k) || V4.B.clean(artistText(t)).includes(k))).slice(0, 6);
  box.innerHTML = list.length ? list.map(t => `<li>${art(t)}<span><b>${esc(t.title)}</b><small>${esc(artistText(t))}</small></span><button class="chip" data-jamadd="${esc(t.id)}">${I.plus} ${rmHost() ? 'À suivre' : 'Proposer'}</button></li>`).join('') : '<li class="muted">Aucun son trouvé</li>';
}
function vJam(code) {
  const c = RC.normCode(code || '');
  if (!c) { toast('Code de Jam invalide'); location.hash = '#/jeux'; return null; }
  if (!S.loaded) return '';
  if (RC.codeKind(c) !== 'jam') { location.replace('#/' + RC.codeKind(c) + '/' + c); return null; }
  if (c !== (code || '')) { location.replace('#/jam/' + c); return null; }
  joinRoom(c, RM_CREATE === c);
  RM_CREATE = null;
  onMount(() => { roomPill(); roomDraw(); });
  return `<section class="band"><div id="roomBox"></div></section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-jamlisten],[data-jamtoggle],[data-jamnext],[data-jamresync],[data-jamadd]');
  if (!b || !RM || RM.kind !== 'jam') return;
  const d = b.dataset;
  if ('jamlisten' in d) { jamListen(); return; }
  if ('jamtoggle' in d) { if (rmHost()) { toggle(); setTimeout(() => roomDraw(), 80); } else jamGuard('toggle'); return; }
  if ('jamnext' in d) { if (rmHost()) next(); else jamGuard('next'); return; }
  if ('jamresync' in d) { RM.localPause = false; jamSync(true); toast('Recalé sur la Jam'); roomDraw(); return; }
  if ('jamadd' in d) {
    const id = d.jamadd;
    if (rmHost()) { if (S.curId === id || S.upNext.includes(id)) { toast('Déjà dans la Jam'); return; } if (!S.curId) { playTrack(id); $('jamQ').value = ''; jamResults(''); return; } S.upNext.push(id); RM.sugBy[id] = RM.me.name; engine.invalidateNext(); renderQueue(); toast('Ajouté à la suite de la Jam'); jamPoke(); }
    else if (!RM.listening) { const t = S.byId.get(id); rmSend({ t: 'sug', id }); toast(`« ${t ? t.title : 'Son'} » proposé à la Jam`); }
    else jamGuard('add', id);
    $('jamQ').value = ''; jamResults(''); return;
  }
});
document.addEventListener('change', e => {
  if (!e.target.matches || !e.target.matches('[data-jamopen]') || !RM || !rmHost()) return;
  RM.open = e.target.checked; toast(RM.open ? 'Tout le monde peut changer de son' : 'Toi seul changes de son'); jamPoke();
});
document.addEventListener('input', e => { if (e.target.id === 'jamQ') jamResults(e.target.value); });
document.addEventListener('submit', e => {
  if (e.target.id === 'jamSugForm') { e.preventDefault(); const first = document.querySelector('#jamRes [data-jamadd]'); if (first) first.click(); return; }
  if (e.target.id !== 'jamChatForm') return;
  e.preventDefault();
  const inp = $('jamX'), x = RC.cleanChat(inp.value);
  if (!x || !RM) return;
  if (Date.now() - chatLast < 800) { toast('Doucement 🙂'); return; }
  chatLast = Date.now(); inp.value = '';
  rmSend({ t: 'chat', x }); jamChat(RM.me, x);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && jamGuest()) jamSync(true); });

/* ---------- V5 étape 3 : nouveaux jeux de salon + paroles automatiques ---------- */
// les manches de chaque jeu (préparées par l'hôte, puis diffusées à tout le monde)
async function partyRounds(game, cfg) {
  const r = RM;
  const pool = game === 'who' ? btAll() : await btPool(cfg.src || 'all');
  if (game !== 'who' && !pool.length) { toast('Aucun son dans cette source'); return null; }
  let rounds = [];
  if (game === 'bt') {
    rounds = V4.B.makeRounds(pool.map(btTrack), cfg.n, { guess: cfg.guess, extract: cfg.extract, len: cfg.len, decoys: btAll().map(btTrack) })
      .map(x => ({ track: { id: x.track.id, title: x.track.title, artist: x.track.artist }, start: x.start, choices: x.choices.map(c => ({ id: c.id, title: c.title, artist: c.artist })) }));
  } else if (game === 'lyrics') {
    if (!sb) { toast('Les paroles viennent du serveur : ce jeu n\'est pas disponible en mode démo'); return null; }
    const { data, error } = await sb.from('lyrics').select('track_id,body').eq('synced', true).in('track_id', pool.map(t => t.id).slice(0, 300));
    if (error) throw error;
    const items = (data || []).filter(x => S.byId.get(x.track_id)).map(x => ({ track: btTrack(S.byId.get(x.track_id)), lines: parseLRC(x.body).lines }));
    rounds = V4.P.lyricRounds(items, cfg.n);
    if (!rounds.length) { toast(items.length ? 'Pas assez de paroles synchronisées dans cette source' : 'Aucun son de cette source n\'a de paroles synchronisées (Admin → Audio → Paroles automatiques)'); return null; }
  } else if (game === 'cover') {
    const list = (pool.length >= 4 ? pool : btAll()).map(t => ({ id: t.id, title: t.title, artist: artistText(t), cover: t.cover_url || null }));
    rounds = V4.P.coverRounds(list, cfg.n);
    if (!rounds.length) { toast('Il faut au moins 4 sons, avec des pochettes différentes'); return null; }
  } else if (game === 'more') {
    rounds = V4.P.moreRounds(pool.map(t => ({ id: t.id, title: t.title, artist: artistText(t), plays: t.plays || 0 })), cfg.n);
    if (!rounds.length) { toast('Pas assez d\'écoutes différentes dans cette source pour ce jeu'); return null; }
  } else if (game === 'who') {
    const tastes = {};
    r.players.forEach(p => { if (p.taste && p.taste.length) tastes[p.id] = p.taste.filter(id => S.byId.get(id)?.audio_url); });
    const byId = id => { const t = S.byId.get(id); return t && t.audio_url ? btTrack(t) : null; };
    rounds = V4.P.whoRounds(tastes, r.players.map(p => ({ id: p.id, name: p.name })), cfg.n, byId);
    if (!rounds.length) { toast('Il faut au moins 2 joueurs qui partagent leurs sons (case à cocher dans le salon)'); return null; }
  }
  return rounds;
}
// « Complète les paroles » : à la révélation, on entend la phrase qui manquait
function partyReveal() {
  const r = RM, rd = r && r.match && r.match.round;
  if (!rd || rd.kind !== 'lyrics' || !r.loadOk || !S.bt || !S.bt.multi) return;
  try { engine.seek(Math.max(0, rd.audio.stop - 0.05)); engine.play(); } catch (e) {}
}
// « Qui écoute ça ? » : chacun choisit de partager ses sons les plus écoutés (jamais par défaut)
const partyMyTop = () => V4.P.myTop(hist, [...S.likes], 20).filter(id => S.byId.get(id)?.audio_url);
const partyShareOn = () => localStorage.getItem('spotiroh.whoshare') === '1';
function partyTaste() {
  const r = RM; if (!r || r.kind === 'jam' || !r.st || !r.link) return;
  const want = r.st.cfg && r.st.cfg.game === 'who' && partyShareOn();
  const has = !!(r.me.taste && r.me.taste.length);
  if (want && !has) { const ids = partyMyTop(); if (ids.length) { r.me.taste = ids; r.link.track(r.me); } }
  else if (!want && has) { r.me.taste = null; r.link.track(r.me); }
}
function partyTasteHtml() {
  const r = RM, n = r.players.filter(p => p.taste && p.taste.length).length;
  queueMicrotask(partyTaste); // la case et ce qui est réellement partagé restent d'accord
  return `<label class="rm-share"><input type="checkbox" id="rmTaste" aria-label="Partager mes sons les plus écoutés pour ce jeu" ${partyShareOn() ? 'checked' : ''}><span><b>Partager mes sons les plus écoutés</b><small>Seulement pour ce jeu et avec les joueurs du salon : les sons que tu écoutes le plus sur cet appareil et tes likes. Rien n'est enregistré.</small></span></label>
    <p class="muted rm-sharen">${n} joueur${n > 1 ? 's' : ''} sur ${r.players.length} partage${n > 1 ? 'nt leurs' : ' ses'} sons${n < 2 ? ' · il en faut au moins 2' : ''}</p>`;
}
document.addEventListener('change', e => {
  if (e.target.id !== 'rmTaste' || !RM) return;
  localStorage.setItem('spotiroh.whoshare', e.target.checked ? '1' : '0');
  if (e.target.checked && !partyMyTop().length) toast('Ta liste est vide pour l\'instant : écoute ou like quelques sons d\'abord');
  partyTaste(); roomDraw(true);
});
// pochette floue, plus ou moins : pas de Blind Test en cours, donc les touches 1 à 4 passent ici
document.addEventListener('keydown', e => {
  if (S.bt || !RM || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
  if (rmKey(e)) e.stopImmediatePropagation();
}, true);

/* ----- paroles automatiques (fonction serveur lyrics-ai, réservée aux admins) ----- */
const LY_ERR = {
  nokey: 'Il manque la clé du service de transcription : ajoute TRANSCRIBE_API_KEY dans Supabase (Edge Functions → Secrets). Voir LISEZMOI-V5.',
  admin: 'Réservé aux admins.', auth: 'Reconnecte-toi puis réessaie.',
  provider: 'Le service de transcription a refusé la demande (clé invalide ou limite atteinte).',
  size: 'Fichier audio trop lourd pour la transcription (25 Mo maximum).',
  audio: 'Fichier audio inaccessible.', source: 'Fichier audio hors de Spotiroh : transcription refusée.', track: 'Son introuvable.',
};
async function lyricsTranscribe(id) {
  if (!sb) return { err: 'demo' };
  let res;
  try { res = await sb.functions.invoke('lyrics-ai', { body: { track_id: id } }); } catch (e) { return { err: 'net' }; }
  if (res.error) {
    let j = null; try { j = await res.error.context.json(); } catch (e) {}
    return { err: (j && j.error) || 'net', status: j && j.status };
  }
  const out = V4.P.segmentsToLrc((res.data && res.data.segments) || []);
  if (!out.lines) return { err: 'empty' };
  return out;
}
const lyErrText = x => LY_ERR[x.err] || (x.err === 'empty' ? 'Aucune voix reconnue dans ce son.' : x.err === 'demo' ? 'Indisponible en mode démo.' : 'La génération a échoué, réessaie dans un moment.');
async function lyricsAI(id, btn) {
  const ta = $('lyT');
  if (ta && ta.value.trim() && !await ask('Remplacer le texte ?', 'Les paroles générées remplaceront le texte du champ. Rien n\'est enregistré tant que tu ne cliques pas sur « Enregistrer ».', 'Générer')) return;
  const old = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Écoute du son… (jusqu\'à 1 min)';
  try {
    const x = await lyricsTranscribe(id);
    if (x.err) { toast(lyErrText(x)); return; }
    const box = $('lyT'); if (!box) return;
    box.value = x.lrc;
    toast(`${x.lines} lignes générées avec leurs temps : relis-les, puis « Enregistrer sans synchro » les garde synchronisées`);
  } finally { btn.disabled = false; btn.innerHTML = old; }
}
// Admin → Audio : générer d'un coup les paroles des sons qui n'en ont pas
let lyAiBusy = false, lyHave = null;
function lyAdminHtml() {
  onMount(lyAdminLoad);
  return `<div class="ablock" id="lyAi"><div class="ab-head"><h2>Paroles automatiques</h2><p>Un service en ligne (Whisper) écoute chaque son et écrit les paroles avec leurs temps, prêtes pour le karaoké et le jeu « Complète les paroles ». Le résultat est souvent bon mais pas parfait : relis-le depuis la page de chaque son (Paroles → Modifier). Nécessite la clé <code>TRANSCRIBE_API_KEY</code> dans Supabase (voir LISEZMOI-V5).</p></div>
    <div class="row"><button class="pill" data-lyai="missing" disabled>${I.mic} Générer les paroles manquantes</button><span class="muted" id="lyAiState">Chargement…</span></div>
    <ol class="lyai-done" id="lyAiDone"></ol></div>`;
}
async function lyAdminLoad() {
  if (!sb || !$('lyAi')) return;
  const { data, error } = await sb.from('lyrics').select('track_id');
  const st = $('lyAiState'), b = document.querySelector('[data-lyai]'); if (!st || !b) return;
  if (error) { st.textContent = 'Lecture des paroles impossible pour le moment.'; return; }
  lyHave = new Set((data || []).map(x => x.track_id));
  const miss = S.tracks.filter(t => t.audio_url && !lyHave.has(t.id)).length;
  st.textContent = miss ? `${miss} son${miss > 1 ? 's' : ''} sans paroles` : 'Tous les sons ont des paroles.';
  b.disabled = !miss || lyAiBusy;
}
async function lyAdminRun() {
  if (lyAiBusy || !sb || !lyHave) return;
  const list = S.tracks.filter(t => t.audio_url && !lyHave.has(t.id));
  if (!list.length) return;
  if (!await ask('Générer les paroles ?', `${list.length} son${list.length > 1 ? 's' : ''} vont être envoyés au service de transcription, un par un. Les paroles seront enregistrées directement (à relire ensuite).`, 'Générer')) return;
  lyAiBusy = true;
  let ok = 0, fail = 0, stop = null;
  const say = s => { const el = $('lyAiState'); if (el) el.textContent = s; };
  const b = document.querySelector('[data-lyai]'); if (b) b.disabled = true;
  for (let i = 0; i < list.length && !stop; i++) {
    const t = list[i]; say(`Paroles ${i + 1}/${list.length} : ${t.title}…`);
    let x = await lyricsTranscribe(t.id);
    if (x.err === 'provider' && x.status === 429) { say('Limite du service atteinte, pause de 30 s…'); await new Promise(r => setTimeout(r, 30000)); x = await lyricsTranscribe(t.id); }
    if (x.err) { if (['nokey', 'admin', 'auth', 'provider', 'net', 'demo'].includes(x.err)) stop = x; else fail++; continue; }
    const { error } = await sb.from('lyrics').upsert({ track_id: t.id, body: x.lrc, synced: true, updated_at: new Date().toISOString(), updated_by: S.user.id });
    if (error) { fail++; continue; }
    ok++; lyHave.add(t.id); lyrCache.delete(t.id); if (lyrFor === t.id) lyrFor = null;
    const ol = $('lyAiDone'); if (ol) ol.insertAdjacentHTML('beforeend', `<li><a href="#/lyrics/${esc(t.id)}">${esc(t.title)}</a> <small class="muted">${x.lines} lignes · à relire</small></li>`);
    await new Promise(r => setTimeout(r, 1500)); // on ménage la limite du service gratuit
  }
  lyAiBusy = false;
  if (stop) toast(lyErrText(stop));
  toast(`${ok} paroles générées${fail ? ' · ' + fail + ' son' + (fail > 1 ? 's' : '') + ' sans résultat' : ''}`);
  lyAdminLoad();
}
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-lyai]')) lyAdminRun(); });

/* ----- lecteur plein écran : la barre d'état du téléphone prend la couleur de la pochette ----- */
function npThemeColor() {
  const m = document.querySelector('meta[name=theme-color]'); if (!m) return;
  const np = $('np');
  if (np && !np.hidden) {
    const v = (getComputedStyle(document.documentElement).getPropertyValue('--tint') || '').split(',').map(Number);
    const c = v.length === 3 && v.every(Number.isFinite) ? v.map(x => Math.round(x * 0.42)) : [16, 13, 12];
    m.content = '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  } else m.content = document.documentElement.dataset.theme === 'light' ? '#f7f2ed' : '#100d0c';
}
new MutationObserver(npThemeColor).observe($('np'), { attributes: true, attributeFilter: ['hidden'] });
new MutationObserver(() => { if (!$('np').hidden) npThemeColor(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });

// en faisant défiler le lecteur (« À propos », suite), l'en-tête prend un fond givré aux couleurs de la pochette
$('np').addEventListener('scroll', () => { const np = $('np'); np.classList.toggle('np-scrolled', np.scrollTop > 12); }, { passive: true });

/* ================================================================ V5 : Karaoké (à la maison et en ligne) */
const KC = window.SpotirohKaraoke;
const KICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
if (!S.kInst) S.kInst = {};           // instrumentaux IA : { idDuSon: { url, at } }
let kLy = null;                       // sons qui ont des paroles : Map id → synchronisées ?
async function kLyIndex() {
  if (kLy) return kLy;
  const m = new Map();
  if (sb) { try { const { data } = await sb.from('lyrics').select('track_id,synced'); (data || []).forEach(x => m.set(x.track_id, !!x.synced)); } catch (e) {} }
  kLy = m; return m;
}
const kSleep = ms => new Promise(r => setTimeout(r, ms));

/* ----- le lecteur karaoké : son à part, voix retirée en direct ----- */
const KP = {
  el: null, ctx: null, n: null, id: null, inst: false, v: loadJSON('spotiroh.kvoice', 0), vol: loadJSON('spotiroh.kvol', 0.9), onEnd: null, live: false,
  dest: null, mic: null, micSrc: null, ok: true,
  ensure() {
    if (this.el) return;
    const el = this.el = new Audio(); el.crossOrigin = 'anonymous'; el.preload = 'auto';
    el.addEventListener('ended', () => { const f = this.onEnd; if (f) f(); });
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.ok = false; el.volume = this.vol; return; }
    try {
      const ctx = this.ctx = new AC({ latencyHint: 'interactive' });
      const src = ctx.createMediaElementSource(el);
      const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
      const F = (type, f) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 0.707; return b; };
      // la voix est au centre du mix : gauche − droite l'annule ; la grosse caisse et la basse (au centre aussi) sont rendues à part
      const split = ctx.createChannelSplitter(2), inv = G(-1), side = G(1.15);
      split.connect(side, 0); split.connect(inv, 1); inv.connect(side);
      const orig = G(0), kar = G(1), low = G(1), out = G(1), vol = G(this.vol);
      src.connect(orig).connect(out);
      src.connect(split); side.connect(F('highpass', 130)).connect(F('highpass', 130)).connect(kar).connect(out);
      src.connect(F('lowpass', 130)).connect(F('lowpass', 130)).connect(low).connect(out);
      out.connect(vol).connect(ctx.destination);
      this.n = { orig, kar, low, out, vol };
    } catch (e) { this.ok = false; this.ctx = null; el.volume = this.vol; }
  },
  mix() {
    if (!this.n) return;
    const v = this.inst ? 0 : this.v, t = this.ctx.currentTime;
    const set = (p, x) => { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, 0.04); };
    if (this.inst) { set(this.n.orig.gain, 1); set(this.n.kar.gain, 0); set(this.n.low.gain, 0); return; }
    set(this.n.orig.gain, v); set(this.n.kar.gain, 1 - v); set(this.n.low.gain, 1 - v);
  },
  /** charge un son ; l'instrumental IA est pris s'il existe */
  load(t) {
    this.ensure();
    if (!engine.paused) engine.pause();
    const ins = S.kInst[t.id];
    this.id = t.id; this.inst = !!(ins && ins.url); this.live = true;
    this.el.src = this.inst ? ins.url : t.audio_url;
    this.mix();
    return new Promise(res => {
      const el = this.el, done = ok => { el.removeEventListener('canplay', y); el.removeEventListener('error', n); clearTimeout(to); res(ok); };
      const y = () => done(true), n = () => {
        // l'instrumental ne charge pas : on repart sur le son d'origine, voix retirée en direct
        if (this.inst) { this.inst = false; this.mix(); el.src = t.audio_url; return; }
        done(false);
      };
      const to = setTimeout(() => done(el.readyState >= 2), 15000);
      el.addEventListener('canplay', y); el.addEventListener('error', n);
    });
  },
  play() { if (!this.el) return Promise.resolve(false); if (!engine.paused) engine.pause(); if (this.ctx) this.ctx.resume().catch(() => {}); return this.el.play().then(() => true, () => false); },
  pause() { if (this.el) this.el.pause(); },
  get paused() { return !this.el || this.el.paused; },
  get time() { return this.el ? this.el.currentTime || 0 : 0; },
  get dur() { const d = this.el && this.el.duration; return isFinite(d) && d > 0 ? d : ((S.byId.get(this.id) || {}).duration || 0); },
  seek(s) { if (this.el) try { this.el.currentTime = Math.max(0, s); } catch (e) {} },
  setVoice(v) { this.v = Math.max(0, Math.min(1, v)); saveJSON('spotiroh.kvoice', this.v); this.mix(); },
  setVol(v) { this.vol = Math.max(0, Math.min(1, v)); saveJSON('spotiroh.kvol', this.vol); if (this.n) this.n.vol.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 0.03); else if (this.el) this.el.volume = this.vol; },
  stop() {
    this.onEnd = null; this.live = false; this.id = null;
    if (this.el) { this.el.pause(); this.el.removeAttribute('src'); try { this.el.load(); } catch (e) {} }
    this.micOff();
  },
  /** le son envoyé aux autres (karaoké en ligne) : musique + voix du micro, calées */
  stream() {
    this.ensure(); if (!this.ctx) return null;
    if (!this.dest) {
      this.dest = this.ctx.createMediaStreamDestination();
      this.delay = this.ctx.createDelay(1);
      this.n.out.connect(this.delay).connect(this.dest);
    }
    this.delay.delayTime.value = KC.streamDelay(this.ctx.outputLatency, this.ctx.baseLatency);
    return this.dest.stream;
  },
  async micOn() {
    this.stream(); if (!this.ctx) return false;
    if (this.mic) return true;
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
      this.micSrc = this.ctx.createMediaStreamSource(this.mic);
      const g = this.ctx.createGain(); g.gain.value = 1.4;
      this.micSrc.connect(g).connect(this.dest); this.micG = g;
      return true;
    } catch (e) { this.mic = null; return false; }
  },
  micOff() {
    if (this.mic) { this.mic.getTracks().forEach(t => t.stop()); this.mic = null; }
    try { this.micSrc && this.micSrc.disconnect(); this.micG && this.micG.disconnect(); } catch (e) {}
    this.micSrc = null; this.micG = null;
  },
};
// l'app relance la lecture normale : le karaoké se met en pause
function kpYield() { if (KP.live && !KP.paused) { KP.pause(); kRedraw(); } }

/* ----- paroles en grand, colorées au fil du chant ----- */
const kLyr = { id: null, lines: [], synced: false, i: -2, plain: false };
async function kLyrLoad(id) {
  kLyr.id = id; kLyr.lines = []; kLyr.synced = false; kLyr.i = -2; kLyr.plain = false; kLyr.state = 'load';
  let r = null; try { r = await fetchLyrics(id); } catch (e) {}
  if (kLyr.id !== id) return;
  kLyr.state = r && r.lines.length ? 'ok' : 'none';
  if (r) { kLyr.lines = r.lines.filter(l => l.text); kLyr.synced = r.synced && kLyr.lines.some(l => l.t != null); kLyr.plain = !kLyr.synced; }
  kLyrPaint(true);
}
function kLyrHtml() {
  return `<div class="kr-ly" id="krLy" aria-live="off"><p class="kr-l prev" id="krPrev"></p><p class="kr-l cur" id="krCur"></p><p class="kr-l next" id="krNext"></p><p class="kr-l next2" id="krNext2"></p><div class="kr-count" id="krCount" hidden></div></div>`;
}
function kLyrPaint(force) {
  const box = $('krLy'); if (!box) return;
  if (kLyr.state === 'load') { box.dataset.st = 'load'; if (force) { $('krCur').textContent = 'Chargement des paroles…'; $('krPrev').textContent = $('krNext').textContent = $('krNext2').textContent = ''; } return; }
  if (kLyr.state === 'none') {
    if (box.dataset.st !== 'none') { box.dataset.st = 'none'; $('krPrev').textContent = ''; $('krCur').innerHTML = 'Pas encore de paroles pour ce son'; $('krNext').innerHTML = S.isAdmin && sb ? `<a href="#/lyrics/${esc(kLyr.id)}">Ajouter les paroles</a> (ou les générer avec l'IA)` : 'Chante de mémoire !'; $('krNext2').textContent = ''; }
    return;
  }
  if (kLyr.plain) {
    if (box.dataset.st !== 'plain') { box.dataset.st = 'plain'; box.innerHTML = `<div class="kr-plain">${kLyr.lines.map(l => `<p>${esc(l.text)}</p>`).join('')}<p class="muted">Paroles non synchronisées</p></div>`; }
    return;
  }
  box.dataset.st = 'sync';
  if (force) kLyr.i = -2;
}
function kLyrTick(t) {
  if (kLyr.state !== 'ok' || !kLyr.synced || !$('krCur')) return;
  const L = kLyr.lines, i = KC.lineAt(L, t);
  if (i !== kLyr.i) {
    kLyr.i = i;
    const tx = k => L[k] ? esc(L[k].text) : '';
    $('krPrev').innerHTML = tx(i - 1);
    $('krCur').innerHTML = i >= 0 ? `<span class="kr-sing">${tx(i)}</span>` : `<span class="kr-wait">♪</span>`;
    $('krNext').innerHTML = tx(i + 1); $('krNext2').innerHTML = tx(i + 2);
    const c = $('krCur'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
  }
  const s = $('krCur').firstElementChild;
  if (s && s.classList.contains('kr-sing')) s.style.setProperty('--p', (KC.lineProgress(L, i, t) * 100).toFixed(1) + '%');
  const ci = KC.countIn(L, t), cb = $('krCount');
  if (cb) { cb.hidden = ci == null; if (ci != null && cb.textContent !== String(ci)) cb.textContent = ci; }
}
const kBadge = () => !KP.ok ? '<span class="kr-badge warn">Voix non retirée sur cet appareil</span>' : KP.inst ? `<span class="kr-badge ai">${I.spark || I.mic} Instrumental IA</span>` : `<span class="kr-badge">${I.mic} Voix retirée en direct</span>`;
const kVoiceHtml = () => KP.inst || !KP.ok ? '' : `<label class="kr-range"><span>Voix guide</span><input type="range" min="0" max="100" step="5" value="${Math.round(KP.v * 100)}" data-krvoice aria-label="Voix guide"><b id="krVoiceV">${Math.round(KP.v * 100)} %</b></label>`;
const kVolHtml = () => `<label class="kr-range"><span>${I.vol}</span><input type="range" min="0" max="100" step="2" value="${Math.round(KP.vol * 100)}" data-krvol aria-label="Volume"></label>`;

/* ----- choix des sons ----- */
function kPickList(q) {
  const k = V4.B.clean(q || ''), ly = kLy || new Map();
  const score = t => (S.kInst[t.id] ? 4 : 0) + (ly.get(t.id) === true ? 3 : ly.has(t.id) ? 1 : 0);
  return S.tracks.filter(t => t.audio_url && (!k || V4.B.clean(t.title).includes(k) || V4.B.clean(artistText(t)).includes(k)))
    .sort((a, b) => score(b) - score(a) || (S.week.get(b.id) || 0) - (S.week.get(a.id) || 0) || a.title.localeCompare(b.title)).slice(0, 30);
}
function kPickHtml(mode) {
  const q = ($('krSearch') || {}).value || '', ly = kLy || new Map(), list = kPickList(q);
  if (!list.length) return '<li class="muted">Aucun son trouvé</li>';
  return list.map(t => {
    const tag = ly.get(t.id) === true ? '<span class="kr-tag ok">Paroles synchro</span>' : ly.has(t.id) ? '<span class="kr-tag">Paroles</span>' : '<span class="kr-tag off">Sans paroles</span>';
    const ia = S.kInst[t.id] ? '<span class="kr-tag ai">IA</span>' : '';
    const add = mode === 'room' ? `<button class="chip" data-krsing="${esc(t.id)}">${I.mic} Je chante ça</button>` : `<button class="chip" data-kradd="${esc(t.id)}">${I.plus} File</button>`;
    return `<li>${art(t)}<span><b>${esc(t.title)}</b><small>${esc(artistText(t))}</small><em>${tag}${ia}</em></span><span class="kr-acts">${add}</span></li>`;
  }).join('');
}
function kPickDraw() { const b = $('krPick'); if (b) b.innerHTML = kPickHtml(RM && RM.kind === 'karaoke' ? 'room' : 'home'); }

/* ----- instrumental IA (admins) ----- */
const KAI_ERR = {
  nokey: 'Il manque la clé du service : ajoute REPLICATE_API_TOKEN dans Supabase (Edge Functions → Secrets). Voir LISEZMOI-V5.',
  admin: 'Réservé aux admins.', auth: 'Reconnecte-toi puis réessaie.', track: 'Son introuvable.', source: 'Fichier audio hors de Spotiroh : refusé.',
  provider: 'Le service a refusé la demande (clé invalide, crédit épuisé ou limite atteinte).', failed: 'La séparation a échoué sur ce son.', size: 'Fichier trop lourd.',
};
async function kAICall(body) {
  let res; try { res = await sb.functions.invoke('karaoke-ai', { body }); } catch (e) { return { err: 'net' }; }
  if (res.error) { let j = null; try { j = await res.error.context.json(); } catch (e) {} return { err: (j && j.error) || 'net', status: j && j.status, detail: j && j.detail }; }
  return res.data || {};
}
// cause précise d'un refus du service (code HTTP renvoyé par Replicate)
function kAIErr(x) {
  if (x.err !== 'provider') return KAI_ERR[x.err] || 'Impossible de lancer la séparation pour le moment.';
  const s = Number(x.status);
  if (s === 401 || s === 403) return 'Replicate refuse le jeton : vérifie REPLICATE_API_TOKEN dans Supabase (il commence par r8_, sans espace).';
  if (s === 402) return 'Replicate demande un moyen de paiement : ajoute une carte sur replicate.com (Account → Billing), puis réessaie.';
  if (s === 429) return 'Trop de demandes chez Replicate pour le moment : réessaie dans une minute.';
  if (s === 404 || s === 422) return 'Replicate refuse ce modèle ou ce son (' + s + '). Dis-le-moi pour que je corrige.';
  return 'Replicate a refusé la demande (code ' + (s || '?') + ').';
}
const kAIBusy = new Set();
/* ----- import des instrumentaux créés sur le PC (fichiers « <id du son>.mp3 ») ----- */
const KUUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
async function kImport(files) {
  if (!sb || !S.isAdmin || !files.length) return;
  const ok = [], bad = [];
  for (const f of files) {
    const m = f.name.match(KUUID), t = m && S.byId.get(m[0].toLowerCase());
    if (!t || f.size > 50 * 1024 * 1024 || !/\.mp3$/i.test(f.name)) { bad.push(f.name); continue; }
    toast(`Envoi de « ${t.title} » (${ok.length + bad.length + 1}/${files.length})…`);
    const path = `karaoke/${t.id}-${Date.now().toString(36)}.mp3`;
    const up = await sb.storage.from(BUCKET).upload(path, f, { contentType: 'audio/mpeg', cacheControl: '31536000', upsert: false });
    if (up.error) { bad.push(f.name); continue; }
    ok.push([t.id, sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl]);
  }
  if (ok.length) {
    const { data: cur } = await sb.from('site_settings').select('value').eq('key', 'karaoke').maybeSingle();
    const val = (cur && cur.value) || {}, ids = { ...(val.ids || {}) };
    const old = ok.map(([id]) => ids[id] && pathOf(String(ids[id].url).split("?")[0])).filter(p => p && p.startsWith('karaoke/'));
    for (const [id, url] of ok) ids[id] = { url, at: new Date().toISOString() };
    const w = await sb.from('site_settings').upsert({ key: 'karaoke', value: { ...val, ids }, updated_at: new Date().toISOString() });
    if (w.error) { toast("Fichiers envoyés, mais la liste n'a pas pu être enregistrée : " + w.error.message, { duration: 9000 }); return; }
    if (old.length) sb.storage.from(BUCKET).remove(old).catch(() => {}); // anciennes versions remplacées
    S.kInst = ids; kPickDraw();
  }
  toast(`${ok.length} instrumental${ok.length > 1 ? 'aux importés' : ' importé'}` + (bad.length ? ` · ${bad.length} ignoré${bad.length > 1 ? 's' : ''} (nom ou format non reconnu)` : ''), { duration: 7000 });
}
async function kAI(id, btn) {
  if (!sb || !S.isAdmin || kAIBusy.has(id)) return;
  const t = S.byId.get(id); if (!t) return;
  if (!await ask('Créer l\'instrumental IA ?', `La voix de « ${t.title} » va être retirée par un service en ligne (payant à l'usage, 1 à 3 minutes en général). La version sans voix est ensuite utilisée pour tout le monde au karaoké.`, 'Créer')) return;
  kAIBusy.add(id);
  const lab = x => { const b = document.querySelector(`[data-krai="${CSS.escape(id)}"]`) || btn; if (b) { b.disabled = true; b.textContent = x; } };
  lab('Envoi…');
  try {
    const st = await kAICall({ action: 'start', track_id: id });
    if (!st.id) { toast(kAIErr(st), { duration: 9000 }); return; }
    const t0 = Date.now();
    while (Date.now() - t0 < 12 * 60e3) {
      await kSleep(6000);
      lab('Séparation… ' + Math.round((Date.now() - t0) / 1000) + ' s');
      const c = await kAICall({ action: 'check', id: st.id, track_id: id });
      if (c.status === 'done' && c.url) { S.kInst[id] = { url: c.url, at: Date.now() }; toast(`Instrumental IA prêt pour « ${t.title} »`); return; }
      if (c.err || c.status === 'failed') { toast(c.err ? kAIErr(c) : KAI_ERR.failed, { duration: 9000 }); return; }
    }
    toast('La séparation prend trop de temps : réessaie plus tard.');
  } finally { kAIBusy.delete(id); kPickDraw(); }
}

/* ================= à la maison : un écran, une file, ambiance libre ================= */
const KL = { q: (loadJSON('spotiroh.kq', []) || []).filter(e => e && typeof e.id === 'string' && typeof e.k === 'string'), cur: null, ended: false, nextT: 0 };
const kSaveQ = () => saveJSON('spotiroh.kq', KL.q.slice(0, 40));
function kHomeHtml() {
  return `<div class="kr-home">
    <div class="kr-stage" id="krStage"></div>
    <div class="kr-side">
      <div class="rm-card"><h3>File de la soirée <small id="krQn"></small></h3><ol class="kr-q" id="krQ"></ol></div>
      <div class="rm-card"><h3>Ajouter un son</h3>
        <input class="input" id="krWho" maxlength="24" placeholder="Qui chante ? (facultatif)" value="${esc(loadJSON('spotiroh.kwho', ''))}" autocomplete="off">
        <input class="input" id="krSearch" placeholder="Chercher un titre ou un artiste…" autocomplete="off" aria-label="Chercher un son">
        <ul class="kr-pick" id="krPick"></ul></div>
      ${sb && S.isAdmin ? `<div class="rm-card kr-imp"><h3>Instrumentaux <small>admin</small></h3>
        <p class="muted">Crée les versions sans voix sur ton PC avec l'outil « Créer les instrumentaux », puis importe les fichiers du dossier « instrumentaux ».</p>
        <label class="chip">${I.plus} Importer des instrumentaux<input type="file" id="krImport" accept=".mp3,audio/mpeg" multiple hidden></label></div>` : ''}
    </div></div>`;
}
function kHomeStage() {
  const e = KL.cur, t = e && S.byId.get(e.id);
  if (!t) {
    const nx = KL.q[0] && S.byId.get(KL.q[0].id);
    return `<div class="kr-idle"><div class="kr-mic">${I.mic}</div><h2>${nx ? 'Prêts ?' : 'La scène est à vous'}</h2>
      <p>${nx ? `Premier son : <b>${esc(nx.title)}</b>${KL.q[0].who ? ' · chanté par ' + esc(KL.q[0].who) : ''}` : 'Ajoute des sons à la file, branche la télé ou une enceinte, et lance la soirée.'}</p>
      ${nx ? `<button class="pill big" data-krstart>${I.play} Lancer la soirée</button>` : ''}
      <small class="muted">Astuce : le bouton « Plein écran » affiche les paroles en grand, parfait sur une télé.</small></div>`;
  }
  const nx = KL.q[0] && S.byId.get(KL.q[0].id);
  return `<div class="kr-bg" style="background-image:url('${esc(t.cover_url || '')}')"></div>
    <div class="kr-top"><div class="kr-now">${art(t)}<span><b>${esc(t.title)}</b><small>${esc(artistText(t))}${e.who ? ' · ' + I.mic + ' ' + esc(e.who) : ''}</small></span></div>${kBadge()}</div>
    ${kLyrHtml()}
    ${KL.ended ? `<div class="kr-end"><h3>Bravo${e.who ? ' ' + esc(e.who) : ''} ! 👏</h3>${nx ? `<p>Prochain son : <b>${esc(nx.title)}</b>${KL.q[0].who ? ' · ' + esc(KL.q[0].who) : ''}</p><button class="pill" data-krnext>${I.play} Lancer maintenant <span id="krAuto"></span></button>` : '<p>La file est vide : ajoute un son pour continuer.</p>'}</div>` : ''}
    <div class="kr-bar"><i id="krProg"></i></div><div class="kr-times"><span id="krTime">0:00</span><span id="krDur">${fmt(t.duration || 0)}</span></div>
    <div class="kr-ctl">
      <button class="ic" data-krrestart aria-label="Recommencer" title="Recommencer">${I.prev}</button>
      <button class="ic big" data-krtoggle aria-label="${KP.paused ? 'Lecture' : 'Pause'}">${KP.paused ? I.play : I.pause}</button>
      <button class="ic" data-krnext aria-label="Son suivant" title="Son suivant">${I.next}</button>
      ${kVoiceHtml()}${kVolHtml()}
      <button class="chip" data-krclap>👏 Applaudir</button>
      <button class="chip" data-krfull>Plein écran</button>
    </div>
    <div class="rm-emos" id="rmEmos" aria-hidden="true"></div>`;
}
function kHomeQueue() {
  const n = $('krQn'); if (n) n.textContent = KL.q.length ? KL.q.length + ' son' + (KL.q.length > 1 ? 's' : '') : '';
  const b = $('krQ'); if (!b) return;
  b.innerHTML = KL.q.length ? KL.q.map((e, i) => { const t = S.byId.get(e.id); return t ? `<li>${art(t)}<span><b>${esc(t.title)}</b><small>${e.who ? I.mic + ' ' + esc(e.who) : esc(artistText(t))}</small></span><span class="kr-acts">${i ? `<button class="ic sm" data-krup="${esc(e.k)}" aria-label="Monter">${I.arrUp}</button>` : ''}<button class="ic sm" data-krdel="${esc(e.k)}" aria-label="Retirer">${I.x}</button></span></li>` : ''; }).join('') : '<li class="muted kr-empty">Rien dans la file pour l\'instant.</li>';
}
function kHomeDraw() { const s = $('krStage'); if (s) { s.innerHTML = kHomeStage(); s.classList.toggle('on', !!KL.cur); kLyrPaint(true); } kHomeQueue(); }
async function kHomePlay(e) {
  const t = e && S.byId.get(e.id); if (!t) return;
  KL.cur = e; KL.ended = false; clearInterval(KL.nextT);
  kLyrLoad(t.id);
  kHomeDraw();
  KP.onEnd = () => kHomeEnded();
  const ok = await KP.load(t);
  if (KL.cur !== e) return;
  if (!ok) { toast('Ce son ne se charge pas'); kHomeEnded(); return; }
  KP.play().then(ok => { if (!ok) toast('Touche ▶ pour lancer la musique'); kHomeDraw(); }); kHomeDraw(); kTickStart();
}
function kHomeStart() { const e = KL.q.shift(); kSaveQ(); if (e) kHomePlay(e); else { KL.cur = null; kHomeDraw(); } }
function kHomeEnded() {
  if (!KL.cur) return;
  KL.ended = true; kHomeDraw();
  if (!KL.q.length) return;
  let n = 10; clearInterval(KL.nextT);
  const tick = () => { const a = $('krAuto'); if (a) a.textContent = `(${n} s)`; if (n-- <= 0) { clearInterval(KL.nextT); if (KL.ended && location.hash.startsWith('#/karaoke')) kHomeStart(); } };
  tick(); KL.nextT = setInterval(tick, 1000);
}
function kHomeAdd(id) {
  const t = S.byId.get(id); if (!t) return;
  const who = RC.cleanName(($('krWho') || {}).value || '').replace(/^Invité$/, '');
  if (who) saveJSON('spotiroh.kwho', who);
  KL.q.push({ k: KC.entryKey(), id, who }); kSaveQ();
  toast(`« ${t.title} » ajouté à la file`);
  if (!KL.cur) kHomeDraw(); else kHomeQueue();
}

/* ================= tableau de bord commun ================= */
let kTab = loadJSON('spotiroh.ktab', 'home');
function vKaraoke(code) {
  if (code) return vKaraokeRoom(code);
  if (!S.loaded) return '';
  if (RM && RM.kind === 'karaoke') { /* on reste dans le salon : la pastille permet d'y revenir */ }
  onMount(async () => { kBodyDraw(); await kLyIndex(); kPickDraw(); });
  return `<section class="band kr">
    <header class="kr-head"><small class="ai-k">${I.mic}Communauté</small><h1>Karaoké</h1>
      <p>Chante sur n'importe quel son de Spotiroh : la voix du chanteur est retirée, il ne reste que la musique, et les paroles défilent en grand.</p>
      <div class="kr-tabs" role="tablist">
        <button role="tab" aria-selected="${kTab === 'home'}" data-krtab="home">${I.home}<span>À la maison</span></button>
        <button role="tab" aria-selected="${kTab === 'online'}" data-krtab="online">${I.users}<span>En ligne</span></button>
      </div></header>
    <div id="krBody"></div>
  </section>`;
}
function kBodyDraw() {
  const b = $('krBody'); if (!b) return;
  document.querySelectorAll('[data-krtab]').forEach(x => x.setAttribute('aria-selected', x.dataset.krtab === kTab));
  if (kTab === 'home') { b.innerHTML = kHomeHtml(); kHomeDraw(); kPickDraw(); if (KL.cur) kTickStart(); return; }
  const live = RM && RM.kind === 'karaoke';
  b.innerHTML = `<div class="kr-online">
    ${live ? `<a class="cm-live" href="#/karaoke/${esc(RM.code)}"><span class="live-dot"></span><span><b>Karaoké ${esc(RM.code)} en cours</b><small>${RM.players.length} ${RM.players.length > 1 ? 'personnes' : 'personne'} · touche pour revenir</small></span><span class="pill">Revenir</span></a>` : ''}
    <button class="cm-big kara" data-rmcreate="karaoke"><span class="cm-ic">${I.mic}</span><span class="cm-txt"><b>Créer un karaoké en ligne</b><small>Chacun chante à son tour, depuis chez soi : les autres t'entendent en direct avec la musique, et votent si tu le veux.</small></span><span class="cm-go">${I.play}</span></button>
    <form class="cm-join" id="rmJoin" autocomplete="off"><span class="cm-join-l">${I.link}<span>Un ami t'a donné un code ?</span></span><input class="input" name="code" placeholder="LQ7AB" maxlength="60" aria-label="Code du karaoké" autocapitalize="characters" spellcheck="false"><button class="pill">Rejoindre</button></form>
    <ul class="kr-how">
      <li><b>1</b><span>Crée le karaoké et envoie le code à tes amis.</span></li>
      <li><b>2</b><span>Chacun choisit les sons qu'il veut chanter : la file passe à tour de rôle.</span></li>
      <li><b>3</b><span>Quand c'est ton tour, autorise le micro et chante : tout le monde t'entend avec la musique, et les paroles défilent chez tous.</span></li>
      <li><b>🎧</b><span>Mets un casque ou des écouteurs pour chanter : sinon le micro reprend aussi la musique.</span></li>
    </ul></div>`;
}

/* ================= en ligne : salon karaoké ================= */
function vKaraokeRoom(code) {
  const c = RC.normCode(code || '');
  if (!c) { toast('Code invalide'); location.hash = '#/karaoke'; return null; }
  if (!S.loaded) return '';
  const kind = RC.codeKind(c);
  if (kind !== 'karaoke') { location.replace('#/' + kind + '/' + c); return null; }
  if (c !== code) { location.replace('#/karaoke/' + c); return null; }
  kHomeStop();
  joinRoom(c, RM_CREATE === c);
  RM_CREATE = null;
  onMount(async () => { roomPill(); roomDraw(); await kLyIndex(); kPickDraw(); });
  return `<section class="band"><div id="roomBox"></div></section>`;
}
const kSt = () => (RM && RM.st) || {};
const kInit = () => ({ phase: 'lobby', cfg: { votes: loadJSON('spotiroh.kvotes', true) }, q: [], cur: null, votes: null, perfs: [], last: null });

/* côté hôte */
function kHostAdd(pid, id) {
  const r = RM, st = kSt(), t = S.byId.get(id), p = rmPlayer(pid);
  if (!t || !t.audio_url || !p) return;
  const { q, err } = KC.addEntry(st.q || [], { k: KC.entryKey(), pid, name: p.name, id }, st.last);
  if (err) return;
  rmBroadcast({ q });
}
function kHostNext() {
  const r = RM, st = kSt(); if (!rmHost()) return;
  rmClear();
  const q = (st.q || []).filter(e => rmPlayer(e.pid));
  const e = q.shift();
  if (!e) { rmBroadcast({ phase: 'lobby', cur: null, votes: null, q }); return; }
  const t = S.byId.get(e.id);
  rmBroadcast({ phase: 'sing', cur: { ...e, at: hostNow() + 5000 }, q, votes: null });
  // filet de sécurité : si le chanteur ne dit jamais qu'il a fini
  rmLater(() => kHostEnd(e.k), ((t && t.duration) || 300) * 1000 + 25000);
}
function kHostEnd(k) {
  const r = RM, st = kSt(); if (!rmHost() || st.phase !== 'sing' || !st.cur || st.cur.k !== k) return;
  rmClear();
  const voters = r.players.filter(p => p.id !== st.cur.pid);
  if (st.cfg && st.cfg.votes && voters.length) {
    rmBroadcast({ phase: 'vote', votes: {}, vEnd: hostNow() + 20000 });
    rmLater(kHostClose, 20000);
  } else kHostClose();
}
function kHostVote(pid, k, s) {
  const r = RM, st = kSt(); if (!rmHost() || st.phase !== 'vote' || !st.cur || st.cur.k !== k || pid === st.cur.pid || !rmPlayer(pid)) return;
  if (st.votes && st.votes[pid]) return;
  const votes = { ...(st.votes || {}), [pid]: s };
  rmBroadcast({ votes });
  if (KC.allVoted(votes, rmIds(), st.cur.pid)) { rmClear(); rmLater(kHostClose, 900); }
}
function kHostClose() {
  const st = kSt(); if (!rmHost() || !st.cur || (st.phase !== 'vote' && st.phase !== 'sing')) return;
  rmClear();
  const on = st.cfg && st.cfg.votes, { avg, n } = on ? KC.tally(st.votes || {}) : { avg: null, n: 0 };
  const perfs = [...(st.perfs || []), { k: st.cur.k, pid: st.cur.pid, name: st.cur.name, id: st.cur.id, avg, n }].slice(-60);
  const q = KC.fairQueue(st.q || [], st.cur.pid);
  rmBroadcast({ phase: 'score', perfs, last: st.cur.pid, q, nEnd: hostNow() + 9000 });
  rmLater(() => { if (kSt().q && kSt().q.length) kHostNext(); else rmBroadcast({ phase: 'lobby', cur: null, votes: null }); }, 9000);
}
function kHostTakeOver() {
  const st = kSt(); if (!rmHost()) return;
  rmClear();
  if (st.phase === 'sing' && st.cur) { if (!rmPlayer(st.cur.pid)) kHostEnd(st.cur.k); else rmLater(() => kHostEnd(st.cur.k), Math.max(5000, ((S.byId.get(st.cur.id) || {}).duration || 300) * 1000)); }
  else if (st.phase === 'vote') rmLater(kHostClose, 12000);
  else if (st.phase === 'score') rmLater(() => kHostNext(), 4000);
}
// un joueur s'en va : sa place dans la file disparaît ; si c'était le chanteur, on passe
function kOnPresence() {
  const st = kSt(); if (!rmHost() || !st.phase) return;
  if (st.phase === 'sing' && st.cur && !rmPlayer(st.cur.pid)) { kHostEnd(st.cur.k); return; }
  const q = (st.q || []).filter(e => rmPlayer(e.pid));
  if (q.length !== (st.q || []).length) rmBroadcast({ q });
  if (st.phase === 'vote' && st.cur && KC.allVoted(st.votes || {}, rmIds(), st.cur.pid)) { rmClear(); rmLater(kHostClose, 600); }
}

/* messages reçus (true = traité) */
function kOnMsg(m) {
  const r = RM, st = kSt();
  switch (m.t) {
    case 'kq': if (rmHost()) kHostAdd(m.from, m.id); return true;
    case 'kx': if (rmHost()) rmBroadcast({ q: KC.removeEntry(st.q || [], m.k, m.from, false) }); return true;
    case 'kend': if (rmHost() && st.cur && st.cur.pid === m.from) kHostEnd(m.k); return true;
    case 'kv': if (rmHost()) kHostVote(m.from, m.k, m.s); return true;
    case 'kpos': if (st.cur && st.cur.k === m.k && st.cur.pid === m.from) { r.kPos = { p: m.p, at: m.at, run: m.run }; } return true;
    case 'rtc': if (m.to === r.me.id) kRtc(m); return true;
  }
  return false;
}

/* ----- mon rôle pendant un chant : chanteur ou auditeur ----- */
function kApply() {
  const r = RM, st = kSt();
  const want = st.phase === 'sing' && st.cur ? (st.cur.pid === r.me.id ? 'sing' : 'listen') + ':' + st.cur.k : '';
  if (r.kRole !== want) {
    kRoleStop(r);
    r.kRole = want;
    if (want.startsWith('sing:')) kSingStart(st.cur);
    else if (want.startsWith('listen:')) kListenStart(st.cur);
  }
}
function kRoleStop(r) {
  if (!r) return;
  clearInterval(r.kPosT); clearTimeout(r.kStartT); clearTimeout(r.kFallT);
  if (r.kPcs) { r.kPcs.forEach(pc => { try { pc.close(); } catch (e) {} }); }
  r.kPcs = new Map(); r.kIce = new Map();
  if (r.kAudio) { try { r.kAudio.pause(); r.kAudio.srcObject = null; } catch (e) {} }
  r.kPos = null; r.kNet = ''; r.kLocal = false; r.kTap = false;
  if (KP.live) KP.stop();
  r.kRole = '';
}
async function kSingStart(cur) {
  const r = RM, t = S.byId.get(cur.id); if (!t) return;
  kLyrLoad(t.id);
  r.kNet = 'mic';
  const ok = await KP.load(t);
  if (RM !== r || !r.kRole.endsWith(cur.k)) return;
  if (!ok) { toast('Ce son ne se charge pas chez toi : on passe au suivant'); kSendEnd(cur.k); return; }
  KP.onEnd = () => kSendEnd(cur.k);
  const mic = await KP.micOn();
  if (RM !== r || !r.kRole.endsWith(cur.k)) return;
  r.kMic = mic;
  if (!mic) toast('Micro indisponible : les autres entendront seulement la musique');
  r.kNet = 'ok';
  r.players.forEach(p => { if (p.id !== r.me.id) kOffer(p.id, cur.k); });
  const wait = Math.max(0, cur.at - hostNow());
  r.kStartT = setTimeout(() => { if (RM === r && r.kRole.endsWith(cur.k)) KP.play().then(ok => { r.kTap = !ok; kDraw($('roomBox')); }); }, wait);
  r.kPosT = setInterval(() => { if (RM === r && KP.live) rmSend({ t: 'kpos', k: cur.k, p: KP.time, at: hostNow(), run: !KP.paused }); }, 1000);
  kDraw($('roomBox')); kTickStart();
}
function kSendEnd(k) { if (!RM) return; KP.pause(); if (rmHost()) kHostEnd(k); else rmSend({ t: 'kend', k }); }
function kListenStart(cur) {
  const r = RM; const t = S.byId.get(cur.id); if (!t) return;
  kLyrLoad(t.id);
  if (!engine.paused) engine.pause();
  if (!r.kAudio) { r.kAudio = new Audio(); r.kAudio.autoplay = true; r.kAudio.volume = KP.vol; }
  r.kNet = 'wait';
  // pas de son du chanteur au bout de quelques secondes : on propose la musique seule, calée sur sa position
  r.kFallT = setTimeout(() => { if (RM === r && r.kRole.endsWith(cur.k) && r.kNet !== 'ok') { r.kNet = 'fail'; kDraw($('roomBox')); } }, 12000);
  kTickStart();
}
// nouvel arrivant pendant que je chante : je lui envoie mon son
function kPeersSync() {
  const r = RM; if (!r || !r.kRole.startsWith('sing:')) return;
  const k = r.kRole.slice(5);
  r.players.forEach(p => { if (p.id !== r.me.id && !r.kPcs.has(p.id)) kOffer(p.id, k); });
  [...r.kPcs.keys()].forEach(id => { if (!rmPlayer(id)) { try { r.kPcs.get(id).close(); } catch (e) {} r.kPcs.delete(id); } });
}
const kOpus = sdp => sdp.replace(/a=fmtp:(\d+) (.*minptime.*)/g, (l, pt, p) => /stereo=1/.test(p) ? l : `a=fmtp:${pt} ${p};stereo=1;sprop-stereo=1;maxaveragebitrate=128000`);
function kPc(r, pid, k) {
  const pc = new RTCPeerConnection({ iceServers: KICE });
  r.kPcs.set(pid, pc);
  pc.onicecandidate = e => { if (e.candidate) rmSend({ t: 'rtc', to: pid, k, c: e.candidate.toJSON() }); };
  return pc;
}
async function kOffer(pid, k) {
  const r = RM; if (!window.RTCPeerConnection) return;
  const stream = KP.stream(); if (!stream) return;
  try {
    const pc = kPc(r, pid, k);
    stream.getTracks().forEach(tr => pc.addTrack(tr, stream));
    const off = await pc.createOffer();
    await pc.setLocalDescription({ type: 'offer', sdp: kOpus(off.sdp) });
    rmSend({ t: 'rtc', to: pid, k, d: { type: 'offer', sdp: pc.localDescription.sdp } });
  } catch (e) { /* ce joueur entendra la musique seule */ }
}
async function kRtc(m) {
  const r = RM, st = kSt();
  if (!st.cur || st.cur.k !== m.k || r.kRole !== (st.cur.pid === r.me.id ? 'sing:' : 'listen:') + m.k) return;
  try {
    if (m.d && m.d.type === 'offer' && m.from === st.cur.pid) {
      const old = r.kPcs.get(m.from); if (old) try { old.close(); } catch (e) {}
      const pc = kPc(r, m.from, m.k);
      pc.ontrack = e => {
        const a = r.kAudio; a.srcObject = e.streams[0];
        a.play().then(() => { r.kNet = 'ok'; kDraw($('roomBox')); }).catch(() => { r.kNet = 'tap'; kDraw($('roomBox')); });
      };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && RM === r) { r.kNet = 'fail'; kDraw($('roomBox')); } };
      await pc.setRemoteDescription(m.d);
      kIceFlush(r, m.from);
      const ans = await pc.createAnswer();
      await pc.setLocalDescription({ type: 'answer', sdp: kOpus(ans.sdp) });
      rmSend({ t: 'rtc', to: m.from, k: m.k, d: { type: 'answer', sdp: pc.localDescription.sdp } });
    } else if (m.d && m.d.type === 'answer') {
      const pc = r.kPcs.get(m.from); if (pc && !pc.remoteDescription) { await pc.setRemoteDescription(m.d); kIceFlush(r, m.from); }
    } else if (m.c) {
      const pc = r.kPcs.get(m.from);
      if (pc && pc.remoteDescription) await pc.addIceCandidate(m.c);
      else { if (!r.kIce.has(m.from)) r.kIce.set(m.from, []); r.kIce.get(m.from).push(m.c); }
    }
  } catch (e) { /* message hors séquence : ignoré */ }
}
function kIceFlush(r, pid) { const l = r.kIce.get(pid) || [], pc = r.kPcs.get(pid); r.kIce.delete(pid); if (pc) l.forEach(c => pc.addIceCandidate(c).catch(() => {})); }
// secours : musique seule chez l'auditeur, calée sur la position du chanteur
async function kLocalFallback() {
  const r = RM, st = kSt(); if (!r || !st.cur) return;
  const t = S.byId.get(st.cur.id); if (!t) return;
  r.kLocal = true; r.kNet = 'local';
  const ok = await KP.load(t); if (!ok || RM !== r) return;
  KP.seek(KC.singerPos(r.kPos, hostNow(), 0)); KP.play(); kDraw($('roomBox'));
}

/* ----- affichage du salon ----- */
function kSkeleton() {
  const r = RM;
  return `<div class="kr-room" data-kr="${esc(r.code)}">
    <div class="rm-head">
      <div><small class="ai-k">${I.mic}Karaoké en ligne</small><h1>Karaoké <span class="rm-code">${esc(r.code)}</span></h1><p class="muted" id="krSub"></p></div>
      <div class="row"><button class="pill" data-rmshare>${I.share} Inviter</button><button class="chip" data-rmcopy>Copier le code</button><button class="chip" data-rmleave>Quitter</button></div>
    </div>
    ${!S.user ? `<label class="rm-guest"><span>Ton pseudo</span><input class="input" id="rmName" maxlength="24" value="${esc(r.me.name === 'Invité' ? '' : r.me.name)}" placeholder="Invité" autocomplete="nickname"></label>` : ''}
    <div class="kr-grid">
      <div class="kr-main"><div class="kr-stage on" id="krStage"></div>
        <div class="rm-react">${RC.EMOJIS.map(e => `<button data-rmemo="${e}" aria-label="Réaction ${e}">${e}</button>`).join('')}</div></div>
      <aside class="kr-aside">
        <div class="rm-card"><h3>À suivre <small id="krQn"></small></h3><div id="krQ"></div></div>
        <div class="rm-card"><h3>Je veux chanter…</h3><input class="input" id="krSearch" placeholder="Chercher un titre ou un artiste…" autocomplete="off" aria-label="Chercher un son"><ul class="kr-pick" id="krPick"></ul></div>
        <div class="rm-card"><h3>Dans le salon <small id="krCount"></small></h3><div id="krPeople"></div></div>
        <div class="rm-card" id="krCfgCard"></div>
      </aside>
    </div></div>`;
}
function kStageHtml() {
  const r = RM, st = kSt(), cur = st.cur, t = cur && S.byId.get(cur.id), me = r.me.id, host = rmHost();
  const singer = cur && (rmPlayer(cur.pid) || { name: cur.name });
  const nxE = (st.q || [])[0], nx = nxE && S.byId.get(nxE.id);
  const nextLine = nx ? `<p class="kr-nextup">Ensuite : <b>${esc(nxE.name)}</b> · ${esc(nx.title)}</p>` : '';
  if (st.phase === 'lobby' || !t) {
    return `<div class="kr-idle"><div class="kr-mic">${I.mic}</div>
      <h2>${nx ? 'Tout le monde est prêt ?' : 'Inscris-toi pour chanter'}</h2>
      <p>${nx ? `On commence avec <b>${esc(nxE.name)}</b> sur « ${esc(nx.title)} ».` : 'Choisis un son dans « Je veux chanter… » : la file passe à tour de rôle.'}</p>
      ${nx ? (host ? `<button class="pill big" data-krgo>${I.play} Lancer le karaoké</button>` : '<small class="muted">L\'hôte lance le karaoké.</small>') : ''}
      <small class="muted">🎧 Avec un casque ou des écouteurs, ta voix sort propre chez les autres.</small></div>`;
  }
  const bg = `<div class="kr-bg" style="background-image:url('${esc(t.cover_url || '')}')"></div>`;
  const head = `<div class="kr-top"><div class="kr-now">${art(t)}<span><b>${esc(t.title)}</b><small>${esc(artistText(t))}</small></span></div><span class="kr-singer">${rmAv(singer, 26)}<b>${cur.pid === me ? 'À toi !' : esc(singer.name)}</b></span></div>`;
  if (st.phase === 'sing') {
    const mine = cur.pid === me;
    let net = '';
    if (mine && r.kTap) net = '<button class="pill big" data-krplay>' + I.play + ' Lancer la musique</button>';
    else if (mine) net = r.kNet === 'mic' ? '<span class="kr-badge">Autorise le micro…</span>' : r.kMic ? `<span class="kr-badge live">${I.mic} Micro en direct</span>` : '<span class="kr-badge warn">Sans micro</span>';
    else net = r.kNet === 'ok' ? '<span class="kr-badge live">En direct</span>' : r.kNet === 'local' ? '<span class="kr-badge warn">Musique seule (voix indisponible)</span>' : r.kNet === 'tap' ? '<button class="pill" data-krhear>🔊 Touche pour écouter</button>' : r.kNet === 'fail' ? `<span class="kr-fail">Le son du chanteur n'arrive pas jusqu'à toi (réseau). <button class="chip" data-krlocal>Écouter la musique seule</button></span>` : '<span class="kr-badge">Connexion au son du chanteur…</span>';
    const ctl = mine ? `<div class="kr-ctl">${kBadge()}${kVoiceHtml()}${kVolHtml()}<button class="chip" data-krstop>Terminer</button></div>`
      : `<div class="kr-ctl">${net}<label class="kr-range"><span>${I.vol}</span><input type="range" min="0" max="100" step="2" value="${Math.round(KP.vol * 100)}" data-krhearvol aria-label="Volume"></label>${host ? '<button class="chip" data-krskip>Passer</button>' : ''}</div>`;
    return `${bg}${head}<div class="kr-pre" id="krPre" hidden></div>${kLyrHtml()}
      <div class="kr-bar"><i id="krProg"></i></div><div class="kr-times"><span id="krTime">0:00</span><span>${fmt(t.duration || 0)}</span></div>
      ${mine ? `<div class="kr-status">${net}</div>` : ''}${ctl}<div class="rm-emos" id="rmEmos" aria-hidden="true"></div>`;
  }
  if (st.phase === 'vote') {
    const mine = cur.pid === me, voted = st.votes && st.votes[me], nv = Object.keys(st.votes || {}).length, need = r.players.length - 1;
    const stars = mine ? `<p class="kr-wait">Les autres votent pour toi… <b>${nv}/${need}</b></p>`
      : voted ? `<p class="kr-wait">Merci ! Tu as mis ${'★'.repeat(voted)} · <b>${nv}/${need}</b> votes</p>`
      : `<div class="kr-stars" role="group" aria-label="Ta note">${[1, 2, 3, 4, 5].map(n => `<button data-krvote="${n}" aria-label="${n} étoile${n > 1 ? 's' : ''}">★</button>`).join('')}</div>`;
    return `${bg}${head}<div class="kr-vote"><h2>${mine ? 'Bien joué !' : `Note la prestation de ${esc(singer.name)}`}</h2>${stars}<div class="kr-timer"><i id="krVoteT"></i></div></div><div class="rm-emos" id="rmEmos" aria-hidden="true"></div>`;
  }
  // score
  const p = (st.perfs || [])[st.perfs.length - 1] || {};
  const res = st.cfg && st.cfg.votes ? (p.avg != null ? `<div class="kr-score"><b>${String(p.avg).replace('.', ',')}</b><span>${'★'.repeat(Math.round(p.avg))}${'☆'.repeat(5 - Math.round(p.avg))}</span><small>${p.n} vote${p.n > 1 ? 's' : ''} · +${KC.perfPoints(p.avg)} pts</small></div>` : '<p class="muted">Personne n\'a voté.</p>') : '';
  return `${bg}${head}<div class="kr-vote"><h2>Bravo ${esc(singer.name)} ! 👏</h2>${res}${nextLine || (host ? '' : '')}${host && nx ? `<button class="pill" data-krgo>${I.play} Suivant maintenant</button>` : ''}</div><div class="rm-emos" id="rmEmos" aria-hidden="true"></div>`;
}
function kDraw(box) {
  const r = RM; if (!r || !box) return;
  if (r.status === 'fail' || r.status === 'connecting' || !r.st) { box.innerHTML = roomHtml(); return; }
  if (box.firstElementChild?.dataset?.kr !== r.code) { box.innerHTML = kSkeleton(); r.parts = {}; kPickDraw(); }
  const put = (id, html) => { if (r.parts[id] !== html) { r.parts[id] = html; const el = $(id); if (el) el.innerHTML = html; return true; } return false; };
  const st = kSt(), host = rmHost(), me = r.me.id;
  $('krSub').textContent = r.players.length < 2 ? 'Tu es seul pour l\'instant : envoie le code ou le lien à tes amis.' : `${r.players.length} personnes dans le karaoké.`;
  $('krCount').textContent = r.players.length + '/' + ROOM_MAX;
  const stageKey = [st.phase, st.cur && st.cur.k, r.kNet, r.kMic, r.kTap, st.phase === 'vote' ? JSON.stringify(st.votes) : '', (st.q || []).map(e => e.k).join(','), host, KP.inst, KP.ok, st.phase === 'score' ? (st.perfs || []).length : ''].join('|');
  if (r.parts.stageKey !== stageKey) { r.parts.stageKey = stageKey; $('krStage').innerHTML = kStageHtml(); kLyrPaint(true); }
  const q = st.q || [];
  $('krQn').textContent = q.length ? q.length : '';
  put('krQ', q.length ? `<ol class="kr-q">${q.map(e => { const t = S.byId.get(e.id); return t ? `<li class="${e.pid === me ? 'me' : ''}">${art(t)}<span><b>${esc(t.title)}</b><small>${I.mic} ${esc(e.name)}${e.pid === me ? ' (toi)' : ''}</small></span>${e.pid === me || host ? `<button class="ic sm" data-krx="${esc(e.k)}" aria-label="Retirer">${I.x}</button>` : ''}</li>` : ''; }).join('')}</ol>` : '<p class="muted">Personne n\'est inscrit. Choisis un son juste en dessous !</p>');
  const rank = KC.standings(st.perfs || [], r.players), votes = st.cfg && st.cfg.votes;
  put('krPeople', `<ul class="rm-players">${(votes ? rank.filter(s => rmPlayer(s.id)) : r.players).map(s => { const p = rmPlayer(s.id) || s; const sc = rank.find(x => x.id === p.id) || { pts: 0, n: 0 }; return `<li class="${p.id === me ? 'me' : ''}">${rmAv(p, 32)}<span class="rm-name">${esc(p.name)}${p.id === me ? ' <small>(toi)</small>' : ''}${p.id === r.host ? `<span class="rm-host" title="Hôte">${I.crown}</span>` : ''}</span>${st.cur && st.cur.pid === p.id && st.phase === 'sing' ? `<span class="rm-ready">${I.mic}</span>` : ''}<span class="rm-score">${votes ? sc.pts + ' pts' : sc.n ? sc.n + ' son' + (sc.n > 1 ? 's' : '') : ''}</span></li>`; }).join('')}</ul>`);
  put('krCfgCard', host ? `<h3>Réglages</h3><label class="kr-switch"><input type="checkbox" data-krvotes ${st.cfg && st.cfg.votes ? 'checked' : ''}><span><b>Votes après chaque chanson</b><small>Les autres notent de 1 à 5 étoiles, et un classement se fait.</small></span></label>` : `<h3>Réglages</h3><p class="muted">${st.cfg && st.cfg.votes ? 'Votes activés : chaque prestation est notée de 1 à 5 étoiles.' : 'Ambiance libre : pas de votes.'}</p>`);
  kTickStart();
}
// la pastille et les messages communs (applaudissements) restent ceux des salons

/* ----- boucle d'affichage (paroles, barre, décomptes) ----- */
let kRaf = 0;
function kTickStart() { cancelAnimationFrame(kRaf); kRaf = requestAnimationFrame(kTick); }
function kTick() {
  const room = RM && RM.kind === 'karaoke' && $('krStage') && RM.st;
  const home = !room && kTab === 'home' && KL.cur && $('krStage');
  if (!room && !home) return;
  let t = 0, d = 1;
  if (home) { t = KP.time; d = KP.dur || 1; }
  else {
    const r = RM, st = r.st;
    if (st.phase === 'sing' && st.cur) {
      const left = (st.cur.at - hostNow()) / 1000, pre = $('krPre');
      if (pre) { pre.hidden = left <= 0; if (left > 0) pre.textContent = Math.ceil(left); }
      if (r.kRole.startsWith('sing:') || r.kLocal) t = KP.time; else t = KC.singerPos(r.kPos, hostNow());
      d = (S.byId.get(st.cur.id) || {}).duration || KP.dur || 1;
    }
    if (st.phase === 'vote' && $('krVoteT')) $('krVoteT').style.width = Math.max(0, Math.min(100, (st.vEnd - hostNow()) / 200)) + '%';
  }
  kLyrTick(t);
  const p = $('krProg'); if (p) p.style.width = Math.min(100, t / d * 100) + '%';
  const tm = $('krTime'), s = fmt(t); if (tm && tm.textContent !== s) tm.textContent = s;
  kRaf = requestAnimationFrame(kTick);
}
function kRedraw() { if (RM && RM.kind === 'karaoke') kDraw($('roomBox')); else if ($('krStage') && kTab === 'home') kHomeDraw(); }

/* ----- actions ----- */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-krtab],[data-kradd],[data-krsing],[data-krai],[data-krstart],[data-krtoggle],[data-krnext],[data-krrestart],[data-krup],[data-krdel],[data-krclap],[data-krfull],[data-krgo],[data-krx],[data-krvote],[data-krstop],[data-krskip],[data-krhear],[data-krlocal],[data-krplay]');
  if (!b) return;
  const d = b.dataset;
  if ('krtab' in d) { kTab = d.krtab === 'online' ? 'online' : 'home'; saveJSON('spotiroh.ktab', kTab); kBodyDraw(); kPickDraw(); return; }
  if ('krai' in d) { kAI(d.krai, b); return; }
  if ('kradd' in d) { kHomeAdd(d.kradd); return; }
  if ('krstart' in d) { kHomeStart(); return; }
  if ('krtoggle' in d) { if (!KL.cur) return; if (KP.paused) KP.play().then(() => kHomeDraw()); else { KP.pause(); kHomeDraw(); } return; }
  if ('krnext' in d) { KP.pause(); kHomeStart(); return; }
  if ('krrestart' in d) { KP.seek(0); KP.play(); kLyr.i = -2; setTimeout(kHomeDraw, 60); return; }
  if ('krup' in d) { const i = KL.q.findIndex(x => x.k === d.krup); if (i > 0) { [KL.q[i - 1], KL.q[i]] = [KL.q[i], KL.q[i - 1]]; kSaveQ(); kHomeQueue(); } return; }
  if ('krdel' in d) { KL.q = KL.q.filter(x => x.k !== d.krdel); kSaveQ(); if (KL.cur) kHomeQueue(); else kHomeDraw(); return; }
  if ('krclap' in d) { kClap(); return; }
  if ('krfull' in d) { const s = $('krStage'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (s && s.requestFullscreen) s.requestFullscreen().catch(() => toast('Plein écran indisponible ici')); return; }
  // salon en ligne
  if (!RM || RM.kind !== 'karaoke') return;
  const st = kSt();
  if ('krsing' in d) {
    const mine = (st.q || []).filter(x => x.pid === RM.me.id);
    if (mine.some(x => x.id === d.krsing)) { toast('Tu as déjà demandé ce son'); return; }
    if (mine.length >= KC.MAX_EACH) { toast(`${KC.MAX_EACH} sons en attente au maximum`); return; }
    KP.ensure(); if (KP.ctx) KP.ctx.resume().catch(() => {});
    if (rmHost()) kHostAdd(RM.me.id, d.krsing); else rmSend({ t: 'kq', id: d.krsing });
    const t = S.byId.get(d.krsing); toast(`Inscrit pour « ${t ? t.title : 'ce son'} »`); $('krSearch').value = ''; kPickDraw(); return;
  }
  if ('krgo' in d) { if (rmHost()) kHostNext(); return; }
  if ('krx' in d) { if (rmHost()) rmBroadcast({ q: KC.removeEntry(st.q || [], d.krx, RM.me.id, true) }); else rmSend({ t: 'kx', k: d.krx }); return; }
  if ('krvote' in d) { const s = Number(d.krvote); if (!st.cur) return; if (rmHost()) kHostVote(RM.me.id, st.cur.k, s); else { rmSend({ t: 'kv', k: st.cur.k, s }); RM.st = { ...st, votes: { ...(st.votes || {}), [RM.me.id]: s } }; kDraw($('roomBox')); } return; }
  if ('krstop' in d) { if (st.cur) kSendEnd(st.cur.k); return; }
  if ('krskip' in d) { if (rmHost() && st.cur) kHostEnd(st.cur.k); return; }
  if ('krhear' in d) { RM.kAudio && RM.kAudio.play().then(() => { RM.kNet = 'ok'; kDraw($('roomBox')); }).catch(() => {}); return; }
  if ('krlocal' in d) { kLocalFallback(); return; }
  if ('krplay' in d) { KP.play().then(ok => { RM.kTap = !ok; kDraw($('roomBox')); }); return; }
});
document.addEventListener('input', e => {
  const x = e.target; if (!x || !x.matches) return;
  if (x.id === 'krSearch') { kPickDraw(); return; }
  if (x.matches('[data-krvoice]')) { KP.setVoice(Number(x.value) / 100); const v = $('krVoiceV'); if (v) v.textContent = x.value + ' %'; return; }
  if (x.matches('[data-krvol]')) { KP.setVol(Number(x.value) / 100); return; }
  if (x.matches('[data-krhearvol]')) { KP.setVol(Number(x.value) / 100); if (RM && RM.kAudio) RM.kAudio.volume = KP.vol; return; }
});
document.addEventListener('change', e => {
  const x = e.target; if (!x || !x.matches) return;
  if (x.id === 'krWho') saveJSON('spotiroh.kwho', RC.cleanName(x.value).replace(/^Invité$/, ''));
  if (x.id === 'krImport') { const f = [...(x.files || [])]; x.value = ''; kImport(f); return; }
  if (x.matches('[data-krvotes]') && RM && rmHost()) { saveJSON('spotiroh.kvotes', x.checked); rmBroadcast({ cfg: { ...(kSt().cfg || {}), votes: x.checked } }); toast(x.checked ? 'Votes activés' : 'Ambiance libre : pas de votes'); }
});
document.addEventListener('submit', e => { if (e.target.closest && e.target.closest('.kr-pick')) e.preventDefault(); });
function kClap() {
  const box = $('rmEmos'); if (!box) return;
  for (let i = 0; i < 6; i++) setTimeout(() => { const el = document.createElement('span'); el.className = 'rm-emo'; el.style.left = (8 + Math.random() * 84) + '%'; el.innerHTML = '<b>👏</b>'; box.appendChild(el); setTimeout(() => el.remove(), 2600); }, i * 120);
}
// on quitte la page karaoké à la maison : la musique s'arrête
function kHomeStop() { if (!KL.cur) return; KP.stop(); KL.cur = null; KL.ended = false; clearInterval(KL.nextT); }
addEventListener('hashchange', () => { if (location.hash !== '#/karaoke') kHomeStop(); });

/* ---------- lecteur plein écran : à propos de l'artiste + balayage ---------- */
/* carte d'artiste (lecteur plein écran, page d'un son) : une par artiste, côte à côte en cas de feat */
function artistCard(p, inNp) {
  const mine = S.tracks.filter(x => artistsOf(x).some(a => a.id === p.id));
  const total = mine.reduce((a, x) => a + (x.plays || 0), 0);
  const bg = p.banner_url || mine[0]?.cover_url;
  return `<div class="artcard"><div class="ac-ban" style="${bg ? `background-image:url('${esc(bg)}')` : `background:linear-gradient(135deg,${esc(p.banner_color || '#3a1f17')},${esc(p.theme_color || 'var(--acc)')})`}"></div>
    <div class="ac-in">${avatar(p, 72)}<div class="ac-txt"><a href="#/u/${esc(p.id)}" ${inNp ? 'data-closenp' : ''}><b>${esc(p.username)}${cert(p, 18)}</b></a><small>${num(total)} écoutes · ${mine.length} son${mine.length > 1 ? 's' : ''}</small></div></div>
    ${p.bio ? `<p class="ac-bio">${esc(p.bio)}</p>` : ''}
    <div class="row ac-acts"><a class="pill ghost sm" href="#/u/${esc(p.id)}" ${inNp ? 'data-closenp' : ''}>Profil</a>${followBtn(p.id).replace('class="pill ', 'class="pill sm ')}</div></div>`;
}
async function renderAbout() {
  const box = $('npAbout'), t = cur(); if (!box) return;
  if (!t) { box.innerHTML = ''; return; }
  const al = t.album_id && S.albumById.get(t.album_id), arts = artistsOf(t);
  const credits = `<div class="credits"><h3>Crédits</h3>
    <div><span>Titre</span><b>${esc(t.title)}</b></div>
    <div><span>Artiste${arts.length > 1 ? 's' : ''}</span><b>${artistLinks(t)}</b></div>
    <div><span>Sortie</span><b>${relLabel(t)}</b></div>
    ${al ? `<div><span>Album</span><b><a class="alink" href="#/album/${esc(al.id)}" data-closenp>${esc(al.title)}</a>${t.track_no ? ' · piste ' + t.track_no : ''}</b></div>` : ''}
    ${t.duration ? `<div><span>Durée</span><b>${fmt(t.duration)}</b></div>` : ''}
    ${trackAwards(t).length ? `<div><span>Récompenses</span><b>${trackAwards(t).map(a => esc(a.name)).join(', ')}</b></div>` : ''}
    ${sb ? `<div><span>Écoutes</span><b>${num(t.plays)}</b></div>` : ''}</div>`;
  box.innerHTML = `<h3 class="about-h">${arts.length > 1 ? 'Les artistes' : 'À propos de l\'artiste'}</h3><div class="artcards n${Math.min(arts.length, 3)}">${arts.map(p => artistCard(p, true)).join('')}</div>${credits}`;
}
/* ---------- ordinateur : panneau « En lecture » à droite ---------- */
function renderSidePanel() {
  const box = $('rpanel'), t = cur(), show = !!t && prefs.panel !== false;
  box.hidden = !show; document.documentElement.classList.toggle('has-rpanel', show);
  $('panelBtn').classList.toggle('on', show);
  if (!show) return;
  const arts = artistsOf(t), al = t.album_id && S.albumById.get(t.album_id);
  const up = S.radio ? radioAt(Date.now(), 4).slice(1).map(x => x.t) : S.upNext.concat(S.queue.slice(S.qi + 1)).slice(0, 4).map(id => S.byId.get(id)).filter(Boolean);
  const nx = nextTier(t);
  box.innerHTML = `<div class="rp-head"><b>${S.radio ? '<span class="onair sm"><i></i>Direct</span> ' + esc(S.radioCfg?.name || 'Spotiroh Radio') : al ? esc(al.title) : 'En lecture'}</b><button class="ic sm" data-rpanel aria-label="Fermer le panneau">${I.x}</button></div>
    <button class="rp-art" data-opennp aria-label="Ouvrir le lecteur">${art(t)}</button>
    <div class="rp-meta"><div style="min-width:0"><a href="#/track/${esc(t.id)}"><h3>${esc(t.title)}${awardMini(t)}</h3></a><span>${artistLinks(t)}</span></div><button class="ic heart ${S.likes.has(t.id) ? 'on' : ''}" data-like="${esc(t.id)}" aria-label="J'aime">${S.likes.has(t.id) ? I.heartF : I.heart}</button></div>
    ${nx && sb ? `<div class="rp-card nexta small">${discSvg(nx.tier.color, 26)}<div style="flex:1;min-width:0"><b>${esc(nx.tier.name)} à ${nx.pct}%</b><span class="meter big"><i style="width:${nx.pct}%"></i></span></div></div>` : ''}
    ${arts.map(p => { const mine = S.tracks.filter(x => artistsOf(x).some(a => a.id === p.id)); return `<a class="rp-card rp-artist" href="#/u/${esc(p.id)}"><div class="rp-ban" style="${p.banner_url ? `background-image:url('${esc(p.banner_url)}')` : `background:linear-gradient(135deg,${esc(p.banner_color || '#3a1f17')},${esc(p.theme_color || 'var(--acc)')})`}"></div><div class="rp-ain">${avatar(p, 52)}<div style="min-width:0"><b>${esc(p.username)}${cert(p, 15)}</b><small>${num(mine.reduce((a, x) => a + (x.plays || 0), 0))} écoutes · ${mine.length} son${mine.length > 1 ? 's' : ''}</small></div></div>${p.bio ? `<p>${esc(p.bio)}</p>` : ''}</a>`; }).join('')}
    ${up.length ? `<div class="rp-card"><div class="row" style="justify-content:space-between;margin-bottom:6px"><b>À suivre</b>${S.radio ? '' : '<button class="link" data-openq>File d\'attente</button>'}</div>${up.map(x => `<div class="rp-q">${art(x)}<div style="min-width:0"><b>${esc(x.title)}</b><small>${esc(artistText(x))}</small></div></div>`).join('')}</div>` : ''}`;
}
$('panelBtn').innerHTML = I.panel;
$('djBtn').innerHTML = I.wave; updateXfBtn();
$('focusBtn').innerHTML = I.focus;
$('npFocus').onclick = () => { $('np').hidden = true; toggleFocus(true); };
$('npPip').hidden = !('documentPictureInPicture' in window); $('npPip').onclick = () => openPip();
$('rpanel').addEventListener('click', e => { if (e.target.closest('[data-opennp]')) openNP(false); if (e.target.closest('[data-openq]')) openQueue(); });
$('npAbout').addEventListener('click', e => { if (e.target.closest('[data-closenp]')) $('np').hidden = true; });

function swipeable(el, opts) {
  let x0 = 0, y0 = 0, dx = 0, on = false, moved = false;
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && !opts.mouse) return; on = true; moved = false; x0 = e.clientX; y0 = e.clientY; dx = 0; try { el.setPointerCapture(e.pointerId); } catch (x) {} });
  el.addEventListener('pointermove', e => {
    if (!on) return; dx = e.clientX - x0; const dy = e.clientY - y0;
    if (!moved && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { on = false; return; }
    if (Math.abs(dx) > 8) { moved = true; opts.move && opts.move(dx); }
  });
  const end = () => { if (!on) return; on = false; if (moved) { opts.end(dx); el.dataset.swiped = '1'; setTimeout(() => delete el.dataset.swiped, 50); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', () => { on = false; opts.end(0); });
}
function swipeTrack(dir) { if (dir < 0) next(); else prev(true); }
// pochette du lecteur plein écran
{
  const box = $('npArtBox'), img = $('npArt');
  swipeable(box, {
    mouse: true,
    move: dx => { box.classList.add('dragging'); img.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; img.style.opacity = String(Math.max(.35, 1 - Math.abs(dx) / 400)); },
    end: dx => {
      box.classList.remove('dragging'); img.style.transform = ''; img.style.opacity = '';
      if (Math.abs(dx) < 70) return;
      const dir = dx < 0 ? -1 : 1;
      box.classList.add(dir < 0 ? 'out-left' : 'out-right');
      setTimeout(() => { box.classList.remove('out-left', 'out-right'); box.classList.add(dir < 0 ? 'in-left' : 'in-right'); swipeTrack(dir); requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('in-left', 'in-right'))); }, 220);
    },
  });
}
// mini-lecteur (téléphone)
{
  const meta = $('meta');
  swipeable(meta, {
    move: dx => { meta.classList.add('swiping'); meta.querySelectorAll('.art,.mt').forEach(n => { n.style.transform = `translateX(${dx}px)`; n.style.opacity = String(Math.max(.3, 1 - Math.abs(dx) / 220)); }); },
    end: dx => { meta.classList.remove('swiping'); meta.querySelectorAll('.art,.mt').forEach(n => { n.style.transform = ''; n.style.opacity = ''; }); if (Math.abs(dx) >= 60 && S.curId) swipeTrack(dx < 0 ? -1 : 1); },
  });
  meta.addEventListener('click', e => { if (meta.dataset.swiped) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

/* ---------- clics délégués ---------- */
document.addEventListener('click', async e => {
  const g = s => e.target.closest(s);
  let b;
  if ((b = g('[data-go]'))) { location.hash = b.dataset.go; return; }
  // V4 : IA, Flux Continu, file, Top, Blind Test, Focus
  if ((b = g('[data-aifb]'))) { aiFeedback(b.dataset.id, Number(b.dataset.aifb)); return; }
  if ((b = g('[data-ailess]'))) { artistLess(b.dataset.ailess); return; }
  if ((b = g('[data-aishuffle]'))) { aiBump++; refreshAI(); return; }
  if ((b = g('[data-aienergyauto]'))) { e.preventDefault(); taste.prefs.energy = null; saveTaste(); const box = b.closest('.aictl'); if (box) box.outerHTML = aiControlsHtml(); refreshAI(); if (S.flow) reshapeFlow(); return; }
  if ((b = g('[data-aireset]'))) { if (!await ask('Repartir de zéro ?', 'L\'IA oublie ce qu\'elle a appris de tes écoutes sur cet appareil. Tes likes et ton historique restent.', 'Réinitialiser', true)) return; taste.reset(); saveTaste(); refreshAI(); toast('IA remise à zéro'); return; }
  if ((b = g('[data-mp3]'))) { downloadMp3(b.dataset.mp3); return; }
  if ((b = g('[data-flux]'))) { const sd = b.dataset.flux || null; if (S.flow && (!sd || sd === S.curId)) { location.hash = '#/flux'; return; } if (!S.flow && S.flowOff && (!sd || sd === S.curId)) { resumeFlow(); return; } startFlow(sd); return; }
  if ((b = g('[data-flowresume]'))) { resumeFlow(); return; }
  if ((b = g('[data-flowpause]'))) { pauseFlow(); return; }
  if ((b = g('[data-steer]'))) { steerFlow(b.dataset.steer); return; }
  if ((b = g('[data-flowmenu]'))) { flowMenu(b); return; }
  if ((b = g('[data-qtab]'))) { qTab = b.dataset.qtab; renderQueue(); return; }
  if ((b = g('[data-histclear]'))) { if (!await ask('Effacer l\'historique ?', 'Ton historique d\'écoute sur cet appareil sera vidé. Les écoutes déjà comptées restent dans le Top.', 'Effacer', true)) return; hist = []; saveJSON('spotiroh.hist', []); renderQueue(); toast('Historique effacé'); return; }
  if ((b = g('[data-qadd]'))) { addNext(b.dataset.qadd, true); return; }
  if ((b = g('[data-playat]'))) { const [id, s] = b.dataset.playat.split(':'); setQueue(S.tracks.map(t => t.id), id, 'all'); playTrack(id, { offset: Number(s) || 0 }); return; }
  if ((b = g('[data-topgenre]'))) { S.topGenre = b.dataset.topgenre; route(); return; }
  if ((b = g('[data-resume]'))) { toggle(); b.closest('.band')?.remove(); return; }
  if ((b = g('[data-btset]'))) { const s = b.dataset.btset, i = s.indexOf(':'); btSet(s.slice(0, i), s.slice(i + 1)); return; }
  if ((b = g('[data-btstart]'))) { btStart(); return; }
  if ((b = g('[data-btchoice]'))) { btAnswerChoice(Number(b.dataset.btchoice)); return; }
  if ((b = g('[data-btnext]'))) { btNext(); return; }
  if ((b = g('[data-btskip]'))) { btReveal(false, 'skip'); return; }
  if ((b = g('[data-btquit]'))) { btQuit(false); btDone = null; btDraw(); return; }
  if ((b = g('[data-btagain]'))) { btDone = null; btStart(); return; }
  if ((b = g('[data-btsetup]'))) { btDone = null; btDraw(); return; }
  if ((b = g('[data-btshare]'))) { btShare(); return; }
  if ((b = g('[data-focus]'))) { toggleFocus(); return; }
  if ((b = g('[data-keys]'))) { showKeys(); return; }
  if ((b = g('[data-openhist]'))) { openQueue('hist'); return; }
  if ((b = g('[data-openq]')) && !b.closest('#rpanel')) { openQueue('queue'); return; }
  if ((b = g('[data-xfset]'))) { setXf(Number(b.dataset.xfset)); route(); return; }
  if ((b = g('[data-analyze]'))) { analyzeTracks(b.dataset.analyze === 'all'); return; }
  if ((b = g('[data-play]'))) { const id = b.dataset.play; if (id === S.curId) toggle(); else playFrom(id, b.dataset.ctx || 'all'); return; }
  if ((b = g('[data-playall]'))) { const k = b.dataset.playall; const list = S.ctx.get(k) || []; if (S.curId && list.includes(S.curId) && S.queue.join() === list.join()) toggle(); else playAll(k, false); return; }
  if ((b = g('[data-shuffleall]'))) { playAll(b.dataset.shuffleall, true); toast('Lecture aléatoire'); return; }
  if ((b = g('[data-like]')) && !b.id) { toggleLike(b.dataset.like, b); return; }
  if ((b = g('[data-more]'))) { trackMenu(b, b.dataset.more, b.dataset.ctx, b.dataset.pl); return; }
  if ((b = g('[data-fr]'))) { b.disabled = true; friendAction(b.dataset.fr, b.dataset.uid); return; }
  if ((b = g('[data-share]'))) { shareMenu(b, b.dataset.share); return; }
  if ((b = g('[data-lyrics]'))) { const id = b.dataset.lyrics; if (S.curId !== id) playFrom(id, 'all'); setTimeout(() => openNP(true), 60); return; }
  if ((b = g('[data-auth]'))) { authModal(b.dataset.auth); return; }
  if ((b = g('[data-newpl]'))) { newPlaylist(); return; }
  if ((b = g('[data-plmenu]'))) { playlistMenu(b, b.dataset.plmenu); return; }
  if ((b = g('[data-logout]'))) { await sb.auth.signOut(); toast('Déconnecté'); location.hash = '#/'; return; }
  if ((b = g('[data-qclose]'))) { $('queue').hidden = true; return; }
  if ((b = g('[data-qclear]'))) { S.upNext = []; renderQueue(); return; }
  if ((b = g('[data-qdel]'))) {
    const [k, i] = b.dataset.qdel.split(':');
    if (k === 'up') S.upNext.splice(+i, 1);
    else { const ahead = S.queue.length - S.qi - 1; let id;
      if (+i < ahead) id = S.queue.splice(S.qi + 1 + +i, 1)[0]; else { id = S.queue.splice(+i - ahead, 1)[0]; S.qi--; }
      if (S.queueOrig && S.shuffle) { const j = S.queueOrig.indexOf(id); if (j >= 0) S.queueOrig.splice(j, 1); } else S.queueOrig = S.queue.slice(); }
    engine.invalidateNext(); renderQueue(); renderSidePanel(); return;
  }
  if ((b = g('[data-qplay]'))) {
    const [k, i] = b.dataset.qplay.split(':');
    if (k === 'cur') { openNP(false); return; }
    if (k === 'up') { const id = S.upNext.splice(+i, 1)[0]; if (id) playTrack(id); return; }
    const ahead = S.queue.length - S.qi - 1; S.qi = +i < ahead ? S.qi + 1 + +i : +i - ahead;
    playTrack(S.queue[S.qi]); return;
  }
  if ((b = g('[data-theme-set]'))) { setPref('theme', b.dataset.themeSet); route(); return; }
  if ((b = g('[data-acc]'))) { setPref('accent', b.dataset.acc); route(); return; }
  if ((b = g('[data-tog]'))) { const k = b.dataset.tog; setPref(k, !prefs[k]); b.setAttribute('aria-checked', !!prefs[k]); if (k === 'panel') renderSidePanel(); if (k === 'shareListening' && sb && S.user) { npSent = null; sb.from('profiles').update(prefs[k] && cur() ? { now_playing: cur().id, now_playing_at: new Date().toISOString() } : { now_playing: null, now_playing_at: null }).eq('id', S.user.id).then(() => {}); } return; }
  if ((b = g('[data-av]'))) { document.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('on', x === b)); b.closest('form').dataset.av = b.dataset.av; return; }
  if ((b = g('[data-delsub]'))) { if (!await ask('Retirer ce son ?', 'Ta proposition et son fichier seront supprimés.', 'Retirer', true)) return; const { data: t } = await sb.from('tracks').select('*').eq('id', b.dataset.delsub).maybeSingle(); await sb.from('tracks').delete().eq('id', b.dataset.delsub); if (t) { const p = [pathOf(t.audio_url), pathOf(t.cover_url)].filter(Boolean); if (p.length) await sb.storage.from(BUCKET).remove(p); } toast('Proposition retirée'); await loadPending(); route(); return; }
  if ((b = g('[data-approve]'))) { const { data: t } = await sb.from('tracks').select('id,title').eq('id', b.dataset.approve).maybeSingle(); approveModal(b.dataset.approve, t); return; }
  if ((b = g('[data-relnow]'))) { if (!await ask('Sortir maintenant ?', 'Le son apparaît tout de suite et tout le monde reçoit la notif.', 'Sortir maintenant')) return; await sb.from('tracks').update({ release_at: new Date(Date.now() - 1000).toISOString(), approved_at: new Date().toISOString() }).eq('id', b.dataset.relnow); toast('C\'est sorti ! Les notifs partent dans la minute.'); await loadCatalog(); route(); return; }
  if ((b = g('[data-reject]'))) { const note = await promptText('Refuser ce son', 'Un mot pour l\'auteur (il le verra)', 'Pas cette fois', 'Refuser'); if (note == null) return; const { error } = await sb.from('tracks').update({ status: 'rejected', review_note: note }).eq('id', b.dataset.reject); toast(error ? 'Erreur' : 'Son refusé'); await loadPending(); route(); return; }
  if ((b = g('[data-ndel]'))) { e.preventDefault(); deleteNotifs(Number(b.dataset.ndel)); return; }
  if ((b = g('[data-nclear]'))) { if (!await ask('Effacer toutes les notifications ?', 'Ta liste sera vide. Les nouvelles continueront d\'arriver.', 'Tout effacer', true)) return; deleteNotifs(); return; }
  if ((b = g('[data-nclose]'))) { closeNotifs(); return; }
  if ((b = g('[data-nread]'))) { await markRead(); drawNotifs(); return; }
  if ((b = g('[data-nid]'))) { markRead(Number(b.dataset.nid)); closeNotifs(); return; }
  if ((b = g('[data-radio]'))) { radioToggle(); return; }
  if ((b = g('[data-rpanel]'))) { setPref('panel', !prefs.panel); renderSidePanel(); return; }
  if ((b = g('[data-claim]'))) { const { data } = await sb.rpc('claim_creator'); if (data) { toast('Tu es maintenant le créateur de Spotiroh 👑'); const { data: s2 } = await sb.auth.getSession(); await setSession(s2.session); } else toast('Impossible : un créateur existe déjà'); return; }
  if ((b = g('[data-edittier]'))) { editTier(b.dataset.edittier); return; }
  if ((b = g('[data-deltier]'))) { const t = S.tiers.find(x => x.id === b.dataset.deltier); if (!t || !await ask('Supprimer « ' + t.name + ' » ?', 'Les sons qui avaient ce disque le perdent.', 'Supprimer', true)) return; await sb.from('award_tiers').delete().eq('id', t.id); toast('Disque supprimé'); await loadCatalog(); route(); return; }
  if ((b = g('[data-recompute]'))) { b.disabled = true; const { data, error } = await sb.rpc('recompute_awards'); toast(error ? 'Erreur' : data + ' disque(s) attribué(s) au total'); await loadCatalog(); route(); return; }
  if ((b = g('[data-editbadge]'))) { editBadge(b.dataset.editbadge); return; }
  if ((b = g('[data-delbadge]'))) { const bd = S.badgeById.get(b.dataset.delbadge); if (!bd || !await ask('Supprimer « ' + bd.name + ' » ?', 'Elle disparaît de tous les profils.', 'Supprimer', true)) return; await sb.from('badges').delete().eq('id', bd.id); toast('Distinction supprimée'); await loadCatalog(); route(); return; }
  if ((b = g('[data-givebadge]'))) { const on = b.classList.contains('on'), q = { profile_id: b.dataset.uid, badge_id: b.dataset.givebadge }; b.disabled = true; const r = on ? await sb.from('profile_badges').delete().match(q) : await sb.from('profile_badges').insert(q); b.disabled = false; if (r.error) { toast('Action impossible'); return; } b.classList.toggle('on', !on); b.setAttribute('aria-pressed', !on); toast(on ? 'Distinction retirée' : 'Distinction attribuée'); await loadCatalog(); return; }
  if ((b = g('[data-deljingle]'))) { const i = +b.dataset.deljingle, list = [...(S.radioCfg.jingles || [])], j = list.splice(i, 1)[0]; await saveSetting('radio', { ...S.radioCfg, jingles: list }); if (j && pathOf(j.url)) sb.storage.from(BUCKET).remove([pathOf(j.url)]).then(() => {}); toast('Jingle supprimé'); route(); return; }
  if ((b = g('[data-rewind]'))) { const v = { ...(S.rewindCfg || {}), year: S.rewindCfg?.year || new Date().getFullYear(), enabled: !S.rewindCfg?.enabled }; if (await saveSetting('rewind', v)) { toast(v.enabled ? 'Rewind en ligne pour tout le monde' : 'Rewind retiré'); chrome(); route(); } return; }
  if ((b = g('[data-rewindnotif]'))) { const y = S.rewindCfg.year || new Date().getFullYear(); const { error } = await sb.rpc('admin_broadcast', { t: 'Ton Spotiroh Rewind ' + y + ' est là 🎁', b: 'Découvre ce que tu as le plus écouté cette année.', l: '#/rewind' }); toast(error ? 'Envoi impossible' : 'Tout le monde est prévenu'); return; }
  if ((b = g('[data-statsdays]'))) { statsDays = Number(b.dataset.statsdays); route(); return; }
  if ((b = g('[data-sharerw]'))) { if (window.__rw) { toast('Création de la carte…'); try { return shareStory(await storyRewind(window.__rw.r, window.__rw.tops, window.__rw.yr), 'spotiroh-rewind-' + window.__rw.yr, 'Mon Spotiroh Rewind'); } catch (x) {} } const txt = 'Mon Spotiroh Rewind ' + (S.rewindCfg?.year || new Date().getFullYear()) + ' 🎁'; try { if (navigator.share) await navigator.share({ title: txt, url: location.origin + location.pathname + '#/rewind' }); else { await navigator.clipboard.writeText(location.origin + location.pathname + '#/rewind'); toast('Lien copié'); } } catch (x) {} return; }
  if ((b = g('[data-push]'))) {
    const a = b.dataset.push; b.disabled = true;
    if (a === 'on') await enablePush(); else if (a === 'off') await disablePush(); else if (a === 'install') installHelp(true);
    else if (a === 'test') { const reg = await swReady(); reg.showNotification('Spotiroh 🔔', { body: 'Les notifications marchent sur cet appareil !', icon: 'icons/icon-v2-192.png', badge: 'icons/badge-96.png', data: { url: '#/' } }); }
    else if (a === 'later') { try { localStorage.setItem('spotiroh.pushAsked', String(Date.now())); } catch (x) {} b.closest('.pushcta')?.remove(); return; }
    b.disabled = false; drawPushBox(); if (a === 'on') document.querySelector('.pushcta')?.remove(); return;
  }
  if ((b = g('[data-plinvite]'))) { invitePl(b.dataset.plinvite); return; }
  if ((b = g('[data-plleave]'))) { if (!await ask('Quitter cette playlist ?', 'Elle disparaîtra de ton espace.', 'Quitter', true)) return; await sb.from('playlist_members').delete().eq('playlist_id', b.dataset.plleave).eq('profile_id', S.user.id); S.sharedPl = S.sharedPl.filter(p => p.id !== b.dataset.plleave); toast('Tu as quitté la playlist'); chrome(); location.hash = '#/library'; return; }
  if ((b = g('[data-story]'))) { storyFor(b.dataset.story); return; }
  if ((b = g('[data-offline]'))) { downloadTracks((S.ctx.get(b.dataset.offline) || []).slice(), b.dataset.label); return; }
  if ((b = g('[data-offclear]'))) { if (!await ask('Tout supprimer du hors ligne ?', 'Les sons restent sur Spotiroh, seule la copie sur cet appareil est effacée.', 'Supprimer', true)) return; await removeOffline(offlineIds()); route(); return; }
  if ((b = g('[data-djbtn]'))) { xfMenu(b); return; }
  if ((b = g('[data-follow]'))) { toggleFollow(b.dataset.follow, b); return; }
  if ((b = g('[data-hard]'))) { hardDelete(b.dataset.hard); return; }
  if ((b = g('[data-edit]'))) { editTrack(b.dataset.edit); return; }
  if ((b = g('[data-editalbum]'))) { editAlbum(b.dataset.editalbum); return; }
  if ((b = g('[data-editmix]'))) { editMix(b.dataset.editmix); return; }
  if ((b = g('[data-delmix]'))) { const m = S.mixes.find(x => x.id === b.dataset.delmix); if (!m || !await ask('Supprimer « ' + m.title + ' » ?', 'Le mix disparaît de l\'accueil. Les sons restent sur Spotiroh.', 'Supprimer', true)) return; await sb.from('mixes').delete().eq('id', m.id); toast('Mix supprimé'); await loadCatalog(); route(); return; }
  if ((b = g('[data-mixmv]'))) { const i = S.mixes.findIndex(x => x.id === b.dataset.id), j = i + Number(b.dataset.mixmv), a = S.mixes[i], c = S.mixes[j]; if (!a || !c) return; await sb.from('mixes').update({ position: j }).eq('id', a.id); await sb.from('mixes').update({ position: i }).eq('id', c.id); await loadCatalog(); route(); return; }
  if ((b = g('[data-homesec]'))) { const k = b.dataset.homesec, secs = { ...(S.home.sections || {}) }; secs[k] = secs[k] === false; b.setAttribute('aria-checked', secs[k]); await saveHome({ sections: secs }, true); toast(secs[k] ? 'Section affichée' : 'Section masquée'); return; }
  if ((b = g('[data-spot]'))) {
    const act = b.dataset.spot; let upd, id = b.dataset.id;
    if (act === 'pin') { id = $('spT').value; if (!id) return; upd = { spotlight_until: new Date(Date.now() + Number($('spD').value) * 864e5).toISOString(), spotlight_hidden: false }; }
    else if (act === 'hide') upd = { spotlight_hidden: true, spotlight_until: null };
    else upd = { spotlight_hidden: false };
    const { error } = await sb.from('tracks').update(upd).eq('id', id);
    toast(error ? 'Action impossible' : act === 'pin' ? 'Son épinglé dans « Nouveaux sons »' : act === 'hide' ? 'Son retiré de la mise en avant' : 'Son remis'); await loadCatalog(); route(); return;
  }
  if ((b = g('[data-delalbum]'))) { const a = S.albumById.get(b.dataset.delalbum); if (!a || !await ask('Supprimer l\'album « ' + a.title + ' » ?', 'Les sons restent sur Spotiroh, seul l\'album disparaît.', 'Supprimer', true)) return; const { error } = await sb.from('albums').delete().eq('id', a.id); toast(error ? 'Suppression impossible' : 'Album supprimé'); await loadCatalog(); route(); return; }
  if ((b = g('[data-mv]'))) { const i = S.tracks.findIndex(t => t.id === b.dataset.id), j = i + Number(b.dataset.mv); const a = S.tracks[i], c = S.tracks[j]; if (!a || !c) return; const pa = a.position, pc = c.position === pa ? pa + Number(b.dataset.mv) : c.position; await sb.from('tracks').update({ position: pc }).eq('id', a.id); await sb.from('tracks').update({ position: pa }).eq('id', c.id); await loadCatalog(); route(); return; }
  if ((b = g('[data-role]'))) { const to = b.dataset.to; if (!await ask(to === 'admin' ? 'Passer admin ?' : 'Retirer les droits admin ?', to === 'admin' ? 'Cette personne pourra valider, modifier et supprimer des sons.' : 'Cette personne redevient simple utilisateur.')) return; const { error } = await sb.from('profiles').update({ role: to }).eq('id', b.dataset.role); toast(error ? 'Erreur' : 'Rôle mis à jour'); route(); return; }
});
document.addEventListener('change', async e => {
  if (e.target.matches('[data-spotdays]') && S.isAdmin) { await saveHome({ spotlightDays: Number(e.target.value) }, true); toast('Durée de mise en avant : ' + (e.target.value === '1' ? '24 h' : e.target.value + ' jours')); route(); return; }
  if (e.target.matches('[data-quickban]')) {
    const fl = e.target.files[0]; if (!fl || !S.user) return;
    const lab = e.target.closest('.banedit'); lab.classList.add('busy'); lab.querySelector('span').textContent = 'Envoi…';
    try {
      const up = await sb.storage.from(BUCKET).upload(`avatars/${S.user.id}/banner-${Date.now()}.jpg`, await shrinkWide(fl), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const old = S.profile.banner_url;
      const { data, error } = await sb.from('profiles').update({ banner_url: fileUrl(up.data.path) }).eq('id', S.user.id).select().single();
      if (error) throw error;
      S.profile = data; if (old && pathOf(old)) sb.storage.from(BUCKET).remove([pathOf(old)]).then(() => {});
      toast('Bannière mise à jour'); route();
    } catch (x) { toast('Bannière impossible : ' + (x.message || x)); lab.classList.remove('busy'); lab.querySelector('span').textContent = 'Réessayer'; }
    return;
  }
  if (e.target.matches('[data-xf]')) { setXf(Number(e.target.value)); document.querySelectorAll('[data-xfset]').forEach(c => c.classList.toggle('on', Number(c.dataset.xfset) === xfSecs())); return; }
  if (e.target.matches('[data-lufs]')) { setPref('lufs', Number(e.target.value)); toast('Niveau d\'écoute : ' + e.target.selectedOptions[0].text.toLowerCase()); return; }
  if (e.target.matches('[data-aidisc]')) { taste.prefs.disc = Number(e.target.value) / 100; saveTaste(); refreshAI(); if (S.flow) reshapeFlow(); return; }
  if (e.target.matches('[data-aienergy]')) { taste.prefs.energy = Number(e.target.value) / 100; saveTaste(); const a = e.target.closest('.aisl')?.querySelector('[data-aienergyauto]'); if (a) a.textContent = 'auto'; refreshAI(); if (S.flow) reshapeFlow(); return; }
  if (e.target.matches('[data-genre]') && S.isAdmin) { const id = e.target.dataset.genre, v = e.target.value.trim() || null; const { error } = await sb.from('tracks').update({ genre: v }).eq('id', id); if (error) toast('Genre non enregistré : ' + (missingCol(error) ? 'passe d\'abord la migration V4' : error.message)); else { const t = S.byId.get(id); if (t) t.genre = v; toast(v ? 'Genre : ' + v : 'Genre retiré'); } return; }
  if (e.target.matches('[data-toplimit]') && S.isAdmin) { const n = Number(e.target.value); await saveHome({ topLimit: n }, true); toast(n ? 'Le Top affiche maintenant le top ' + n : 'Le Top affiche tous les sons'); route(); return; }
  if (e.target.matches('[data-rewindyear]') && S.isAdmin) { await saveSetting('rewind', { ...(S.rewindCfg || {}), year: Number(e.target.value) }); toast('Année du Rewind : ' + e.target.value); chrome(); return; }
  if (e.target.matches('[data-acc-custom]')) { setPref('accent', e.target.value); route(); return; }
  if (e.target.matches('[data-cert]') && S.isAdmin) { const v = e.target.value || null; const { error } = await sb.from('profiles').update({ verified: v }).eq('id', e.target.dataset.cert); toast(error ? 'Impossible de changer la certification' : v ? CERTS[v].name + ' attribué ✓' : 'Certification retirée'); await loadCatalog(); route(); }
});
// étiquettes des curseurs en direct (sans attendre le relâchement)
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches('[data-aidisc]')) { const d = Number(el.value), l = el.closest('.aisl')?.querySelector('b'); if (l) l.textContent = d < 25 ? 'Valeurs sûres' : d < 60 ? 'Équilibré' : 'Aventure'; }
  else if (el.matches('[data-aienergy]')) { const v = Number(el.value) / 100, l = el.closest('.aisl')?.querySelector('b'); if (l) l.textContent = v < -0.3 ? 'Calme' : v > 0.3 ? 'Intense' : 'Posé'; }
  else if (el.matches('[data-xf]')) { const v = Number(el.value), l = $('xfV'); if (l) l.textContent = v ? v + ' s' : 'Coupé'; }
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'btForm') { e.preventDefault(); btAnswerTyped(e.target); return; }
  if (e.target.id !== 'profF') return;
  e.preventDefault();
  const f = e.target, go = $('pfGo'); go.disabled = true; go.innerHTML = '<span class="spin"></span>';
  const upd = { username: $('pfU').value.trim(), bio: $('pfB').value.trim() || null, fav_track: $('pfF').value || null };
  if (f.dataset.av) upd.avatar_color = f.dataset.av;
  if (f.dataset.bn) upd.banner_color = f.dataset.bn;
  if (f.dataset.th) upd.theme_color = f.dataset.th;
  if (f.dataset.sel) { const sc = JSON.parse(f.dataset.sel); upd.showcase = sc.length ? sc : ['-']; }
  if ($('pfPin')) upd.pinned_track = $('pfPin').value || null;
  try {
    const ban = $('pfBan').files[0];
    if (ban) {
      const up = await sb.storage.from(BUCKET).upload(`avatars/${S.user.id}/banner-${Date.now()}.jpg`, await shrinkWide(ban), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      upd.banner_url = fileUrl(up.data.path);
    } else if (f.dataset.brm) upd.banner_url = null;
    const oldBan = S.profile.banner_url;
    const photo = $('pfPhoto').files[0];
    if (photo) {
      const up = await sb.storage.from(BUCKET).upload(`avatars/${S.user.id}/${Date.now()}.jpg`, await shrink(photo), { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      upd.avatar_url = fileUrl(up.data.path);
    } else if (f.dataset.rm) upd.avatar_url = null;
    const old = S.profile.avatar_url;
    const { data, error } = await sb.from('profiles').update(upd).eq('id', S.user.id).select().single();
    if (error) throw error;
    if (old && old !== data.avatar_url && pathOf(old)) sb.storage.from(BUCKET).remove([pathOf(old)]).then(() => {});
    if (oldBan && oldBan !== data.banner_url && pathOf(oldBan)) sb.storage.from(BUCKET).remove([pathOf(oldBan)]).then(() => {});
    S.profile = data; chrome(); toast('Profil enregistré'); location.hash = '#/u/' + data.id;
  } catch (err) { toast(/duplicate|unique/i.test(err.message || '') ? 'Ce pseudo est déjà pris' : 'Enregistrement impossible : ' + (err.message || '')); }
  go.disabled = false; go.textContent = 'Enregistrer';
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (S.focus) toggleFocus(false); else if (!$('notifs').hidden) closeNotifs(); else if (!$('menu').hidden) closeMenu(); else if (!$('modal').hidden) closeModal(null); else if (!$('np').hidden) $('npClose').click(); else if (!$('queue').hidden) $('queue').hidden = true; return; }
  const ae = document.activeElement, tag = ae ? ae.tagName : '';
  if (/INPUT|TEXTAREA|SELECT/.test(tag) || (ae && ae.isContentEditable) || !$('modal').hidden) return;
  // Ctrl/Cmd/Alt + touche = raccourci du navigateur (avant : Ctrl+L likait le son en cours)
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (S.bt && !(e.key === 'Enter' && tag === 'BUTTON') && btKey(e)) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const seekable = !!S.curId && !S.radio && !S.bt;
  if ((e.code === 'Space' && tag !== 'BUTTON' && tag !== 'A') || k === 'k') { e.preventDefault(); if (!e.repeat) toggle(); }
  else if (k === 'ArrowRight' && e.shiftKey) { e.preventDefault(); if (!e.repeat) next(); }
  else if (k === 'ArrowLeft' && e.shiftKey) { e.preventDefault(); if (!e.repeat) prev(); }
  else if (k === 'ArrowRight' && seekable) { e.preventDefault(); const d = engine.duration; engine.seek(Math.min(d ? d - 0.25 : Infinity, engine.currentTime + 5)); hud('+5 s · ' + fmt(engine.currentTime)); }
  else if (k === 'ArrowLeft' && seekable) { e.preventDefault(); engine.seek(Math.max(0, engine.currentTime - 5)); hud('−5 s · ' + fmt(engine.currentTime)); }
  else if (k === 'ArrowUp') { e.preventDefault(); setVol(engine.vol + 0.05); hud('Volume ' + Math.round(engine.vol * 100) + ' %'); }
  else if (k === 'ArrowDown') { e.preventDefault(); setVol(engine.vol - 0.05); hud('Volume ' + Math.round(engine.vol * 100) + ' %'); }
  else if (e.repeat) return;
  else if (k === 'n') next();
  else if (k === 'p') prev();
  else if (k === 'm') { toggleMute(); }
  else if (k === 'l' && S.curId) toggleLike(S.curId);
  else if (k === 's' && !S.bt && !S.radio) setShuffle(!S.shuffle);
  else if (k === 'q' && !S.bt) openQueue();
  else if (k === 'f') toggleFocus();
  else if (k === '/') { e.preventDefault(); if (innerWidth > 860) $('tq').focus(); else location.hash = '#/search'; }
  else if (k === '?') showKeys();
});

/* ---------- installation (web app) ---------- */
let deferred = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('installBtn').hidden = false; });
addEventListener('appinstalled', () => { $('installBtn').hidden = true; toast('Spotiroh est installée'); });
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone && /iphone|ipad|ipod/i.test(navigator.userAgent)) $('installBtn').hidden = false;
$('installBtn').onclick = async () => {
  if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; $('installBtn').hidden = true; return; }
  installHelp(false);
};
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

/* ---------- démarrage ---------- */
if (sb) restoreCatalog(); // affichage immédiat avec la dernière version connue, mise à jour juste après
applyPrefs(); applyAudioPrefs(); updatePlayer(); chrome(); route();
(async () => {
  const wasCached = S.loaded;
  try { await loadCatalog(); } catch (e) {}
  if (!sb) S.likes = new Set(loadJSON('spotiroh.demoLikes', []).filter(id => S.byId.has(id)));
  restoreResume(); // le dernier son est prêt dans le lecteur, en pause, à la bonne seconde
  updatePlayer(); if (wasCached || !sb) { chrome(); route(); }
  if (sb) {
    const { data } = await sb.auth.getSession();
    await setSession(data.session);
    sb.auth.onAuthStateChange((ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') { location.hash = '#/reset'; return; }
      const uid = session?.user?.id || null;
      if ((ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') && uid !== (S.user?.id || null)) setSession(session);
    });
    // mise à jour en direct : nouveaux sons, compteurs, badge admin (sans recharger la page en cours)
    // une simple écoute ne change que le compteur : on le met à jour sur place au lieu de tout recharger
    const SAFE = ['plays', 'spotlight_until', 'spotlight_hidden'];
    const tracksLive = p => {
      if (p.eventType !== 'UPDATE' || !p.new || !p.old) return false;
      const t = S.byId.get(p.new.id); if (!t || p.new.status !== 'approved') return false;
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (typeof a === 'string' && typeof b === 'string' && /^\d{4}-\d\d-\d\dT/.test(a) && Date.parse(a) === Date.parse(b.endsWith('Z') || /[+-]\d\d:?\d\d$/.test(b) ? b : b + 'Z'));
      const changed = Object.keys(p.new).filter(k => !same(p.new[k], t[k]));
      if (changed.some(k => !SAFE.includes(k))) return false;
      if ('plays' in p.new && p.new.plays > (t.plays || 0)) S.week.set(t.id, (S.week.get(t.id) || 0) + (p.new.plays - (t.plays || 0)));
      Object.assign(t, p.new);
      return true;
    };
    const refresh = debounce(async () => { await Promise.all([loadCatalog(), loadPending()]); chrome(); markPlaying(); renderSidePanel(); if (/^#\/(radio|stats)/.test(location.hash)) route(); }, 2000);
    try { sb.channel('tracks-live').on('postgres_changes', { event: '*', schema: 'public', table: 'tracks' }, p => tracksLive(p) || refresh()).on('postgres_changes', { event: '*', schema: 'public', table: 'mixes' }, refresh).on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, refresh).on('postgres_changes', { event: '*', schema: 'public', table: 'award_tiers' }, refresh).on('postgres_changes', { event: '*', schema: 'public', table: 'badges' }, refresh).subscribe(); } catch (e) {}
    try { sb.channel('friends-live').on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, debounce(async () => { const before = S.fr.incoming.length; await loadFriends(); chrome(); if (S.fr.incoming.length > before) toast('Nouvelle demande d\'ami !'); }, 800)).subscribe(); } catch (e) {}
  }
})();
})();
