/**
 * UN MUR VA D'UN ANGLE DE LA PIÈCE À L'AUTRE — demande du patron (02/01/2027) :
 * « il y a plusieurs portions de murs au lieu d'avoir un seul mur, sur la partie
 * liée à la pièce jointe ». Un WC collé sous le bureau coupait sa façade en deux.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { buildScanPdf } from '../src/export/pdf';
import { combienDeMurs, murEntier, longueurDuMur, pansDuMur, pieceTouchee, memeMur } from '../src/geometry/murEntier';
import { niveauDe, pointOnSeg, roomParts, segLength, type Pt } from '../src/geometry/floorplan';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { PRETS, RELEVES, hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const parts = () => roomParts(st().walls, st().rooms);
const piece = (nom: string) => st().rooms.find((r) => r.name === nom)!.id;

/** Le plan du patron : l'exemple, et un WC collé sous le bureau. */
const wcSousLeBureau = () => {
  st().ouvrirExemple();
  // Sans le mobilier : devant le bureau, la porte du WC se chercherait une autre place le long de la façade.
  const { objects } = st();
  useScanStore.setState({ objects: [] });
  const wc = st().poserUnePiece(1.4, 1, 'WC', { doigt: { x: 0.8, z: 6.6 } })!;
  useScanStore.setState({ objects });
  st().arreterPiece(wc);
  return wc;
};

/** Sous ce point, côté pièce `vuDe`, quel mur ? */
const sousLePoint = (p: Pt) => {
  const w = st().walls.filter((x) => x.type === 'wall').map((x) => {
    const L = segLength(x);
    const u = { x: (x.b.x - x.a.x) / L, z: (x.b.z - x.a.z) / L };
    const t = (p.x - x.a.x) * u.x + (p.z - x.a.z) * u.z;
    return { x, d: Math.hypot(p.x - (x.a.x + u.x * Math.min(L, Math.max(0, t))), p.z - (x.a.z + u.z * Math.min(L, Math.max(0, t)))) };
  }).sort((a, b) => a.d - b.d)[0].x;
  return murEntier(st().walls, parts(), w.id, pieceTouchee(w, p, parts()))!;
};

describe('le WC accolé au bureau', () => {
  it('ne coupe pas la façade du bureau : un seul mur, d’angle à angle, où qu’on le touche', () => {
    const wc = wcSousLeBureau();
    const bureau = piece('Bureau');
    const sud = [0.2, 0.7, 1.3, 1.9, 2.4].map((x) => sousLePoint({ x, z: 5.95 }));
    for (const e of sud) {
      expect([e.piece, e.ids.length]).toEqual([bureau, 2]);
      expect(memeMur(e, sud[0])).toBe(true);
      expect(longueurDuMur(st().walls, e, parts())).toBeCloseTo(longueurDuMur(st().walls, sud[0], parts()), 6);
      expect(pansDuMur(st().walls, e, st().openings, parts()).filter((r) => r.kind === 'mur').length).toBeLessThanOrEqual(3);
    }
    // Du côté du WC, c'est le mur du WC ; au cœur du mur, le plus long des deux.
    const partage = st().walls.find((w) => st().rooms.filter((r) => r.wallIds?.includes(w.id)).some((r) => r.id === wc) && sud[0].ids.includes(w.id))!;
    const duWc = murEntier(st().walls, parts(), partage.id, wc)!;
    expect([duWc.piece, duWc.ids]).toEqual([wc, [partage.id]]);
    expect(longueurDuMur(st().walls, duWc, parts())).toBeCloseTo(1.4, 2);
    const m = { x: (partage.a.x + partage.b.x) / 2, z: partage.a.z };
    expect(sousLePoint(m).piece).toBe(bureau);
  });
});

