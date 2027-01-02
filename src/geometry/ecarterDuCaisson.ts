/**
 * LA PORTE QUI RENTRE DANS LE MUR ÉCARTE CE QU'ELLE Y TROUVE — choix voté
 * (02/01/2027) : une prise restait percée là où le vantail se range.
 *
 * À la place libre la plus proche, à la même hauteur : d'abord sur son mur, puis
 * sur un autre mur de sa pièce. Plutôt là qu'au-dessus de la porte, où personne
 * n'irait la chercher. Une plaque part entière.
 */
import { FIXTURES, faceX, fromFaceX, pieceDuCote, wallFace, type Fixture } from './electrical';
import { niveauDe, segLength, wallQuadsOf, type RoomShape, type WallSeg } from './floorplan';
import { aDeuxVantaux, modeleDe } from './modelesOuvertures';
import { creuxDuMur, entames, pleinsA, type Creux } from './murPlein';
import { recouverts } from './sansSuperposer';

interface Plan {
  walls: WallSeg[];
  rooms: RoomShape[];
  openings: WallSeg[];
}

/** Ce qui fait la place qu'elle prend dans le mur. */
const empreinte = (o: WallSeg): string => [o.a.x, o.a.z, o.b.x, o.b.z, o.yCenter, o.height, o.coffre, o.pivot === 'b', aDeuxVantaux(o)].join();

/**
 * `null` : aucune porte à galandage n'a changé. `avant` : où étaient ceux que ce
 * geste a déjà écartés ; on repart toujours de là, pour qu'ils reviennent quand la
 * porte continue sa course.
 */
