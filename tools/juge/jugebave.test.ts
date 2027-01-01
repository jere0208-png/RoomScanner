/**
 * Contre-expert : QU'EST-CE QUI FAIT LIRE LE FLOU TROP NET ? Des pièces meublées, leur vrai flou, celui que
 * `premierTas` lirait. Une seule image de rayons ; les flous et les bruits s'y rejouent.
 * « mêlé » : les bords du couloir, du noir ou du brillant nets à 0,8 px, tout le reste à 2 px.
 */
import { appendFileSync } from 'fs';
import { hasard } from '../tools/epreuves/scenesDuScan';
import { bavesDe, baveDuScan, type V3 } from '../tools/epreuves/camera';
import { toucher, type Piece } from '../tools/epreuves/inventaire';
const [L, H, F] = [192, 256, 193];
type H = ReturnType<typeof hasard>;
const cx = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const no = (a: V3): V3 => { const n = Math.hypot(...a); return [a[0] / n, a[1] / n, a[2] / n]; };
function flouter(z: Float64Array, s: number) {
  const R = Math.ceil(2.5 * s), w = Array.from({ length: 2 * R + 1 }, (_, a) => Math.exp(-((a - R) ** 2) / (2 * s * s)));
  const passe = (de: Float64Array, dx: number, dy: number) => {
    const o = new Float64Array(L * H).fill(NaN);
    for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
      if (!(de[j * L + i] > 0)) continue;
      let a = 0, b = 0;
      for (let e = -R; e <= R; e++) { const x = i + e * dx, y = j + e * dy; const q = x >= 0 && y >= 0 && x < L && y < H ? de[y * L + x] : NaN; if (q > 0) { a += w[e + R] / q; b += w[e + R]; } }
      o[j * L + i] = b / a;
    }
    return o;
  };
  return passe(passe(z, 1, 0), 0, 1);
}
type Sc = (p: Piece, h: H) => void;
/** Chaque objet, seul dans la pièce. */
const SC: Record<string, Sc> = {
  vide: () => undefined,
  couloir: (p, h) => { const u = h.entre(0.4, 1); p.creux.push({ mur: 1, u: [u, u + 0.8], v: [0, 2.04], fond: h.entre(1, 2.2) }); },
  /** Une porte entrebâillée : un trait profond entre le battant et l'huisserie. */
  porteEntrouverte: (p, h) => { const u = h.entre(0.5, 1.2); p.creux.push({ mur: 1, u: [u, u + 0.8], v: [0, 2.04], fond: 1.5 }); p.pleins.push({ x: [p.L - h.entre(0.1, 0.3), p.L], y: [0, 2.04], z: [u + h.entre(0.08, 0.2), u + 0.8] }); },
  /** Deux meubles de profondeurs différentes, un jour de 4 à 15 cm entre eux. */
  ecartEntreMeubles: (p, h) => { let x = 0.3; while (x < p.L - 0.8) { const l = h.entre(0.4, 0.8); p.pleins.push({ x: [x, x + l], y: [0, h.entre(0.8, 2)], z: [p.P - h.entre(0.3, 0.7), p.P] }); x += l + h.entre(0.04, 0.15); } },
  etagereFine: (p, h) => { const [x, z] = [h.entre(0.3, 1), p.P - h.entre(0.25, 0.4)]; const l = 1.2; for (let y = 0.05; y < 2; y += 0.34) p.pleins.push({ x: [x, x + l], y: [y, y + 0.02], z: [z, p.P] }); for (const a of [x, x + l / 2, x + l]) p.pleins.push({ x: [a, a + 0.02], y: [0, 2], z: [z, p.P] }); for (let y = 0.07; y < 1.9; y += 0.34) for (let k = 0; k < 3; k++) { const a = h.entre(x, x + 1); p.pleins.push({ x: [a, a + h.entre(0.05, 0.2)], y: [y, y + h.entre(0.1, 0.28)], z: [z + h.entre(0, 0.1), p.P] }); } },
  ecranSurPied: (p, h) => { const x = h.entre(0.4, 1); p.pleins.push({ x: [x, x + 1.3], y: [0.75, 1.5], z: [0.28, 0.31] }, { x: [x - 0.1, x + 1.4], y: [0, 0.5], z: [0, 0.4] }); },
  ilot: (p, h) => { const b = h.entre(0.1, 0.2); p.pleins.push({ x: [p.L * 0.3, p.L * 0.7], y: [0, 0.92], z: [p.P * 0.35, p.P * 0.65] }, { x: [0.5, p.L - 0.5], y: [p.H - b, p.H], z: [0.5, p.P - 0.5] }); },
  tableEtChaises: (p, h) => { const [x, z] = [p.L * 0.35, p.P * 0.4]; p.pleins.push({ x: [x, x + 1.3], y: [0.72, 0.75], z: [z, z + 0.8] }); for (const a of [x, x + 1.26]) for (const b of [z, z + 0.76]) p.pleins.push({ x: [a, a + 0.04], y: [0, 0.72], z: [b, b + 0.04] }); for (let k = 0; k < 4; k++) { const [a, b] = [x + 0.2 + 0.6 * (k % 2), k < 2 ? z - 0.35 : z + 0.75]; p.pleins.push({ x: [a, a + 0.42], y: [0.43, 0.46], z: [b, b + 0.4] }, { x: [a, a + 0.42], y: [0.6, 0.9], z: [b, b + 0.02] }); } },
  /** Une penderie ouverte, des barreaux, des lames : des choses de 2 à 4 cm, tous les 8 à 14. */
  barreaux: (p, h) => { const [e, pas] = [h.entre(0.02, 0.04), h.entre(0.08, 0.14)]; for (let x = 0.3; x < p.L - 0.3; x += pas) p.pleins.push({ x: [x, x + e], y: [0.1, h.entre(1, 2)], z: [p.P - 0.35, p.P - 0.32] }); },
  /** Un petit ressaut, à peine plus que les quinze centimètres qu'il faut : le bruit le couvre. */
  petitsRessauts: (p, h) => { for (let x = 0.2; x < p.L - 0.4; x += 0.7) p.pleins.push({ x: [x, x + 0.35], y: [0, 2.2], z: [p.P - h.entre(0.15, 0.19), p.P] }); },
};
const noms = Object.keys(SC);
SC.toutEnsemble = (p, h) => { for (const k of ['couloir', 'ecartEntreMeubles', 'tableEtChaises', 'ecranSurPied']) SC[k](p, h); };
it('bave', () => {
  const N = Number(process.env.N ?? 2), G = Number(process.env.G ?? 77), I = Number(process.env.I ?? 28);
  const dire = (x: string) => (process.env.SORTIE ? appendFileSync(process.env.SORTIE, x + '\n') : process.stdout.write(x + '\n'));
  for (const nom of (process.env.CAS ?? [...noms, 'toutEnsemble'].join()).split(',')) for (let g = 0; g < N; g++) {
    const h = hasard(G * 1009 + g * 7907 + 1);
    const p: Piece = { L: h.entre(3.2, 5), P: h.entre(3, 4.2), H: h.entre(2.4, 2.7), pleins: [], tissus: [], creux: [] };
    // Le piège : une planche creuse contre le mur 0, sa fenêtre dessous.
    const [b, a] = [h.entre(0.28, 0.45), h.entre(0.18, 0.25)];
    p.creux.push({ mur: 0, u: [1, 2.2], v: [0.9, 1.95], fond: 0.06 });
    p.pleins.push({ x: [0, p.L], y: [p.H - b, p.H], z: [a - 0.018, a] });
    SC[nom](p, h);
    const reg = [[2, 0.005, 0.002], [2, 0.012, 0.004], [2, 0.026, 0.006], [1.5, 0.012, 0.004], [1.2, 0.012, 0.004]];
    const lus: number[][] = reg.map(() => []), mele: number[][] = [[], []];
    for (let k = 0; k < I; k++) {
      const cote = k % 4, t = h.nu();
      const oeil: V3 = [[p.L * (0.2 + 0.6 * t), h.entre(0.5, 1), p.L * (0.2 + 0.6 * t), p.L - h.entre(0.5, 1)][cote], h.entre(1.35, 1.6), [p.P - h.entre(0.4, 1), p.P * (0.2 + 0.6 * t), h.entre(0.4, 1), p.P * (0.2 + 0.6 * t)][cote]];
      const but: V3 = [[oeil[0], p.L, oeil[0], 0][cote] + h.entre(-0.9, 0.9), h.entre(0.4, 2.3), [0, oeil[2], p.P, oeil[2]][cote] + h.entre(-0.9, 0.9)];
      const f = no([but[0] - oeil[0], but[1] - oeil[1], but[2] - oeil[2]]), d = no([-f[2], 0, f[0]]), tt = cx(d, f);
      const vrai = new Float64Array(L * H).fill(NaN), couloir = new Uint8Array(L * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
        const [x, y] = [(i + 0.5 - L / 2) / F, -(j + 0.5 - H / 2) / F];
        const dd: V3 = [f[0] + d[0] * x + tt[0] * y, f[1] + d[1] * x + tt[1] * y, f[2] + d[2] * x + tt[2] * y];
        const q = toucher(p, oeil, dd);
        vrai[j * L + i] = q ?? NaN;
        if (q) {
          const P0: V3 = [oeil[0] + dd[0] * q, oeil[1] + dd[1] * q, oeil[2] + dd[2] * q];
          // Le couloir, et tout meuble (sombre sur un mur clair) ; jamais la planche, blanche sur blanc.
          if (P0[0] > p.L + 0.05 || p.pleins.slice(1).some((b) => [b.x, b.y, b.z].every(([m, n], e) => P0[e] > m - 0.004 && P0[e] < n + 0.004))) couloir[j * L + i] = 1;
        }
      }
      const z: Record<string, Float64Array> = {};
      for (const s of [2, 1.5, 1.2, 0.8]) z[s] = flouter(vrai, s);
      const plus = flouter(vrai, 3);
      const [A, B] = [Math.ceil(L / 9) + 2, Math.ceil(H / 9) + 2];
      const lent = Float64Array.from({ length: A * B }, () => h.bruit(1)), grain = Float64Array.from({ length: L * H }, () => h.bruit(1));
      const doux = new Float64Array(L * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) { const x = i / 9, y = j / 9, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; doux[j * L + i] = (lent[y0 * A + x0] * (1 - fx) + lent[y0 * A + x0 + 1] * fx) * (1 - fy) + (lent[(y0 + 1) * A + x0] * (1 - fx) + lent[(y0 + 1) * A + x0 + 1] * fx) * fy; }
      const [vx, vy] = [h.nu() * 40, h.nu() * 40];
      const moyen = (i: number, j: number) => 0.5 + 0.5 * Math.sin(i * 0.07 + vx) * Math.sin(j * 0.06 + vy) > 0.68;
      const pres = new Uint8Array(L * H);
      for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) if (couloir[j * L + i]) for (let e = -13; e <= 13; e++) { if (i + e >= 0 && i + e < L) pres[j * L + i + e] = 1; if (j + e >= 0 && j + e < H) pres[(j + e) * L + i] = 1; }
      const val = (zz: (m: number) => number, bl: number, gr: number) => Float64Array.from({ length: L * H }, (_, m) => (moyen(m % L, Math.floor(m / L)) ? plus[m] + 2 * bl * doux[m] + 2 * gr * grain[m] : zz(m) + bl * doux[m] + gr * grain[m]));
      reg.forEach(([s, bl, gr], r) => lus[r].push(...bavesDe(val((m) => z[s][m], bl, gr), k + 1, (i, j) => !moyen(i, j))));
      if (pres.some(Boolean)) { const v = val((m) => (pres[m] ? z[0.8][m] : z[2][m]), 0.012, 0.004); mele[0].push(...bavesDe(v, k + 1, (i, j) => !moyen(i, j))); } else mele[0].push(...bavesDe(val((m) => z[2][m], 0.012, 0.004), k + 1, (i, j) => !moyen(i, j)));
    }
    const q15 = (x: number[]) => { const s = x.filter((v) => v < 3).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * 0.15)].toFixed(2) : '-'; };
    dire([nom, g, ...reg.map(([s, bl], r) => `vrai ${s} bruit ${bl}: lu ${baveDuScan(lus[r]) ?? '?'} q15 ${q15(lus[r])} (${lus[r].filter((v) => v < 3).length}, <1,1 ${lus[r].filter((v) => v < 1.1).length})`), `mêlé: lu ${baveDuScan(mele[0]) ?? '?'} q15 ${q15(mele[0])} (${mele[0].filter((v) => v < 3).length}, <1,1 ${mele[0].filter((v) => v < 1.1).length})`].join(' | '));
  }
}, 7_200_000);
