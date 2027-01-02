/**
 * LES PORTES, JUSTES DU PREMIER COUP — relevés du patron (02/01/2027) : « la
 * porte à galandage est à revoir, la porte du WC rajouté a du mal à bien se
 * placer ». Glissée de cinquante points, celle du WC sautait sur la façade du
 * Bureau : elle donnait dehors, et le WC n'avait plus de porte. Et le galandage
 * disait « il n'y en a pas » quand, de l'autre côté, il tenait.
 *
 * Chaque porte du catalogue × chaque pièce ajoutée × chaque mur de l'exemple, du
 * studio, du T2, du T3 et de plans montés au hasard (graine fixe) ; puis glissée
 * dans les deux sens, d'un centimètre à trois mètres. L'épreuve lit les pièces de
 * chaque côté elle-même, sans rien demander à l'app.
 * `TABLEAU=1` : toutes les pièces, et les nombres.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { insidePoly, niveauDe, roomParts, segLength, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { CATALOGUE } from '../src/geometry/modelesOuvertures';
import { battantsDesPortes, dansLeBattant } from '../src/geometry/passage';
import * as place from '../src/geometry/placeDesOuvertures';
import { ceQuElleA } from '../src/ui/motDeLaPiece';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';

const st = () => useScanStore.getState();
const baie = (id: string) => st().openings.find((o) => o.id === id)!;
const PORTES = CATALOGUE.filter((f) => f.famille === 'portes');
const piece = (id: string) => st().rooms.find((r) => r.id === id)!;

/** Qui est de chaque côté ; `dehors` s'il n'y a personne. */
let contours: { murs: unknown; l: { id: string; pts: Pt[] }[] } = { murs: null, l: [] };
const chez = (p: Pt): string => {
  if (contours.murs !== st().walls) {
    contours = {
      murs: st().walls,
      l: roomParts(st().walls.filter((w) => niveauDe(w) === st().niveauCourant), st().rooms.filter((r) => niveauDe(r) === st().niveauCourant)).flatMap((r) => (r.surface ? [{ id: r.roomId, pts: r.surface.pts }] : [])),
    };
  }
  return contours.l.find((c) => insidePoly(p, c.pts))?.id ?? 'dehors';
};
const cotes = (o: WallSeg): string[] => {
  const l = segLength(o);
  const n = { x: -(o.b.z - o.a.z) / l, z: (o.b.x - o.a.x) / l };
  const m = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  return [0.3, -0.3].map((k) => chez({ x: m.x + n.x * k, z: m.z + n.z * k })).sort();
};
// Une porte-fenêtre vers le balcon en est un.
const passages = () => st().openings.filter((o) => (o.type !== 'window' || o.modele === 'portefenetre') && !o.placard && !o.garage);
/** Les pièces où l'on entre depuis une autre, et le dehors s'il y a une entrée. */
const accessibles = (): Set<string> => new Set(passages().flatMap((o) => (cotes(o)[0] === cotes(o)[1] ? [] : cotes(o))));
const interieure = (o: WallSeg) => !cotes(o).includes('dehors') && cotes(o)[0] !== cotes(o)[1];

const garde = () => {
  const { walls, openings, rooms, fixtures, photos, objects } = st();
  return { walls, openings, rooms, fixtures, photos, objects };
};
/** Du hasard qui revient toujours le même. */
const graine = (n: number) => () => {
  n = (n * 1664525 + 1013904223) % 4294967296;
  return n / 4294967296;
};
const PLANS: Record<string, () => void> = {
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  T2: () => st().ouvrirLogement('t2'),
  T3: () => st().ouvrirLogement('t3'),
  ...Object.fromEntries(
    [1, 2, 3].map((g) => [
      `tuiles ${g}`,
      () => {
        const hasard = graine(g * 7919);
        st().commencerAuClavier();
        for (let k = 0; k < 6; k++) {
          const m = MODELES_DE_PIECE[Math.floor(hasard() * MODELES_DE_PIECE.length)];
          const xs = st().walls.flatMap((w) => [w.a.x, w.b.x]);
          const zs = st().walls.flatMap((w) => [w.a.z, w.b.z]);
          const ou = xs.length === 0 ? undefined : { doigt: { x: Math.min(...xs) + hasard() * (Math.max(...xs) - Math.min(...xs) + 2) - 1, z: Math.min(...zs) + hasard() * (Math.max(...zs) - Math.min(...zs) + 2) - 1 } };
          st().poserUnePiece(m.largeur, m.profondeur, m.nom, ou);
        }
      },
    ]),
  ),
};
const PIECES = MODELES_DE_PIECE.filter((m) => !/balcon|terrasse|placard|dressing|garage/i.test(m.nom) && (process.env.TABLEAU || /^(WC|Salle de bains|Chambre|Couloir)$/.test(m.nom)));
const PAS = [0.01, 0.05, 0.12, 0.3, 0.6, 1, 1.8, 3];