export function ecarterDuCaisson(plan: Plan, openings: readonly WallSeg[], fixtures: Fixture[], avant?: ReadonlyMap<string, Fixture>): { fixtures: Fixture[]; avant: Map<string, Fixture> } | null {
  if (fixtures.length === 0) return null;
  const etait = new Map(openings.map((o) => [o.id, o]));
  const galandage = (o: WallSeg) => o.type === 'door' && modeleDe(o) === 'galandage';
  const neuves = new Set(
    plan.openings
      .filter((o) => {
        const e = etait.get(o.id);
        return galandage(o) && e !== o && !(e && galandage(e) && empreinte(e) === empreinte(o));
      })
      .map((o) => o.id),
  );
  if (neuves.size === 0) return null;

  const depart = avant?.size ? fixtures.map((f) => avant.get(f.id) ?? f) : fixtures;
  const quads = wallQuadsOf(plan.walls);
  const faces = new Map<string, { face: ReturnType<typeof wallFace>; creux: Creux[] }>();
  const laFace = (w: WallSeg, side: 1 | -1) => {
    const cle = `${w.id}:${side}`;
    if (!faces.has(cle)) {
      const face = wallFace(w, quads.get(w.id), side);
      faces.set(cle, { face, creux: creuxDuMur(w, face, plan.walls, plan.openings) });
    }
    return faces.get(cle)!;
  };
  const dedans = (f: Fixture): boolean => {
    const w = plan.walls.find((x) => x.id === f.wallId);
    if (!w) return false;
    const { face, creux } = laFace(w, f.side);
    return entames(creux, faceX(face, f.along), f.height, FIXTURES[f.kind].w, FIXTURES[f.kind].h).some((c) => neuves.has(c.id));
  };

  let la = depart;
  const places = new Map<string, Fixture>();
  const blocs = new Map<string, Fixture[]>();
  for (const f of depart) {
    if (!dedans(f)) continue;
    blocs.set(f.group ?? f.id, f.group ? depart.filter((o) => o.group === f.group && o.wallId === f.wallId && o.side === f.side) : [f]);
  }
  for (const bloc of blocs.values()) {
    const mur = plan.walls.find((w) => w.id === bloc[0].wallId)!;
    const { side } = bloc[0];
    const { face } = laFace(mur, side);
    const x0 = Math.min(...bloc.map((o) => faceX(face, o.along) - FIXTURES[o.kind].w / 2));
    const x1 = Math.max(...bloc.map((o) => faceX(face, o.along) + FIXTURES[o.kind].w / 2));
    const bas = Math.min(...bloc.map((o) => o.height - FIXTURES[o.kind].h / 2));
    const haut = Math.max(...bloc.map((o) => o.height + FIXTURES[o.kind].h / 2));
    const milieu = (x0 + x1) / 2;
    const ici = { x: face.A.x + face.ux * milieu, z: face.A.z + face.uz * milieu };
    const siens = new Set(bloc.map((o) => o.id));

    /** La place libre la plus proche de `ici` sur cette face : combien il faut aller, et où. */
    const surCetteFace = (w: WallSeg, s: 1 | -1) => {
      const { face: f, creux } = laFace(w, s);
      if (haut > w.height + 1e-6) return null;
      const pleins = pleinsA(creux, f.len, bas, haut);
      const autres = la.filter((o) => o.wallId === w.id && o.side === s && !siens.has(o.id)).map((o) => ({ id: o.id, kind: o.kind, x: faceX(f, o.along), y: o.height }));
      const rel = bloc.map((o) => ({ id: o.id, kind: o.kind, x: faceX(face, o.along) - milieu, y: o.height }));
      const demi = (x1 - x0) / 2;
      const t = (ici.x - f.A.x) * f.ux + (ici.z - f.A.z) * f.uz;
      const libre = (x: number) => pleins.some((p) => x - demi >= p.x0 - 1e-6 && x + demi <= p.x1 + 1e-6) && recouverts(rel, autres, x).length === 0;
      // Au ras du vide d'abord : au centimètre, il en restait jusqu'à un entre la plaque et le caisson.
      const essais = pleins.flatMap((p) => [p.x0 + demi, p.x1 - demi]);
      for (let k = 0; k * 0.01 <= f.len; k++) essais.push(k * 0.01);
      const x = essais.filter(libre).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
      return x === undefined ? null : { w, s, f, x, loin: Math.hypot(f.A.x + f.ux * x - ici.x, f.A.z + f.uz * x - ici.z) };
    };
    const voisins = () => {
      const piece = pieceDuCote(mur, side, plan.walls, plan.rooms);
      if (!piece) return [];
      return plan.walls
        .filter((w) => w.id !== mur.id && w.type === 'wall' && w.nature !== 'gardecorps' && niveauDe(w) === niveauDe(mur) && segLength(w) > 0.1)
        .flatMap((w) => ([1, -1] as const).filter((s) => pieceDuCote(w, s, plan.walls, plan.rooms) === piece).map((s) => surCetteFace(w, s)))
        .filter((p) => p !== null)
        .sort((a, b) => a.loin - b.loin);
    };
    const place = surCetteFace(mur, side) ?? voisins()[0];
    // Nulle part dans la pièce : il reste là, le contrôle le signale.
    if (!place) continue;
    for (const o of bloc) places.set(o.id, o);
    la = la.map((o) => (siens.has(o.id) ? { ...o, wallId: place.w.id, side: place.s, along: fromFaceX(place.f, place.x + faceX(face, o.along) - milieu) } : o));
  }
  return { fixtures: la, avant: places };
}

/** Une phrase courte ; `null` quand personne n'a bougé. */
export function phraseDuCaisson(eux: readonly Pick<Fixture, 'kind'>[]): string | null {
  if (eux.length === 0) return null;
  const nom = eux.length > 1 ? `${eux.length} appareils` : eux[0].kind.startsWith('prise') ? 'Prise' : FIXTURES[eux[0].kind].label;
  const mot = eux.length > 1 ? 'décalés' : /^(Prise|Applique|Sortie|Boîte)/.test(nom) ? 'décalée' : 'décalé';
  return `${nom} ${mot}\u00a0: la porte rentre dans le mur.`;
}
