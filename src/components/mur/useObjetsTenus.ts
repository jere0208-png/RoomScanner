/**
 * LES OBJETS TENUS À PART (voir `tenirUnObjet`) — pendant qu'on pose au mur, chacun a
 * son nœud sur la carte graphique : le doigt en déplace un pour trois nombres, et
 * le lot fondu de la pièce ne se refait jamais.
 *
 * Le plan reste la vérité : ce qui change dans le magasin (une pose, une teinte, un
 * « Annuler ») se retrouve ici, et seul ce qui a changé repart.
 */
import { useCallback, useLayoutEffect, useRef } from 'react';
import {
  bougerUnObjet,
  estomperDesObjets,
  lacherUnObjet,
  tenirUnObjet,
  type ObjectData,
} from 'react-native-room-scan';
import { groupesDesAppareils } from '../../geometry/appareils3d';
import { teinteDAppareil } from '../../geometry/appearance';
import { maillageDesMeubles, type PoseDeMeuble } from '../../geometry/modeles3d';
import type { FaceDePose } from '../../geometry/poserAuMur';
import type { Scene } from '../../geometry/scene3d';
import { adosse, cacheLeMur, type Boite } from '../../geometry/vueDuMur';
import { useScanStore } from '../../store/scanStore';

interface Tenu {
  /** Ce qui change sa forme : sa taille, son modèle, sa teinte, son cap. */
  forme: string;
  /** Le dessous à sa construction : le nœud se pose par rapport à lui. */
  bati: number;
  place: string;
}