describe.each(Object.keys(PLANS))('%s', (plan) => {
  it('chaque porte, sur chaque pièce ajoutée à chaque mur : elle se range, se glisse, et l’on entre toujours partout', () => {
    PLANS[plan]();
    const depart = garde();
    const murs = st().walls.filter((w) => w.type === 'wall' && niveauDe(w) === st().niveauCourant);
    const mal: string[] = [];
    const vu = { poses: 0, portes: 0, glisses: 0, adaptees: 0, sansPlace: 0, arrets: 0 };
    let tour = 0;
    for (const m of PIECES)
      for (const mur of murs) {
        useScanStore.setState(depart);
        const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom, { mur: mur.id });
        if (!id) continue;
        vu.poses++;
        const { porte, entree } = ceQuElleA(st(), id);
        const o0 = porte && entree ? baie(entree) : null;
        if (!o0 || !interieure(o0)) continue;
        const cas = `${m.nom} au mur ${mur.id}`;
        const acces = accessibles();
        if (!acces.has(id)) mal.push(`${cas} : sans accès`);
        const pose = garde();
        for (const f of PORTES) {
          useScanStore.setState(pose);
          st().choisirLaPorte(o0.id, f.cle);
          vu.portes++;
          const o = baie(o0.id);
          const quoi = `${cas}, ${f.cle}`;
          if (!interieure(o) || cotes(o).join() !== cotes(o0).join()) mal.push(`${quoi} : changée, elle relie ${cotes(o)}`);
          const sienne = f.cle === 'galandage' || f.cle === 'coulissante';
          if (sienne) {
            const c = (place as { conseilDeLaPorte?: typeof place.conseilDeLaPorte }).conseilDeLaPorte?.(o, st().walls, st().openings, st().rooms);
            if (c?.manque) {
              vu.sansPlace++;
              // Refusée à tort ? Aucun côté, aucune place, aucune largeur du commerce ne l'aurait prise.
              if (place.rangerLaPorte({ ...o, regles: undefined }, st().walls, st().openings, st().rooms)) mal.push(`${quoi} : « ${c.mot} », et elle se rangeait`);
            } else if (st().adaptee) vu.adaptees++;
          }
          // Glissée : trois portes du catalogue par pièce, tour à tour ; toutes y passent.
          if (!process.env.TABLEAU && PORTES.indexOf(f) % 3 !== tour % 3) continue;
          const plein = garde();
          const c = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
          const l = segLength(o);
          const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
          for (const d of PAS)
            for (const sens of [1, -1]) {
              useScanStore.setState(plein);
              vu.glisses++;
              const mot = st().deplacerOuverture(o.id, { x: c.x + u.x * d * sens, z: c.z + u.z * d * sens });
              const la = baie(o.id);
              const ici = `${quoi}, glissée de ${d * sens} m`;
              if (!interieure(la)) mal.push(`${ici} : elle donne dehors (${cotes(la).map((x) => piece(x)?.name ?? x)})`);
              const reste = accessibles();
              for (const x of acces) if (!reste.has(x)) mal.push(`${ici} : ${piece(x)?.name ?? x} n’a plus d’accès`);
              if (mot) vu.arrets++;
              if (mal.length > 60) break;
            }
        }
        tour++;
      }
    if (process.env.TABLEAU) console.warn(plan, JSON.stringify(vu));
    expect(mal.slice(0, 25)).toEqual([]);
    expect(vu.portes).toBeGreaterThan(0);
  });

  it('la porte d’une pièce ajoutée est bien placée, et le reste quand la pièce change', () => {
    PLANS[plan]();
    const depart = garde();
    const mal: string[] = [];
    const juger = (id: string, cas: string) => {
      const r = piece(id);
      const o = st().openings.find((x) => x.type === 'door' && r.baiesPosees?.some((b) => b.id === x.id) && interieure(x));
      if (!o) return;
      const l = segLength(o);
      const u = { x: (o.b.x - o.a.x) / l, z: (o.b.z - o.a.z) / l };
      const murs = st().walls.filter((w) => niveauDe(w) === niveauDe(o));
      const battants = battantsDesPortes(st().openings, murs, st().rooms);
      const sien = battants.find((b) => b.id === o.id)!;
      // Le vantail ouvert ne traverse pas une cloison, ne couvre pas une autre porte.
      const bout = { x: sien.ouvert.x, z: sien.ouvert.z };
      for (const v of passages()) {
        if (v.id === o.id) continue;
        const lv = segLength(v);
        const t = (bout.x - v.a.x) * ((v.b.x - v.a.x) / lv) + (bout.z - v.a.z) * ((v.b.z - v.a.z) / lv);
        const d = Math.abs((bout.x - v.a.x) * ((v.b.z - v.a.z) / lv) - (bout.z - v.a.z) * ((v.b.x - v.a.x) / lv));
        if (d < 0.05 && t > 0.05 && t < lv - 0.05) mal.push(`${cas} : elle bat dans une autre porte`);
      }
      // À dix centimètres d'un angle au moins, et jamais à cheval — sauf s'il ne reste nulle part la place d'une porte vers le logement.
      const communs = murs.filter((w) => w.type === 'wall' && r.wallIds?.includes(w.id) && st().rooms.some((x) => x.id !== id && x.wallIds?.includes(w.id)));
      for (const w of communs.some((c) => segLength(c) > 1.05) ? murs : [])
        for (const p of [w.a, w.b]) {
          const t = (p.x - o.a.x) * u.x + (p.z - o.a.z) * u.z;
          const d = Math.abs((p.x - o.a.x) * u.z - (p.z - o.a.z) * u.x);
          const travers = Math.abs((w.b.x - w.a.x) * u.z - (w.b.z - w.a.z) * u.x) > 0.3;
          if (d < 0.1 && travers && t > -0.07 && t < l + 0.07) mal.push(`${cas} : à ${(Math.min(Math.abs(t), Math.abs(t - l)) * 100).toFixed(0)} cm de l’axe d’un angle`);
        }
      const heurte = st().objects.filter((x) => dansLeBattant(battants, o.id, x)).length;
      if (heurte) vu.meubles++;
      vu.posees++;
      if (/^(WC|Salle de bains)/.test(r.name)) {
        vu.eau++;
        if (chez({ x: (sien.ouvert.x + sien.ferme.x) / 2, z: (sien.ouvert.z + sien.ferme.z) / 2 }) !== id) vu.dehors++;
      }
    };
    const vu = { posees: 0, meubles: 0, eau: 0, dehors: 0 };
    for (const m of PIECES)
      for (const mur of depart.walls.filter((w) => w.type === 'wall').slice(0, 14)) {
        useScanStore.setState(depart);
        const id = st().poserUnePiece(m.largeur, m.profondeur, m.nom, { mur: mur.id });
        if (!id) continue;
        const cas = `${m.nom} au mur ${mur.id}`;
        const relie = accessibles().has(id);
        juger(id, cas);
        for (const cote of ['largeur+', 'largeur-', 'profondeur+', 'profondeur-'] as const)
          for (const de of [0.5, -0.4]) {
            st().resizeRoomSide(id, cote, de);
            juger(id, `${cas}, ${cote} de ${de}`);
            if (relie && !accessibles().has(id)) mal.push(`${cas}, ${cote} de ${de} : plus d’accès`);
          }
      }
    if (process.env.TABLEAU) console.warn(plan, JSON.stringify(vu));
    expect(mal.slice(0, 25)).toEqual([]);
    expect(vu.posees).toBeGreaterThan(0);
    // Une pièce d'eau s'ouvre vers le logement, sauf gêne : le studio a des meubles devant presque tous ses murs.
    if (vu.eau > 6) expect(vu.dehors / vu.eau).toBeGreaterThan(plan === 'studio' ? 0.3 : 0.45);
    expect(vu.meubles / vu.posees).toBeLessThan(0.1);
  });
});
