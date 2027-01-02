/**
 * LE JOUR DE LA VISITE AU BANC : le fichier C du module (`RoomScanJour.m`), compilé par le compilateur de la machine et
 * nourri des tableaux de la scène. Ce que le banc montre est donc, au nombre près, ce que l'iPhone calcule.
 */
const fs = require('fs'); const os = require('os'); const path = require('path'); const { execFileSync, spawnSync } = require('child_process');
const SOURCE = path.resolve(__dirname, '../../modules/react-native-room-scan/ios/RoomScanJour.m');
let binaire = null;
/** Le programme, rebâti si le fichier a changé ; `null` sans compilateur. */
function programme() {
  if (binaire) return binaire;
  const f = path.join(os.tmpdir(), `echoplan-jour-${process.pid}-${Math.round(fs.statSync(SOURCE).mtimeMs)}`);
  for (const cc of ['cc', 'clang', 'gcc']) {
    try { execFileSync(cc, ['-x', 'c', '-O2', '-o', f, SOURCE, path.join(__dirname, 'jour-banc.c'), '-lm'], { stdio: 'pipe' }); process.on('exit', () => fs.rmSync(f, { force: true })); return (binaire = f); } catch (e) { if (e.code !== 'ENOENT') throw new Error(String(e.stderr || e)); }
  }
  return null;
}
/** { largeur, hauteur, points, pixels, uvMaillage, uvSols, meubles, ambres, durees } — ou `null` si la scène n'a pas de jour. */
function cuire({ maillage, sols, meubles = [], baies = [], foyers = [], emprises = [], soir = false }) {
  const p = programme(); if (!p) return null;
  const v = [maillage, sols, meubles, baies, foyers, emprises].map((x) => Float32Array.from(x));
  const r = spawnSync(p, soir ? ['soir'] : [], { input: Buffer.concat([Buffer.from(Int32Array.from(v.map((x) => x.length)).buffer), ...v.map((x) => Buffer.from(x.buffer))]), maxBuffer: 1 << 30 });
  if (r.status !== 0) return null;
  const b = r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length); const [largeur, hauteur, points] = new Int32Array(b, 0, 3); let o = 12;
  const pixels = new Uint8Array(b, o, largeur * hauteur * 4); o += pixels.length;
  const suite = (n) => { const x = new Float32Array(b, o, n); o += n * 4; return x; };
  const lu = { uvMaillage: suite((v[0].length / 12) * 6), uvSols: suite(v[1].length), meubles: suite(v[2].length), ambres: suite(Math.floor(v[2].length / 8)) };
  const salles = suite(new Int32Array(b, (o += 4) - 4, 1)[0] * 15);
  const cadres = suite(new Int32Array(b, (o += 4) - 4, 1)[0] * 20); const reflets = [];
  for (let k = 0; k < cadres.length; k += 20) { const cadre = cadres.slice(k, k + 20); const lieux = suite(96); const n = (cadre[18] * cadre[19] * 85) / 16; reflets.push({ cadre, lieux, pixels: new Uint8Array(b, o, n) }); o += n; }
  return { largeur, hauteur, points, pixels, ...lu, salles, reflets, durees: String(r.stderr).trim() };
}
module.exports = { cuire, programme };
