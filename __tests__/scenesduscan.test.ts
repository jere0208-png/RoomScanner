/**
 * LE BANC DU LECTEUR DE COFFRE DIT VRAI — avant qu'il y ait un lecteur.
 *
 * On éprouve les scènes (ce qui est dessiné est bien ce qui se relève) et le
 * juge (il reçoit qui sait, refuse qui se tait et qui voit des coffres partout).
 */
import {
  balayer, dispersion, hasard, juger, mediane, NUS, PIEGES, preparer, SEUILS, SIMULATION, tirer,
  type Famille, type Lecteur, type Matiere, type Point, type Scene,
} from '../tools/epreuves/scenesDuScan';
import { lireLeProfil } from '../src/geometry/coffreLidar';

const NET = { bruit: 0, trous: 0, derive: 0 };
const droite = (f: Famille, h: ReturnType<typeof hasard>): Scene => ({ ...tirer(f, h), cadre: { du: 0, dv: 0, dl: 0, angle: 0 } });
/** La face avant de ce que porte la scène, à 3 cm de ses bords (2 cm d'un store, haut de 7). */
const face = (s: Scene, points: Point[]) => {
  const b = s.boites[0] ?? s.tissus[0];
  const marge = s.famille === 'store' ? 0.02 : 0.03;
  const [v0, v1] = [Math.max(b.v[0] - s.baie.haut, -0.5) + marge, b.v[1] - s.baie.haut - marge];
  return points.filter((p) => p[0] > b.u[0] + 0.03 && p[0] < b.u[1] - 0.03 && p[1] > v0 && p[1] < v1);
};

describe('les scènes', () => {
  it.each([...PIEGES, 'coffre'] as Famille[])('%s : la profondeur et le maillage fin rendent son avancée, l’aplati la perd', (f) => {
    const h = hasard(3);
    for (let i = 0; i < 10; i++) {
      const s = droite(f, h);
      const vraie = s.boites[0]?.w[1] ?? s.tissus[0].w;
      const lue = (m: Matiere) => mediane(face(s, balayer(s, m, h, NET).points).map((p) => p[2]));
      expect(Math.abs(lue('profondeur') - vraie)).toBeLessThan(0.015);
      expect(Math.abs(lue('fin') - vraie)).toBeLessThan(0.02);
      if (vraie < 0.22) expect(Math.abs(lue('aplati'))).toBeLessThan(0.01);
    }
  });

  it('un mur sans rien est plat, et la vitre ne rend pas un point', () => {
    const h = hasard(5);
    const s = droite('murNu', h);
    s.baie.fond = null;
    const { points } = balayer(s, 'profondeur', h, NET);
    expect(points.length).toBeGreaterThan(500);
    expect(points.every((p) => Math.abs(p[2]) < 1e-6)).toBe(true);
    expect(points.some((p) => Math.abs(p[0]) < s.baie.largeur / 2 && p[1] < 0)).toBe(false);
  });

  it('le dessous d’un coffre se voit, celui d’une cantonnière est creux', () => {
    const h = hasard(9);
    const dessous = (f: Famille) => {
      let n = 0;
      for (let i = 0; i < 20; i++) {
        const s = droite(f, h);
        const bas = (s.boites[0] ?? s.tissus[0]).v[0] - s.baie.haut;
        const avance = s.boites[0]?.w[1] ?? s.tissus[0].w;
        n += balayer(s, 'profondeur', h, NET).points.filter((p) => Math.abs(p[1] - bas) < 0.004 && p[2] > 0.03 && p[2] < avance - 0.03).length;
      }
      return n;
    };
    expect(dessous('coffre')).toBeGreaterThan(20 * dessous('cantonniere2cm') + 100);
  });

  it('350 points au mètre carré au plus dans un maillage, et un cinquième du mur manque', () => {
    const h = hasard(11);
    let [vus, attendus] = [0, 0];
    for (let i = 0; i < 40; i++) {
      const s = droite('murNu', h);
      s.baie.fond = 0;
      const aire = (s.baie.largeur + 1.6) * 1.2;
      const n = balayer(s, 'fin', h, { bruit: 0, derive: 0 }).points.length;
      vus += n;
      attendus += aire * SIMULATION.densite;
      expect(n / aire).toBeLessThan(SIMULATION.densite * 1.1);
    }
    expect(vus / attendus).toBeGreaterThan(0.7);
    expect(vus / attendus).toBeLessThan(0.92);
  });

  it('la fenêtre cadrée de travers décale le relevé, pas la vérité', () => {
    const h = hasard(13);
    const s = droite('coffre', h);
    s.cadre = { du: 0.1, dv: 0.05, dl: 0, angle: 0 };
    const b = s.boites[0];
    const { points } = balayer(s, 'profondeur', h, NET);
    const devant = points.filter((p) => p[2] > b.w[1] - 0.005);
    expect(Math.min(...devant.map((p) => p[1]))).toBeCloseTo(-0.05, 1);
    expect(Math.min(...devant.map((p) => p[0]))).toBeCloseTo(b.u[0] - 0.1, 1);
  });

  it('la dispersion de la face : 13 mm pour des plis de 2 cm, 7 pour un coffre, autant pour un tissu tendu', () => {
    const h = hasard(17);
    const mm = (f: Famille) => mediane(Array.from({ length: 40 }, () => {
      const s = droite(f, h);
      return 1000 * dispersion(face(s, balayer(s, 'profondeur', h, { derive: 0 }).points), [-9, 9], [-9, 9], [0.03, 9]);
    }));
    expect(Math.abs(mm('cantonniere2cm') - 13)).toBeLessThan(2);
    expect(Math.abs(mm('coffre') - 7)).toBeLessThan(1.5);
    expect(Math.abs(mm('tissuTendu') - 6)).toBeLessThan(1.5);
  });
});

