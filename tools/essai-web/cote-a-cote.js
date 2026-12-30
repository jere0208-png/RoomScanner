/**
 * LA MÊME CHOSE, L'UNE CONTRE L'AUTRE. « La visite n'est pas aussi réaliste que la 3D » (relevé du patron, 30/12/2026) : chacune
 * avait été jugée seule, et les deux images dormaient déjà dans la branche `captures`. Celle-ci fabrique les paires à ouvrir, avec
 * deux chiffres : le contraste (0 à 100) et la part d'aplats sans aucun détail. Ils ne se comparent qu'entre deux images de la même
 * vue (tournée, inclinée, couchée : une ombre qui s'éteint y fait chuter le contraste) ; pour le reste, l'œil juge.
 *
 *   git fetch origin captures && node tools/essai-web/cote-a-cote.js --sortie /dossier [--dossier captures-telechargees]
 */
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process'); const { chromium } = require('playwright');
const PAIRES = { 'maquette-et-visite': ['clair-15-vue-3d-tournee', 'clair-60-visite'], 'plan-et-maquette': ['clair-11-plan-2d', 'clair-14-vue-3d'], 'maquette-tournee-inclinee': ['clair-15-vue-3d-tournee', 'clair-15b-vue-3d-inclinee'], 'maquette-inclinee-couchee': ['clair-15b-vue-3d-inclinee', 'clair-15c-vue-3d-couchee'],
  'maquette-claire-sombre': ['clair-15-vue-3d-tournee', 'sombre-15-vue-3d-tournee'], 'visite-claire-sombre': ['clair-60-visite', 'sombre-60-visite'], 'plan-et-edition': ['clair-11-plan-2d', 'clair-12-plan-2d-edition'], 'maquette-et-decorer': ['clair-15-vue-3d-tournee', 'clair-16-decorer'] };
(async () => {
  const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((x) => x.trim().split(' '))); const sortie = path.resolve(a.sortie || 'paires'); fs.mkdirSync(sortie, { recursive: true });
  const git = (...x) => execFileSync('git', x, { cwd: __dirname, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
  const lire = (n) => { try { return a.dossier ? fs.readFileSync(path.join(a.dossier, n + '.png')) : git('show', `origin/captures:ecrans/${n}.png`); } catch { return null; } };
  if (!a.dossier) console.log('captures : ' + git('log', 'origin/captures', '-1', '--format=%s, %cd', '--date=format:%d/%m %H:%M').toString().trim() + ' ; version en cours : ' + git('log', '-1', '--format=%h, %cd', '--date=format:%d/%m %H:%M').toString().trim());
  const nav = await chromium.launch(), p = await nav.newPage(); let manques = 0;
  for (const [nom, [g, d]] of Object.entries(PAIRES)) { const im = [lire(g), lire(d)]; if (!im[0] || !im[1]) { manques++; console.log(`${nom} : MANQUE ${!im[0] ? g : d} (relancer « Captures simulateur »)`); continue; }
    const r = await p.evaluate(async (b) => { const i = await Promise.all(b.map(async (x) => { const e = new Image(); e.src = 'data:image/png;base64,' + x; await e.decode(); return e; })); const h = 1000, l = i.map((e) => Math.round((e.width * h) / e.height)); const c = document.createElement('canvas'); c.width = l[0] + l[1] + 12; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, c.width, h);
      // Sans les barres du haut et du bas : la scène seule.
      const chiffres = i.map((e, k) => { const ox = k * (l[0] + 12); x.drawImage(e, ox, 0, l[k], h); const q = x.getImageData(ox, 230, l[k], 560), v = []; for (let j = 0; j < q.data.length; j += 4) v.push(0.3 * q.data[j] + 0.59 * q.data[j + 1] + 0.11 * q.data[j + 2]); const m = v.reduce((s, y) => s + y, 0) / v.length; let plat = 0, n = 0; for (let Y = 0; Y + 8 <= 560; Y += 8) for (let X = 0; X + 8 <= l[k]; X += 8) { let lo = 255, hi = 0; for (let j = 0; j < 64; j++) { const w = v[(Y + (j >> 3)) * l[k] + X + (j & 7)]; lo = Math.min(lo, w); hi = Math.max(hi, w); } n++; if (hi - lo < 3) plat++; }
        return { contraste: Math.round((Math.sqrt(v.reduce((s, y) => s + (y - m) ** 2, 0) / v.length) / 128) * 100), aplats: Math.round((plat / n) * 100) }; }); return { d: c.toDataURL('image/png').split(',')[1], chiffres }; }, im.map((x) => x.toString('base64')));
    fs.writeFileSync(path.join(sortie, nom + '.png'), Buffer.from(r.d, 'base64')); console.log(`${nom}.png : contraste ${r.chiffres.map((c) => c.contraste).join(' / ')}, aplats ${r.chiffres.map((c) => c.aplats + ' %').join(' / ')}`); }
  await nav.close(); process.exit(manques ? 1 : 0);
})();