describe('au hasard, des pièces accolées partout', () => {
  const plans = { ...PRETS, ...Object.fromEntries(Object.entries(RELEVES).map(([n, f]) => [n, () => f(3, 7)])) };
  it.each(Object.keys(plans))('%s : d’un angle à l’autre, chaque mur est le même en tous ses points', (nom) => {
    const h = hasard(nom.length + 11);
    plans[nom]();
    for (let i = 0; i < 4; i++) {
      const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant);
      const id = st().poserUnePiece(1 + h() * 2, 1 + h() * 1.5, ['WC', 'Dressing', 'Cellier', 'Bureau'][i], { mur: murs[Math.floor(h() * murs.length)].id });
      if (id) st().arreterPiece(id);
    }
    const ps = parts();
    let vus = 0;
    for (const p of ps) {
      const c = p.surface?.pts;
      if (!c || c.length < 3) continue;
      for (const w of p.walls) {
        const e = murEntier(st().walls, ps, w.id, p.roomId)!;
        if (e.piece !== p.roomId) continue; // Un pan dont la pièce n'est pas devant : dehors, ou un moignon.
        vus++;
        // Chaque morceau rend le même mur.
        for (const autre of e.ids) expect([nom, w.id, autre, memeMur(murEntier(st().walls, ps, autre, p.roomId), e)]).toEqual([nom, w.id, autre, true]);
        // Ses pleins et ses baies font sa longueur : au-delà d'une cloison arrivée derrière, ils se lisaient 0,00.
        const pans = pansDuMur(st().walls, e, st().openings, ps);
        if (e.ids.length > 1 && pans.length > 0) expect([nom, w.id, Math.abs(pans.reduce((t, r) => t + r.length, 0) - longueurDuMur(st().walls, e, ps)).toFixed(2)]).toEqual([nom, w.id, '0.00']);
        // Il s'arrête à un angle : ce qui touche son bout, de ce côté-ci, n'est pas dans son axe.
        for (const bout of [e.mur.a, e.mur.b]) {
          const suite = p.walls.filter((x) => !e.ids.includes(x.id) && [x.a, x.b].some((q) => Math.hypot(q.x - bout.x, q.z - bout.z) < 0.01));
          const L = segLength(e.mur);
          const droit = suite.filter((x) => Math.abs((x.b.x - x.a.x) * (e.mur.b.z - e.mur.a.z) - (x.b.z - x.a.z) * (e.mur.b.x - e.mur.a.x)) / (L * segLength(x)) < 0.005);
          if (droit.length > 0) expect([nom, w.id, droit.map((x) => x.id), suite.length > droit.length]).toEqual([nom, w.id, droit.map((x) => x.id), true]);
        }
      }
    }
    expect(vus).toBeGreaterThan(5);
  });
});

/** Ce qu'une pièce a dedans : sa surface, et où sont ses choses dans son coin à elle. */
const dedans = (id: string) => {
  const s = parts().find((p) => p.roomId === id)!.surface!;
  const coin = { x: Math.min(...s.pts.map((p) => p.x)), z: Math.min(...s.pts.map((p) => p.z)) };
  const de = (x: number, z: number) => [Math.round((x - coin.x) * 1000) / 1000, Math.round((z - coin.z) * 1000) / 1000];
  return {
    aire: Math.round(s.area * 1000) / 1000,
    meubles: st().objects.filter((o) => o.roomId === id).map((o) => de(o.transform[12], o.transform[14])),
  };
};
const geometrie = () => JSON.stringify([st().walls, st().openings, st().objects, st().rooms, st().fixtures, st().photos]);
const mursDe = (nom: string) => parts().find((p) => p.roomId === piece(nom))!.walls;
/** Tous les murs d'une pièce, d'un angle à l'autre, avec le nombre de boutons qu'ils auraient. */
const combien = (id: string) => new Set(parts().find((p) => p.roomId === id)!.walls.map((w) => murEntier(st().walls, parts(), w.id, id)!.ids.slice().sort().join('|'))).size;

describe('bouger le mur entier', () => {
  it('le sud du bureau avance : le WC part avec, à sa taille ; un seul « Annuler »', () => {
    const wc = wcSousLeBureau();
    const bureau = piece('Bureau');
    st().addFixture('prise', mursDe('WC').find((w) => w.id.startsWith('mur-'))!.id);
    const avant = { tout: geometrie(), wc: dedans(wc), bureau: dedans(bureau) };
    const morceau = mursDe('WC').find((w) => mursDe('Bureau').includes(w))!;
    const along = st().fixtures[st().fixtures.length - 1].along;
    for (const d of [0.3, -0.25]) {
      st().bougerLeMur(morceau.id, 0, d, bureau);
      expect(dedans(wc)).toEqual(avant.wc);
      expect(dedans(bureau).aire - avant.bureau.aire).toBeCloseTo(d * 2.47, 1);
      expect(parts().every((p) => p.surface?.exact)).toBe(true);
      expect([combien(bureau), combien(wc)]).toEqual([4, 4]);
      expect(st().fixtures[st().fixtures.length - 1].along).toBeCloseTo(along, 6);
      for (const o of st().openings) expect(Math.min(...st().walls.map((w) => pointOnSeg({ x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 }, w.a, w.b).dist))).toBeLessThan(0.02);
      st().undo();
      expect(geometrie()).toBe(avant.tout);
    }
  });

  it('touché du côté du WC, c’est le WC qui change de taille, et la façade du bureau reste d’un seul tenant', () => {
    const wc = wcSousLeBureau();
    const avant = dedans(wc);
    const morceau = mursDe('WC').find((w) => mursDe('Bureau').includes(w))!;
    st().bougerLeMur(morceau.id, 0, -0.2, wc);
    expect(dedans(wc).aire - avant.aire).toBeCloseTo(0.28, 2);
    expect(combien(piece('Bureau'))).toBe(4);
    expect(parts().every((p) => p.surface?.exact)).toBe(true);
  });
});