describe('le juge', () => {
  const fin = preparer('fin');
  it('tire toutes les scènes, dont un tiers de fenêtres cadrées de travers', () => {
    expect([fin.coffres.length, fin.pieges.length, fin.nus.length]).toEqual([SEUILS.coffres, SEUILS.pieges, SEUILS.nus]);
    expect(new Set([...fin.pieges, ...fin.nus].map((c) => c.scene.famille))).toEqual(new Set([...PIEGES, ...NUS]));
    expect(fin.coffres.filter((c) => c.scene.cadre.angle !== 0)).toHaveLength(13);
  });
  it('reçoit qui sait', () => {
    const verites = new Map([...fin.coffres, ...fin.pieges, ...fin.nus].map((c) => [c.releve, c.scene]));
    const v = juger((r) => {
      const s = verites.get(r)!;
      if (s.famille !== 'coffre') return {};
      const b = s.boites[0];
      const [x, y] = [s.cadre.du, s.baie.haut + s.cadre.dv];
      return { coffre: { avance: b.w[1], gauche: b.u[0] - x, droite: b.u[1] - x, bas: b.v[0] - y, haut: b.v[1] - y } };
    }, fin);
    expect(v.manques).toEqual([]);
    expect(v.place9sur10).toBeLessThan(1e-9);
  });
  it('refuse qui se tait, qui voit des coffres partout, et qui demande à chaque fenêtre', () => {
    const coffre = { avance: 0.15, gauche: -0.6, droite: 0.6, bas: 0, haut: 0.24 };
    expect(juger(() => ({}), fin).manques.join()).toMatch(/0 coffres trouvés.*avancée/);
    expect(juger(() => ({ coffre }), fin).manques.join()).toMatch(/100 inventés sur 100 pièges.*100 inventés sur 100 murs nus/);
    expect(juger(() => ({ question: true }), fin).manques.join()).toMatch(/100 questions/);
  });
});

if (process.env.MESURER) {
  it('le lecteur du 30/12/2026, à la même grille', () => {
    const lecteur: Lecteur = ({ points, largeur }) => {
      const n = 50;
      const a: number[][] = Array.from({ length: n }, () => []);
      const t: number[][] = Array.from({ length: n }, () => []);
      for (const [u, v, w] of points) {
        const k = Math.floor((v + 0.1) / 0.02);
        if (k < 0 || k >= n || Math.abs(w) > 0.6) continue;
        const x = Math.abs(u) - largeur / 2;
        if (x <= -0.1) a[k].push(w);
        else if (x >= 0.25 && x <= 0.6) t[k].push(w);
      }
      const m = (x: number[][]) => x.map((y) => (y.length ? Math.round(mediane(y) * 100) : 0));
      const c = (x: number[][]) => x.map((y) => y.length);
      const lu = lireLeProfil({ pas: 0.02, depuis: -0.1, ecarts: m(a), nombres: c(a), temoin: m(t), nombresTemoin: c(t), oriente: true }).coffre;
      return lu ? { coffre: { avance: lu.saillie, bas: lu.bas, haut: lu.bas + lu.hauteur, gauche: -largeur / 2, droite: largeur / 2 } } : {};
    };
    const h = hasard(23);
    const out = (['fin', 'profondeur', 'aplati'] as Matiere[]).map((m) => JSON.stringify(juger(lecteur, preparer(m))));
    for (const derive of [0, 0.02]) for (const m of ['fin', 'profondeur'] as Matiere[]) for (const f of ['coffre', 'cantonniere2cm', 'tissuTendu'] as Famille[]) {
      const d = Array.from({ length: 60 }, () => {
        const s = droite(f, h);
        return 1000 * dispersion(face(s, balayer(s, m, h, { derive }).points), [-9, 9], [-9, 9], [0.03, 9]);
      }).sort((x, y) => x - y);
      out.push(`dispersion ${m}, dérive ${derive * 100} cm, ${f} : ${[d[3], d[30], d[56]].map((x) => x.toFixed(1)).join(' / ')} mm`);
    }
    console.log(out.join('\n'));
  });
}
