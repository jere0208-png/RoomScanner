/**
 * UN IPHONE POUR LES AGENTS. Dans un script d'essai :
 *
 *   const { ouvrir } = require('<depot>/tools/essai-web/iphone');
 *   (async () => {
 *     const t = await ouvrir({ sortie: '/dossier/images' });   // voir README.md
 *     await t.toucher('Voir un exemple');  await t.photo('plan');
 *     console.log(await t.lire());         // tout ce qui est à l'écran : textes, boutons, places
 *     await t.fermer();                    // imprime les erreurs de console
 *   })();
 */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const os = require('os'); const { execFileSync } = require('child_process');
const { batirSiBesoin, DIST } = require('./batir'); const { cuire } = require('./jour');
async function ouvrir(o = {}) {
  await batirSiBesoin();
  const taille = o.taille || { width: 390, height: 844 };
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: taille, deviceScaleFactor: o.nettete || 1, hasTouch: true, isMobile: true, locale: 'fr-FR', timezoneId: 'Europe/Paris', colorScheme: o.theme || 'light' });
  const reseau = [], erreurs = [];
  // Un faux nom, servi du disque ; tout le reste d'internet est coupé.
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return r.continue();
    if (u.host !== 'essai.local') { reseau.push(u.origin + u.pathname); return r.abort(); }
    const f = path.join(DIST, path.basename(u.pathname) || 'index.html');
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); });
  const p = await ctx.newPage();
  /*
    UN `flex: 1` PÈSE ZÉRO, COMME SUR L'IPHONE. Dans une rangée qui épouse son contenu, Yoga compte zéro pour l'enfant en `flex: 1` ;
    un navigateur compte son texte. Le banc montrait donc une pastille parfaite là où l'iPhone n'affichait plus un mot (relevé du patron, 30/12/2026).
  */
  await p.addInitScript(() => {
    const vus = new WeakMap();
    const regler = () => { for (const e of document.querySelectorAll('#app *, body > div *')) { const cle = e.className + '|' + (e.parentElement && e.parentElement.className); if (vus.get(e) === cle) continue; vus.set(e, cle);
      if (!(e instanceof HTMLElement)) continue; const s = getComputedStyle(e); if (s.position === 'absolute' || s.position === 'fixed') continue; const rang = e.parentElement && getComputedStyle(e.parentElement);
      const nul = parseFloat(s.flexGrow) > 0 && /^0(%|px)$/.test(s.flexBasis) && rang && /flex/.test(rang.display);
      e.style.contain = nul && /^row/.test(rang.flexDirection) ? 'inline-size' : ''; e.style.flexBasis = nul ? '0px' : ''; } };
    addEventListener('DOMContentLoaded', () => new MutationObserver(regler).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }));
  });
  p.on('pageerror', (e) => erreurs.push('PANNE ' + (e.stack || e).toString().split('\n').slice(0, 5).join('\n  ')));
  p.on('console', (m) => { if (m.type() === 'error' && !/Unknown event handler property|Invalid DOM property|React does not recognize|non-boolean attribute/.test(m.text())) erreurs.push('console ' + m.text().slice(0, 300)); });
  // L'aperçu du dossier, rendu pour de vrai (sans le flou ni le filigrane de l'iPhone).
  await p.exposeFunction('__apercuPdf', (b64, largeur, max) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'apercu-'));
    try { fs.writeFileSync(path.join(d, 'a.pdf'), Buffer.from(b64, 'base64')); execFileSync('pdftoppm', ['-jpeg', '-scale-to-x', String(Math.round(largeur)), '-scale-to-y', '-1', '-l', String(max || 30), path.join(d, 'a.pdf'), path.join(d, 'p')]);
      return fs.readdirSync(d).filter((f) => f.endsWith('.jpg')).sort().map((f) => fs.readFileSync(path.join(d, f)).toString('base64')); } catch { return null; } finally { fs.rmSync(d, { recursive: true }); } });
  await p.exposeFunction('__capture', async () => { await t.photo('image-partagee'); return null; });
  // Le jour de la visite : le vrai calcul du module, fait ici (voir jour.js).
  await p.exposeFunction('__jourCuit', (scene) => { const j = cuire(scene); if (!j) return null; const b = (x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength).toString('base64');
    return { largeur: j.largeur, hauteur: j.hauteur, durees: j.durees, pixels: b(j.pixels), uvMaillage: b(j.uvMaillage), uvSols: b(j.uvSols), meubles: b(j.meubles), ambres: b(j.ambres), salles: b(j.salles), reflets: j.reflets.map((r) => ({ cadre: Array.from(r.cadre), lieux: Array.from(r.lieux), pixels: b(r.pixels) })) }; });
  await p.goto(`http://essai.local/index.html?scan=${o.scan || 't2'}&gros=${o.gros || 1}${o.lecteur ? '&lecteur=1' : ''}`);
  await p.waitForFunction(() => window.essai && window.essai.scan);
  const attendre = (ms) => p.waitForTimeout(ms);
  if (!o.vierge) {
    await p.evaluate(({ elec }) => { window.essai.usage.setState({ charge: true, choisi: true, modeElec: !!elec }); }, o);
    await attendre(900);
  }
  await attendre(900);
  const cible = async (nom) => {
    if (typeof nom !== 'string') return nom;
    for (const l of [p.getByLabel(nom, { exact: true }), p.getByText(nom, { exact: true }), p.getByLabel(nom), p.getByText(nom)])
      for (let i = (await l.count()) - 1; i >= 0; i--) if (await l.nth(i).isVisible()) return l.nth(i);
    throw new Error(`Introuvable à l'écran : « ${nom} »`);
  };
  const cdp = await ctx.newCDPSession(p);
  const doigt = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  let n = 0;
  const t = { page: p, erreurs, reseau, attendre,
    /** Touche un libellé (accessibilité d'abord, texte ensuite), comme un vrai doigt. */
    async toucher(nom, pause = 700) { const l = await cible(nom); await l.scrollIntoViewIfNeeded().catch(() => {}); const b = await l.boundingBox(); await t.taper(b.x + b.width / 2, b.y + b.height / 2, pause); },
    /** 110 ms : la durée d'un vrai appui. En dessous de 90, la version web des tracés SVG ne répond pas. */
    async taper(x, y, pause = 700) { await doigt('touchStart', [[x, y]]); await attendre(110); await doigt('touchEnd', []); await attendre(pause); },
    async appuiLong(x, y, ms = 700) { await doigt('touchStart', [[x, y]]); await attendre(ms); await doigt('touchEnd', []); await attendre(500); },
    async glisser(x1, y1, x2, y2, ms = 350) { await doigt('touchStart', [[x1, y1]]); const k = 14; for (let i = 1; i <= k; i++) { await attendre(ms / k); await doigt('touchMove', [[x1 + ((x2 - x1) * i) / k, y1 + ((y2 - y1) * i) / k]]); } await doigt('touchEnd', []); await attendre(600); },
    /** Deux doigts autour de (x, y) ; `pouceFixe` : seul l'index bouge. */
    async pincer(x, y, de, a, ms = 400, pouceFixe = false) { const f = (d) => [[x - (pouceFixe ? de : d) / 2, y], [x + d / 2, y]]; await doigt('touchStart', f(de)); for (let i = 1; i <= 14; i++) { await attendre(ms / 14); await doigt('touchMove', f(de + ((a - de) * i) / 14)); } await doigt('touchEnd', []); await attendre(600); },
    async ecrire(nom, texte) { const l = await cible(nom); await l.fill(texte); await attendre(400); },
    /** L'écran en mots : `B` = bouton, avec sa place [x,y,l,h]. */
    lire: () => p.evaluate(() => { const vus = []; const W = innerWidth, HH = innerHeight;
      const visible = (e, r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < HH && r.right > 0 && r.left < W && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[data-apple]');
      const place = (r) => `[${[r.x, r.y, r.width, r.height].map(Math.round)}]`;
      document.querySelectorAll('#app *, body > div *').forEach((e) => { const r = e.getBoundingClientRect(); if (!visible(e, r)) return;
        const role = e.getAttribute('role'), lab = e.getAttribute('aria-label'); const propre = [...e.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').trim();
        if (role === 'button' || role === 'switch' || role === 'tab' || e.tagName === 'BUTTON' || e.tagName === 'INPUT' || (lab && e.tabIndex >= 0)) vus.push(`B ${lab || e.placeholder || e.textContent.trim().slice(0, 60)}${e.getAttribute('aria-disabled') === 'true' ? ' (éteint)' : ''} ${place(r)}`);
        else if (propre) vus.push(`  ${propre.slice(0, 120)} ${place(r)}`); });
      return [...new Set(vus)].join('\n'); }),
    async photo(nom) { const d = o.sortie || path.join(DIST, 'photos'); fs.mkdirSync(d, { recursive: true }); const f = path.join(d, `${String(++n).padStart(2, '0')}-${nom}.png`); await p.screenshot({ path: f }); return f; },
    /** Un relevé simulé, du bouton au plan. */
    async scanner() { await t.toucher('Commencer le scan'); await attendre(7500); await t.toucher('Terminer'); await attendre(2500); },
    /** L'état interne : t.etat('scan', s => s.rooms.length) */
    etat: (magasin, f) => p.evaluate(([m, src]) => (0, eval)(`(${src})`)(window.essai[m].getState()), [magasin, f.toString()]),
    /** Ce que l'app a envoyé vers le partage (PDF, DXF, texte…). */
    sorties: () => p.evaluate(() => window.essai.sorties.map((s) => ({ genre: s.genre, args: s.args }))),
    /** Range sur le disque les fichiers partis au partage ; rend leurs chemins. Un PDF se regarde avec `pdftoppm -r 60 -png`. */
    async fichiers(dossier) { fs.mkdirSync(dossier, { recursive: true }); return (await t.sorties()).filter((s) => s.args.length > 1).map(({ genre, args }) => { const f = path.join(dossier, path.basename(String(args[1]))); fs.writeFileSync(f, genre === 'shareText' ? args[0] : Buffer.from(args[0], 'base64')); return f; }); },
    async fermer() { await nav.close(); const u = [...new Set(erreurs)]; if (u.length) console.log(`--- ${u.length} erreur(s) de console\n` + u.join('\n')); if (reseau.length) console.log('--- réseau coupé : ' + [...new Set(reseau)].join(', ')); },
  };
  if (!o.vierge) await t.toucher('Essayer sans compte', 1000);
  if (o.exemple) await t.toucher('Voir un exemple', 2200);
  if (o.pro) await p.evaluate(() => window.essai.compte.setState({ pro: true, proVia: 'code' }));
  return t;
}
module.exports = { ouvrir };
