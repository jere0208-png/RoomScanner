/**
 * LA MISE EN PAGE QUE L'IPHONE FERA. Le navigateur et l'iPhone ne rangent pas les boîtes pareil : un message du haut parfait
 * au banc n'avait plus un mot sur l'iPhone (relevé du patron, 30/12/2026). On relève donc les styles de l'écran affiché, on les
 * redonne au moteur de l'app elle-même (Yoga, les sources C++ livrées dans react-native : aucune bibliothèque de plus), et on
 * rend les textes et les boîtes qui n'y ont pas la même place.
 *
 *   const { commeIphone } = require('./comme-iphone');   await commeIphone(t.page)  →  ['écrasé sur l’iPhone | …']
 */
const fs = require('fs'); const path = require('path'); const { execFileSync, spawnSync } = require('child_process');
const DIST = path.join(__dirname, 'dist'), YOGA = path.resolve(__dirname, '../../node_modules/react-native/ReactCommon/yoga'), SOURCE = path.join(__dirname, 'yoga/mesure.cpp');
/** Une dizaine de secondes, une fois. */
function moteur() {
  const bin = path.join(DIST, 'yoga-mesure');
  if (fs.existsSync(bin) && fs.statSync(bin).mtimeMs > Math.max(fs.statSync(SOURCE).mtimeMs, fs.statSync(path.join(YOGA, 'yoga/Yoga.h')).mtimeMs)) return bin;
  fs.mkdirSync(DIST, { recursive: true });
  const cpp = fs.readdirSync(path.join(YOGA, 'yoga'), { recursive: true }).filter((f) => f.endsWith('.cpp')).map((f) => path.join(YOGA, 'yoga', f));
  const t = `${bin}.${process.pid}`; execFileSync('g++', ['-std=c++20', '-O1', '-I' + YOGA, SOURCE, ...cpp, '-o', t], { stdio: 'inherit' }); fs.renameSync(t, bin); return bin;
}
/** Tourne DANS la page : les boîtes telles que l'app les a demandées (jamais telles que le navigateur les a rangées). */
function relever() {
  const boites = [], roots = [document.getElementById('app'), ...[...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed' && e.id !== 'clavier' && !e.closest('[data-apple]'))];
  const T = ['top', 'right', 'bottom', 'left'], L = ['T', 'R', 'B', 'L'];
  const val = (m, k) => { const v = m.get(k); if (!v || v.value === undefined) return undefined; if (typeof v.value === 'string') return v.value; return v.unit === 'percent' ? v.value + '%' : String(+v.value.toFixed(3)); };
  // Le navigateur écrit « flow-start » pour « flex-start ».
  const bord = (v) => v.replace(/^(safe |first )?(flow-|self-|flex-)?(start|end)$/, 'flex-$3');
  const c2 = document.createElement('canvas').getContext('2d');
  const police = (e) => { const s = getComputedStyle(e); c2.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; c2.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing; return s.textTransform === 'uppercase' ? (x) => c2.measureText(x.toUpperCase()).width : (x) => c2.measureText(x).width; };
  /** La largeur de chaque mot, au repos : jamais celle que le navigateur lui a laissée. -1 : retour à la ligne. */
  const mots = (e) => { const out = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let colle = false;
    for (let n = w.nextNode(); n; n = w.nextNode()) { const l = police(n.parentElement); for (const [x] of n.data.matchAll(/\n|[ \t]+|[^ \t\n]+/g)) {
      if (x === '\n') { out.push(-1); colle = false; } else if (/^[ \t]/.test(x)) colle = false; else { if (colle) out[out.length - 1] += l(x); else out.push(l(x)); colle = true; } } }
    return out.map((l) => +l.toFixed(2)); };
  const poser = (e, parent, racine) => {
    if (e.tagName === 'STYLE' || e.tagName === 'SCRIPT') return;
    const s = getComputedStyle(e), m = e.computedStyleMap(), o = [], svg = e.tagName === 'svg', champ = e.tagName === 'INPUT' || e.tagName === 'TEXTAREA';
    const texte = !svg && !champ && ([...e.childNodes].some((c) => c.nodeType === 3 && c.data.trim()) || /(^| )css-text/.test(e.className));
    const dit = (k, v) => v !== undefined && v !== 'none' && v !== 'normal' && o.push(`${k}=${v}`);
    if (!racine && s.position === 'fixed') return;
    if (racine) { const r = e.getBoundingClientRect(); dit('w', r.width); dit('h', r.height); }
    else {
      dit('w', val(m, 'width')); dit('h', val(m, 'height'));
      if (svg) for (const k of ['width', 'height']) if (val(m, k) === 'auto' && e.getAttribute(k)) dit(k[0], e.getAttribute(k));
      dit('minw', val(m, 'min-width')); dit('minh', val(m, 'min-height'));
      // (« max-width: 100% » est posé par la version web sur ses textes d'une ligne ; l'iPhone n'en a pas.)
      if (!(texte && val(m, 'max-width') === '100%')) dit('maxw', val(m, 'max-width')); dit('maxh', val(m, 'max-height'));
      if (s.position === 'absolute') o.push('abs=1');
      if (s.position !== 'static') T.forEach((c, i) => dit('i' + L[i], val(m, c)));
      dit('grow', val(m, 'flex-grow'));
      /* UN TEXTE NE CÈDE RIEN SUR L'IPHONE si on ne le lui demande pas ; dans le navigateur, si. */
      dit('shrink', texte && !/r-flex(Shrink)?-/.test(e.className) && !e.style.flexShrink ? '0' : val(m, 'flex-shrink'));
      const base = val(m, 'flex-basis'); dit('base', base === '0%' ? '0' : base); dit('as', bord(s.alignSelf));
      if (/^[\d.]+( \/ [\d.]+)?$/.test(s.aspectRatio)) { const [a, b] = s.aspectRatio.split(' / ').map(Number); dit('rapport', a / (b || 1)); }
    }
    if (s.display === 'none') o.push('nul=1');
    dit('dir', s.display.includes('flex') ? s.flexDirection : 'column'); dit('wrap', s.flexWrap); dit('ai', bord(s.alignItems)); dit('ac', bord(s.alignContent)); dit('jc', bord(s.justifyContent));
    dit('gr', val(m, 'row-gap')); dit('gc', val(m, 'column-gap'));
    if (/auto|scroll/.test(s.overflowX + s.overflowY)) o.push('defile=1'); else if (s.overflowX === 'hidden') o.push('rogne=1');
    T.forEach((c, i) => { const v = val(m, 'margin-' + c); if (v === 'auto') o.push(`mauto=${[1, 2, 3, 0][i]}`); else dit('m' + L[i], v); dit('p' + L[i], val(m, 'padding-' + c)); dit('b' + L[i], parseFloat(s[`border${c[0].toUpperCase() + c.slice(1)}Width`])); });
    const r = e.getBoundingClientRect(), k = e.offsetWidth ? r.width / e.offsetWidth || 1 : 1, lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2; let lignes = 0, motLong = 0; const max = s.textWrapMode === 'nowrap' ? 1 : parseInt(s.webkitLineClamp) || 0;
    if (texte) { const w = mots(e), l = police(e); motLong = Math.max(0, ...w); lignes = Math.max(1, Math.round((e.offsetHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)) / lh));
      o.push(`mots=${w.join(',') || '0'}`, `espace=${l(' ').toFixed(2)}`, `ligne=${lh}`, `max=${max}`); }
    if (champ) o.push(`mots=${police(e)(e.value || e.placeholder || '').toFixed(1)}`, `ligne=${lh}`, 'max=1');
    const i = boites.length, qui = e.closest('[aria-label]');
    boites.push({ o: `${parent} ${o.join(' ')}`, parent, texte, bouton: e.getAttribute('role') === 'button', champ, lignes, motLong, max, corps: lh, vu: (r.width > 0 || texte) && r.bottom > 0 && r.top < innerHeight && s.visibility !== 'hidden' && s.display !== 'none',
      nom: (texte ? e.textContent : e.getAttribute('aria-label') || e.placeholder || e.getAttribute('data-testid') || (qui ? `dans « ${qui.getAttribute('aria-label')} »` : '')).trim().replace(/\s+/g, ' ').slice(0, 60),
      mots: texte ? e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) : e.textContent.trim().slice(0, 30), l: r.width / k, h: svg ? r.height : e.offsetHeight, x: r.x, y: r.y });
    if (!texte && !svg && !champ) for (const c of e.children) if (c instanceof HTMLElement || c.tagName === 'svg') poser(c, i, false);
  };
  for (const r of roots) poser(r, -1, true);
  return boites;
}
/** Chaque boîte de l'écran, au navigateur (`l`, `h`) et sur l'iPhone (`iphone`). */
async function comparer(page) {
  const boites = await page.evaluate(relever);
  const r = spawnSync(moteur(), { input: boites.map((b) => b.o).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error('Yoga : ' + (r.stderr || r.signal));
  r.stdout.trim().split('\n').forEach((l, i) => { const [x, y, w, h, n] = l.split(' ').map(Number), p = boites[boites[i].parent]; boites[i].iphone = { x: (p ? p.iphone.x : 0) + x, y: (p ? p.iphone.y : 0) + y, l: w, h, lignes: n }; });
  return boites;
}
async function commeIphone(page) {
  const f = [], n = (v) => Math.round(v), boites = await comparer(page); const { width: W } = page.viewportSize();
  for (const b of boites) { const i = b.iphone; if (!b.vu) continue;
    if (b.texte && b.nom) {
      if (i.l < b.motLong * 0.6) f.push(`écrasé sur l’iPhone | « ${b.nom} » : ${n(i.l)} pt de large pour un mot de ${n(b.motLong)}`);
      else if (i.lignes > b.lignes && b.lignes) f.push(`plus de lignes sur l’iPhone | « ${b.nom} » : ${i.lignes} lignes, ${b.lignes} au banc`);
      else if (i.h < Math.min(i.lignes, b.max || 99) * b.corps * 0.6) f.push(`écrasé en hauteur sur l’iPhone | « ${b.nom} » : ${n(i.h)} pt de haut, ${n(b.h)} au banc`);
    }
    if ((b.bouton || b.texte) && b.x >= 0 && b.x + b.l <= W + 1 && i.l > 0 && (i.l - b.l > 8 || (b.bouton && b.l - i.l > 8) || (b.bouton && Math.abs(i.h - b.h) > 8))) f.push(`autre taille sur l’iPhone | « ${b.nom || b.mots} » : ${n(i.l)} × ${n(i.h)}, ${n(b.l)} × ${n(b.h)} au banc`);
  }
  return [...new Set(f)];
}
module.exports = { comparer, commeIphone };
