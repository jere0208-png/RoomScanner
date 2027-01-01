/** Contre-expert : ce que le plan ÉCRIT d'une marche, contre la vraie, et des pièges de plus. */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { pointInPolygon } from '../src/geometry/appearance';
import { roomParts } from '../src/geometry/floorplan';
import { marchesDuPlan, niveauDuSol, solsEcrits } from '../src/geometry/marches';
import { useScanStore } from '../src/store/scanStore';
import { BRUITS_DES_SOLS, MARCHES, SANS_MARCHE, releverLesSols } from '../tools/epreuves/marches';
import { hasard } from '../tools/epreuves/scenesDuScan';
type H = ReturnType<typeof hasard>;
const st = () => useScanStore.getState();
const enf = (h: H, ps: any[]): any => ({ profond: h.entre(2.4, 4.5), mince: h.nu() > 0.5, pieces: ps.map((p) => ({ large: h.entre(2, 4.5), sol: 0, ...p })) });
Object.assign(BRUITS_DES_SOLS, {
  // Le scan ordinaire : peu de tremblement, une dérive de un à deux centimètres par pièce.
  'dérive seule': { mur: 0.006, sol: 0.006, derive: 0.03, coin: 0.02 },
  'murs seuls': { mur: 0.018, sol: 0.006, derive: 0.005, coin: 0.02 },
});
const MIENS: Record<string, (h: H) => any> = {
  // La salle de bains a son faux plafond, et le suivi a sauté de dix à seize centimètres en y entrant.
  'PIÈGE saut du suivi, plafond plus bas là-bas': (h) => { const k = h.entre(0.1, 0.16); return enf(h, [{}, { sol: 0, lu: k, murs: k, plafond: k - h.entre(0.1, 0.3) }]); },
  'PIÈGE saut du suivi au milieu, plafond plus bas': (h) => { const k = h.entre(0.1, 0.16); return enf(h, [{}, { lu: k, murs: k, plafond: k - h.entre(0.1, 0.3) }, {}]); },
  // Chaque pièce a son plafond : vieux logement, aucune marche.
  'PIÈGE plafonds de hauteurs diverses': (h) => enf(h, [{}, { plafond: -h.entre(0.1, 0.4) }, { plafond: h.entre(0.1, 0.3) }]),
  // Un receveur, une estrade lue sur plus de la moitié d'une petite pièce.
  'PIÈGE petite pièce, baignoire prise pour le sol': (h) => enf(h, [{}, { large: 1.9, lu: h.entre(0.4, 0.55) }]),
  'VRAI salle de bains surélevée, faux plafond': (h) => enf(h, [{}, { sol: h.entre(0.12, 0.2), plafond: -h.entre(0, 0.25) }]),
  'VRAI terrasse en contrebas': (h) => enf(h, [{}, {}, { sol: -h.entre(0.12, 0.2) }]),
};
it('marche', () => {
  const N = Number(process.env.N ?? 200);
  const out = ['scène | bruit | étiquettes justes à 3 cm | 3 à 6 | plus de 6 | pièce à tort « au niveau » | tues | marches dessinées | dont mauvais sens'];
  for (const [nom, f] of Object.entries({ ...MARCHES, ...SANS_MARCHE, ...MIENS })) for (const b of (process.env.BRUITS ?? 'bruit moyen,bruit fort,dérive seule,murs seuls').split(',')) {
    const t = { bon: 0, moyen: 0, loin: 0, tait: 0, tu: 0, m: 0, sens: 0 };
    const ex: string[] = [];
    for (let i = 0; i < N; i++) {
      const h = hasard(77000 + 101 * i);
      const { brut, milieux } = releverLesSols(f(h), h, b as never);
      st().reset();
      useScanStore.setState({ walls: [], openings: [], objects: [], rooms: [], fixtures: [], ceiling: [], saves: [], niveauCourant: 0 } as never);
      st().finalize(brut);
      const rooms = st().rooms;
      const parts = roomParts(st().walls, rooms) as any[];
      const mots = solsEcrits(rooms, parts as never);
      const vrai = new Map<string, number>();
      for (const m of milieux) { const p = parts.find((q) => q.surface && pointInPolygon(m, q.surface.pts)); if (p) vrai.set(p.roomId, m.sol); }
      if (mots.size === 0) { if (Math.max(...milieux.map((m) => m.sol)) - Math.min(...milieux.map((m) => m.sol)) > 0.05) t.tu++; continue; }
      // La pièce de référence : connue, et sans étiquette.
      const ref = rooms.find((r) => niveauDuSol(r) && !mots.has(r.id) && vrai.has(r.id));
      for (const r of rooms) {
        if (!vrai.has(r.id) || !ref) continue;
        const d = vrai.get(r.id)! - vrai.get(ref.id)!;
        const mot = mots.get(r.id);
        if (!mot) { if (Math.abs(d) > 0.05) t.tait++; continue; }
        const e = Math.abs(Number(mot.match(/\d+/)![0]) * (mot.includes('−') ? -1 : 1) / 100 - d);
        if (e <= 0.03) t.bon++; else if (e <= 0.06) t.moyen++; else { t.loin++; if (ex.length < 3) ex.push(`${mot} (vrai ${(d * 100).toFixed(0)})`); }
      }
      for (const m of marchesDuPlan(st().openings, rooms, parts as never)) { t.m++; if (vrai.has(m.haut) && vrai.has(m.bas) && vrai.get(m.haut)! <= vrai.get(m.bas)! + 0.05) t.sens++; }
    }
    out.push([nom, b, t.bon, t.moyen, t.loin, t.tait, t.tu, t.m, t.sens, ex.join(' ; ')].join(' | '));
  }
  process.stdout.write(out.join('\n') + '\n');
}, 3_600_000);