/** Les bornes d'un maillage déjà posé (format de `maillageDesMeubles`). */
function boiteDuFlux(id: string, v: number[]): Boite | null {
  let [x0, x1, y0, y1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  let k = 0;
  while (k + 8 <= v.length) {
    const [nV, nI] = [v[k + 6], v[k + 7]];
    for (let i = 0, j = k + 8; i < nV; i++, j += 8) {
      if (v[j] < x0) x0 = v[j];
      if (v[j] > x1) x1 = v[j];
      if (v[j + 1] < y0) y0 = v[j + 1];
      if (v[j + 1] > y1) y1 = v[j + 1];
      if (v[j + 2] < z0) z0 = v[j + 2];
      if (v[j + 2] > z1) z1 = v[j + 2];
    }
    k += 8 + nV * 8 + nI;
  }
  return Number.isFinite(x0) ? { id, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, yaw: 0, y0, y1 } : null;
}

/** Plus mince, ce qui est au plafond n'y pend pas : un spot, un ruban. */
const PEND = 0.12;
/** Le temps d'un fondu (ms). */
const FONDU = 260;

export function useObjetsTenus(o: {
  cle: string;
  scene: Scene;
  orbite: number[];
  face: FaceDePose;
  /** Les murs qu'on a dans le dos : ce qui s'y adosse s'efface avec eux. */
  enFace: FaceDePose[];
  /** Les objets de ce mur, du magasin. */
  objets: ObjectData[];
  solY: number;
  /** La vue est arrivée devant le mur. */
  posee: boolean;
  onHors: (ids: string[]) => void;
}) {
  const teintes = useScanStore((s) => s.showTextures);
  const tenus = useRef(new Map<string, Tenu>());
  const caches = useRef<string[] | null>(null);
  const { cle, scene, solY, onHors } = o;
  /** Ce que la scène en dit, tant qu'il est resté celui du départ : la couleur lue au scan. */
  const deLaScene = useRef<Map<string, { m: PoseDeMeuble; modele?: string; couleur?: string }> | null>(null);
  if (!deLaScene.current) {
    deLaScene.current = new Map();
    for (const m of scene.meubles ?? []) {
      const x = o.objets.find((y) => y.id === m.id);
      if (x) deLaScene.current.set(m.id, { m, modele: x.modele, couleur: x.teinte ? undefined : m.color });
    }
  }

  const dessous = useCallback((x: ObjectData) => x.transform[13] - x.height / 2 - solY, [solY]);

  /** Bâti à l'origine, posé par son nœud. Le même dessin que la scène en ferait. */
  const tenir = useCallback(
    (x: ObjectData) => {
      const vu = deLaScene.current?.get(x.id);
      const s = vu && vu.modele === x.modele ? vu : undefined;
      const bati = dessous(x);
      const pose: PoseDeMeuble = {
        id: x.id,
        category: x.category,
        modele: x.modele ?? s?.m.modele,
        width: x.width,
        depth: x.depth,
        height: x.height,
        cx: 0,
        cz: 0,
        yaw: Math.atan2(x.transform[2], x.transform[0]),
        yb: bati,
        color: x.teinte ?? s?.couleur ?? (teintes ? teinteDAppareil(x.category, undefined, x.modele) : undefined),
        attributes: [...(x.attributes ?? []), ...(s?.m.attributes?.includes('AuMur:oui') ? ['AuMur:oui'] : [])],
      };
      tenirUnObjet(cle, x.id, maillageDesMeubles([pose]), [x.transform[12], 0, x.transform[14]]);
      tenus.current.set(x.id, { forme: formeDe(x), bati, place: placeDe(x) });
    },
    [cle, dessous, teintes],
  );

  const bouger = useCallback(
    (x: ObjectData) => {
      const t = tenus.current.get(x.id);
      if (!t) return;
      t.place = placeDe(x);
      bougerUnObjet(cle, x.id, [x.transform[12], dessous(x) - t.bati, x.transform[14]]);
    },
    [cle, dessous],
  );

  /** Comme le magasin le veut : rien ne repart de ce qui n'a pas changé. */
  const accorder = useCallback(
    (x: ObjectData) => {
      const t = tenus.current.get(x.id);
      if (!t || t.forme !== formeDe(x)) tenir(x);
      else if (t.place !== placeDe(x)) bouger(x);
    },
    [tenir, bouger],
  );

  /*
    À L'ARRIVÉE, UNE FOIS : ce qui cache le mur. Il s'efface quand la vue est posée,
    et ne revient qu'en partant : rien ne disparaît sous le doigt (vote 47).
  */
  const entrer = useRef(() => {
    const ids = new Set(o.objets.map((x) => x.id));
    const hors: string[] = [];
    for (const m of scene.meubles ?? []) {
      if (ids.has(m.id) || m.murId) continue;
      const b: Boite = { id: m.id, cx: m.cx, cz: m.cz, w: m.width, d: m.depth, yaw: m.yaw, y0: m.yb, y1: m.yb + m.height };
      if (!adosse(o.enFace, b) && !cacheLeMur(o.face, o.orbite, b)) continue;
      tenirUnObjet(cle, m.id, maillageDesMeubles([m]), [0, 0, 0]);
      hors.push(m.id);
    }
    for (const a of scene.appareils ?? []) {
      if (a.genre !== 'plafond' && o.enFace.length === 0) continue;
      const flux = maillageDesMeubles([], groupesDesAppareils([a]));
      const b = boiteDuFlux(a.id, flux);
      if (!b || !(a.genre === 'plafond' ? b.y1 - b.y0 >= PEND && cacheLeMur(o.face, o.orbite, b) : adosse(o.enFace, b))) continue;
      tenirUnObjet(cle, a.id, flux, [0, 0, 0]);
      hors.push(a.id);
    }
    return hors;
  });
  useLayoutEffect(() => {
    const voulus = new Set(o.objets.map((x) => x.id));
    for (const x of o.objets) accorder(x);
    for (const id of [...tenus.current.keys()]) {
      if (voulus.has(id)) continue;
      lacherUnObjet(cle, id);
      tenus.current.delete(id);
    }
    if (caches.current) return;
    caches.current = entrer.current();
    // « mur » : jamais vide, même sur un mur nu ; vide, le lot reprendrait tout.
    onHors(['mur', ...voulus, ...caches.current]);
  }, [o.objets, accorder, cle, onHors]);
  useLayoutEffect(() => {
    if (o.posee && caches.current) estomperDesObjets(cle, caches.current, 0, FONDU);
  }, [o.posee, cle]);

  /** En partant, ce qui s'était effacé revient. */
  const rendre = useCallback(() => {
    if (caches.current) estomperDesObjets(cle, caches.current, 1, FONDU);
  }, [cle]);

  return { tenir, bouger, rendre };
}

const mm = (v: number) => Math.round(v * 1e4);
const placeDe = (x: ObjectData) => [x.transform[12], x.transform[13] - x.height / 2, x.transform[14]].map(mm).join();
const formeDe = (x: ObjectData) =>
  [mm(x.width), mm(x.depth), mm(x.height), mm(Math.atan2(x.transform[2], x.transform[0])), x.modele, x.teinte, (x.attributes ?? []).join('|')].join();