describe('épaisseur, type, hauteur, peinture : tout le mur', () => {
  it('l’épaisseur va d’un angle à l’autre, et la face du bureau ne bouge pas', () => {
    wcSousLeBureau();
    const bureau = piece('Bureau');
    const e = murEntier(st().walls, parts(), mursDe('WC').find((w) => mursDe('Bureau').includes(w))!.id, bureau)!;
    const avant = geometrie();
    st().setEpaisseurDuMur(e.mur.id, 0.2, bureau);
    expect(st().walls.filter((w) => e.ids.includes(w.id)).map((w) => w.epaisseur)).toEqual([0.2, 0.2]);
    expect([combien(bureau), parts().every((p) => p.surface?.exact)]).toEqual([4, true]);
    st().undo();
    expect(geometrie()).toBe(avant);
    st().surChaqueMorceau(e.ids, 'natureMur', (la, id) => la.setNatureMur(id, 'cloison'));
    expect(st().walls.filter((w) => e.ids.includes(w.id)).map((w) => w.nature)).toEqual(['cloison', 'cloison']);
    st().undo();
    expect(geometrie()).toBe(avant);
    st().surChaqueMorceau(e.ids, 'wallHeight:x', (la, id) => la.setWallHeight(id, 2.1));
    expect(st().walls.filter((w) => e.ids.includes(w.id)).map((w) => w.height)).toEqual([2.1, 2.1]);
    st().undo();
    expect(geometrie()).toBe(avant);
  });
});

describe('ce qu’on pose sur le mur entier', () => {
  it('une prise va d’un bout à l’autre, un caisson fait toute la longueur, une porte trouve sa place ; un « Annuler » chacun', () => {
    wcSousLeBureau();
    const bureau = piece('Bureau');
    const e = murEntier(st().walls, parts(), mursDe('WC').find((w) => mursDe('Bureau').includes(w))!.id, bureau)!;
    const L = segLength(e.mur);
    const avant = geometrie();
    const id = st().surLeMur(e.mur.id, bureau, (la) => la.addFixture('prise', e.mur.id, 0.3, e.cote))!;
    const ou = () => {
      const f = st().fixtures.find((x) => x.id === id)!;
      const w = st().walls.find((x) => x.id === f.wallId)!;
      const k = f.along / segLength(w);
      return { mur: w.id, x: w.a.x + (w.b.x - w.a.x) * k, side: f.side };
    };
    const xs: number[] = [];
    for (const along of [0.2, L - 0.2]) {
      st().surLeMur(e.mur.id, bureau, (la) => la.moveFixture(id, along, 0.3));
      xs.push(ou().x);
      expect(e.ids).toContain(ou().mur);
    }
    expect(Math.abs(xs[1] - xs[0])).toBeGreaterThan(L - 0.6);
    while (st().canUndo && geometrie() !== avant) st().undo();
    expect(geometrie()).toBe(avant);
    // La porte trouve la place libre de la façade, à côté de celle du WC.
    const p = st().surLeMur(e.mur.id, bureau, (la) => la.addOpening(e.mur.id, 'door'))!;
    const o = st().openings.find((x) => x.id === p)!;
    const bords = (x: { a: Pt; b: Pt }) => [Math.min(x.a.x, x.b.x), Math.max(x.a.x, x.b.x)];
    const autres = st().openings.filter((x) => x.id !== p && Math.abs(x.a.z - o.a.z) < 0.01 && Math.abs(x.b.z - o.b.z) < 0.01);
    expect(autres.length).toBeGreaterThan(0);
    for (const x of autres) expect(bords(x)[0] >= bords(o)[1] || bords(x)[1] <= bords(o)[0]).toBe(true);
    expect(e.ids.some((id) => st().walls.some((w) => w.id === id && bords(o)[0] >= bords(w)[0] && bords(o)[1] <= bords(w)[1]))).toBe(true);
    st().undo();
    expect(geometrie()).toBe(avant);
    const c = st().surLeMur(e.mur.id, bureau, (la) => la.ajouterCaisson(e.mur.id, bureau))!;
    expect(st().objects.find((o) => o.id === c)!.width).toBeCloseTo(longueurDuMur(st().walls, e, parts()), 2);
    st().undo();
    expect(geometrie()).toBe(avant);
  });
});

