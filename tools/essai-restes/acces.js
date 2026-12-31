// ESSAI SEULEMENT, jamais fusionné. Ce que VoiceOver lirait (relevé dans l'arbre de React) et le contraste vrai de chaque mot (relevé dans l'image).
/** Tourne DANS la page. */
function voix() {
  const hote = document.querySelector('#app'); const cle = Object.keys(hote).find((k) => k.startsWith('__reactContainer$')); if (!cle) return { liste: ['PAS DE RACINE'], fautes: [] };
  const racine = hote[cle].stateNode.current;
  const nom = (t) => (!t ? '' : typeof t === 'string' ? t : t.displayName || t.name || (t.render && nom(t.render)) || (t.type && nom(t.type)) || '');
  const W = innerWidth, H = innerHeight; const liste = [], fautes = [];
  const dom = (f) => { for (let p = f; p; p = p.child) { if (p.tag === 5) return p.stateNode; if (!p.child) return null; } return null; };
  const TOUCHE = /^(Pressable|TouchableOpacity|TouchableWithoutFeedback|TouchableHighlight)$/;
  const mots = (f) => { let o = []; const go = (x) => { for (let p = x; p; p = p.sibling) { const n = nom(p.type), q = p.memoizedProps || {}; if (q.accessibilityElementsHidden) continue; if (q.accessibilityLabel && p !== f && n !== 'Animated') { o.push(q.accessibilityLabel); continue; } if (/^(svg|Svg)$/.test(n)) continue; if (p.tag === 6) { o.push(p.memoizedProps); continue; } if (p.tag === 5 && typeof q.children === 'string') { o.push(q.children); continue; } if (p.tag === 5 && typeof q.children === 'number') { o.push(String(q.children)); continue; } go(p.child); } }; go(f.child); return o.join(' ').replace(/\s+/g, ' ').trim(); };
  // Ce qui est touchable à l'intérieur d'un élément déjà accessible : VoiceOver ne l'atteint pas.
  const dedans = (f) => { const o = []; const go = (x) => { for (let p = x; p; p = p.sibling) { const n = nom(p.type), q = p.memoizedProps || {}; if (q.accessibilityElementsHidden) continue; if ((TOUCHE.test(n) && q.accessible !== false) || n === 'TextInput' || n === 'Switch') { o.push(q.accessibilityLabel || mots(p) || n); continue; } go(p.child); } }; go(f.child); return o; };
  const source = (f) => { for (let p = f; p; p = p.return) { const n = nom(p.type); if (n && typeof p.type !== 'string' && !/^(Pressable|Presse|View|Text|Animated.*|Anonymous|AnimatedComponentWrapper|PressableAnime|ScrollView|TextInput|Switch|Image|Modal.*)$/.test(n)) return n; } return ''; };
  const modales = []; (function m(f) { for (let p = f; p; p = p.sibling) { if (nom(p.type) === 'Modal' && p.memoizedProps && p.memoizedProps.visible !== false && dom(p)) modales.push(p); m(p.child); } })(racine);
  const go = (x, cache) => { for (let p = x; p; p = p.sibling) {
    const n = nom(p.type), q = p.memoizedProps || {};
    if (nom(p.type) === 'Modal' && q.visible === false) continue;
    if (q.accessibilityElementsHidden || q.importantForAccessibility === 'no-hide-descendants') continue;
    if (/^(Svg|svg)$/.test(n) && !q.accessible) { go(p.child, cache); continue; }
    const touche = TOUCHE.test(n), texte = n === 'Text' && typeof p.type !== 'string', saisie = n === 'TextInput' || n === 'Switch';
    const el = touche || texte || saisie ? q.accessible !== false : q.accessible === true && typeof p.type !== 'string';
    // Sur iPhone un mot du dessin ne se lit que si on le déclare.
    if (!el || (texte && q.accessible !== true && dom(p) && dom(p).closest('svg'))) { go(p.child, cache); continue; }
    const d = dom(p), r = d && d.getBoundingClientRect(); if (!r || !r.width || !r.height) continue;
    let o = 1; for (let e = d; e; e = e.parentElement) { const s = getComputedStyle(e); o *= +s.opacity; if (s.visibility === 'hidden') o = 0; } if (o < 0.02) continue;
    const ecran = r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
    const label = (q.accessibilityLabel != null ? String(q.accessibilityLabel) : mots(p) || (saisie ? q.placeholder || '' : '')).replace(/\s+/g, ' ').trim();
    const role = q.accessibilityRole || q.role || (saisie ? n : ''); const st = q.accessibilityState ? Object.entries(q.accessibilityState).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`).join(',') : '';
    const ligne = `${role || (touche ? 'SANS RÔLE' : texte ? 'texte' : '-')} « ${label} »${q.accessibilityHint ? ` (indice : ${q.accessibilityHint})` : ''}${q.accessibilityValue ? ` =${JSON.stringify(q.accessibilityValue)}` : ''}${st ? ` {${st}}` : ''} [${[r.x, r.y, r.width, r.height].map(Math.round)}]${ecran ? '' : ' hors écran'} <${source(p)}>`;
    liste.push(ligne);
    if (!label) fautes.push(`SANS NOM | ${ligne}`); else if (!/[\p{L}\d]/u.test(label)) fautes.push(`QU’UN SIGNE | ${ligne}`);
    if (touche && !role) fautes.push(`SANS RÔLE | ${ligne}`);
    const dd = texte ? [] : dedans(p); if (dd.length) fautes.push(`HORS D’ATTEINTE dans « ${label.slice(0, 40)} » <${source(p)}> | ${dd.slice(0, 6).map((z) => String(z).slice(0, 40)).join(' ; ')}`);
  } };
  const haut = modales[modales.length - 1]; go(haut ? haut.child : racine.child);
  for (let i = 1; i < liste.length; i++) { const m = (l) => l.match(/« (.*?) »/)[1].toLowerCase(); if (m(liste[i]) && m(liste[i]) === m(liste[i - 1])) fautes.push(`LU DEUX FOIS | ${liste[i]}`); }
  return { liste, fautes };
}
/** Tourne DANS la page : reçoit l'image, rend chaque mot sous 4,5:1 sur le fond le plus fréquent derrière lui. */
async function contrastes({ b64, k }) {
  const im = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob()); const cv = new OffscreenCanvas(im.width, im.height); const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
  const W = innerWidth, H = innerHeight, fautes = [];
  const lum = (c) => { const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const lire = (s) => { const m = s && s.match(/[\d.]+/g); return m && /^rgb/.test(s) ? [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]] : null; };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  for (const e of document.querySelectorAll('#app *, body > div *')) {
    if (e.closest('[data-apple]') || e.id === 'clavier' || e.closest('#clavier')) continue;
    const svg = e.tagName === 'text' || e.tagName === 'tspan';
    const mot = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim(); if (!mot) continue; if (e.closest('svg') && !svg) continue;
    const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); if (r.width < 2 || r.left < 0 || r.top < 0 || r.right > W || r.bottom > H) continue;
    const s = getComputedStyle(e); if (s.visibility === 'hidden') continue; if (svg && s.stroke !== 'none' && s.stroke === s.fill) continue; // le liseré d'un nom
    let o = 1; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; if (o < 0.05) continue;
    // Couvert par autre chose ?
    let v = [...document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)].filter((x) => getComputedStyle(x).pointerEvents !== 'none')[0]; if (!svg && v && !v.contains(e) && !e.contains(v)) { const q = v.getBoundingClientRect(); if (q.width * q.height > r.width * r.height && !v.closest('svg')) continue; }
    const c = lire(svg ? s.fill : s.color); if (!c) continue; const a = c[3] * o * (svg ? +s.fillOpacity : 1);
    const px = cx.getImageData(Math.floor(r.x * k), Math.floor(r.y * k), Math.max(1, Math.ceil(r.width * k)), Math.max(1, Math.ceil(r.height * k))).data; const h = new Map();
    for (let i = 0; i < px.length; i += 4) { const q = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; h.set(q, (h.get(q) || 0) + 1); }
    const n = px.length / 4; const tri = [...h].sort((x, y) => y[1] - x[1]).map(([q, z]) => ({ c: [(q >> 16) & 255, (q >> 8) & 255, q & 255], part: z / n }));
    const proche = (x, y) => Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 24;
    const juger = (f) => { const enc = [0, 1, 2].map((i) => c[i] * a + f.c[i] * (1 - a)); return { enc, q: ratio(enc, f.c) }; };
    const fond = tri.find((f) => !proche(f.c, c) || f.part > 0.7) || tri[0]; const { enc, q } = juger(fond);
    const taille = parseFloat(s.fontSize) * (svg ? e.getScreenCTM().a : 1), gras = +s.fontWeight >= 700; const eteint = e.closest('[aria-disabled=true]');
    let nomC = ''; const kf = Object.keys(e).find((x) => x.startsWith('__reactFiber$')); for (let p = kf && e[kf]; p; p = p.return) { const t = p.type, m = t && typeof t !== 'string' && (t.displayName || t.name || ''); if (m && !/^(Text|View|Pressable|Presse|Animated.*|TSpan|G|Svg|SvgText|Anonymous|ScrollView|AnimatedComponentWrapper)$/.test(m)) { nomC = m; break; } }
    if (q < 4.5) fautes.push(`CONTRASTE ${q.toFixed(1)}${eteint ? ' (éteint)' : ''}${taille >= 24 || (gras && taille >= 18.6) ? ' (grand)' : ''} | « ${mot.slice(0, 40)} » ${hex(enc)} sur ${hex(fond.c)} ${taille.toFixed(1)} pt${o < 1 ? ` opacité ${o.toFixed(2)}` : ''} <${nomC}>`);
    else { const pire = tri.filter((f) => f.part > 0.18 && !proche(f.c, enc)).map((f) => ({ f, q: juger(f).q })).sort((x, y) => x.q - y.q)[0]; if (pire && pire.q < 3) fautes.push(`FOND MÊLÉ ${pire.q.toFixed(1)} | « ${mot.slice(0, 40)} » ${hex(enc)} sur ${hex(pire.f.c)} (${Math.round(pire.f.part * 100)} %) <${nomC}>`); }
  }
  return [...new Set(fautes)];
}
async function examiner(t, gros) {
  const dit = await t.page.evaluate(voix); const b64 = (await t.page.screenshot()).toString('base64'); const k = await t.page.evaluate(() => devicePixelRatio);
  return { liste: dit.liste, fautes: [...dit.fautes, ...(await t.page.evaluate(contrastes, { b64, k }))] };
}
module.exports = { examiner };