describe('la longueur, le dossier, le tableur', () => {
  it('3,00 m tapé : le mur entier les fait, son bout de gauche et le reste du logement ne bougent pas ; un « Annuler »', () => {
    const wc = wcSousLeBureau();
    const bureau = piece('Bureau');
    const avant = geometrie();
    const sdb = dedans(piece('Salle d’eau'));
    const duMur = mursDe('Bureau').filter((w) => Math.abs(w.a.z - 6) < 1e-6 && Math.abs(w.b.z - 6) < 1e-6);
    /** Où sont ses prises, dans le logement. */
    const prises = () => st().fixtures.filter((f) => duMur.some((w) => w.id === f.wallId)).map((f) => {
      const w = st().walls.find((x) => x.id === f.wallId)!;
      return Math.round((w.a.x + ((w.b.x - w.a.x) * f.along) / segLength(w)) * 1000) / 1000;
    });
    const la = prises();
    expect(la.length).toBeGreaterThan(1);
    const [{ id }, { id: autre }] = duMur;
    for (const touche of [id, autre]) {
      st().coterLeMurEntier(touche, 3, bureau);
      expect(prises()).toEqual(la);
      st().undo();
      expect(geometrie()).toBe(avant);
    }
    st().coterLeMurEntier(id, 3, bureau);
    expect(JSON.stringify(useAstuce.getState())).toContain('Entrée change aussi de taille.');
    expect(longueurDuMur(st().walls, murEntier(st().walls, parts(), id, bureau)!, parts())).toBeCloseTo(3, 2);
    expect([combien(bureau), combien(wc), parts().every((p) => p.surface?.exact)]).toEqual([4, 4, true]);
    expect(Math.min(...mursDe('Bureau').flatMap((w) => [w.a.x, w.b.x]))).toBeCloseTo(0, 3);
    expect(dedans(piece('Salle d’eau'))).toEqual(sdb);
    st().undo();
    expect(geometrie()).toBe(avant);
  });

  it('l’entrée cède et le WC du coin s’élargit : dit, pas seulement fait', () => {
    st().ouvrirExemple();
    const wc = st().poserUnePiece(1.4, 1, 'WC', { mur: 'sud#2' })!;
    st().arreterPiece(wc);
    const avant = dedans(wc).aire;
    st().coterLeMurEntier('sud#2', 3, piece('Bureau'));
    expect(dedans(wc).aire).toBeGreaterThan(avant + 0.1);
    expect(JSON.stringify(useAstuce.getState())).toContain('Entrée et WC changent aussi de taille.');
  });

  it('au dossier, la façade du bureau a une seule feuille, à sa longueur ; au tableur, quatre murs', () => {
    wcSousLeBureau();
    const ps = parts();
    expect(ps.map((p) => combienDeMurs(st().walls, ps, p))[ps.findIndex((p) => p.roomId === piece('Bureau'))]).toBe(4);
    const e = murEntier(st().walls, ps, mursDe('WC').find((w) => mursDe('Bureau').includes(w))!.id, piece('Bureau'))!;
    // Un appareil sur chaque morceau : deux feuilles avant, une maintenant.
    const fixtures = e.ids.map((wallId, i) => ({ id: `p${i}`, kind: 'prise', wallId, along: 0.3, height: 0.25, side: e.cote }));
    const octets = buildScanPdf(
      { name: 'Exemple', walls: st().walls, openings: st().openings, objects: [], rooms: st().rooms, fixtures, roomNames: Object.fromEntries(st().rooms.map((r) => [r.id, r.name])), north: 0 } as never,
      false,
      { metre: false, elevations: true } as never,
    );
    const src = Array.from(octets, (o) => String.fromCharCode(o)).join('');
    const titres = (src.match(/\(((?:[^()\\]|\\.)*)\) Tj/g) ?? []).filter((m) => /l.vation .*Bureau/.test(m));
    expect(titres).toHaveLength(1);
    expect(src).toContain('(2,53 m) Tj');
  });
});
