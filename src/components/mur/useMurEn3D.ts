/**
 * ENTRER DEVANT UN MUR, ET EN SORTIR — ce que l'écran du plan en sait, et rien de
 * plus : la pièce seule, la vue qui vole jusqu'au mur, et le retour à la vue
 * d'avant. Le reste est à `PoserAuMur`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { saitTenir } from 'react-native-room-scan';
import { pointInPolygon } from '../../geometry/appearance';
import { roomParts, solDesMurs, type Pt } from '../../geometry/floorplan';
import { projeterParLaCamera } from '../../geometry/maquette3d';
import { faceDePose, murDeCeQuOnTouche, murDeLObjet, murSousLeDoigt, murVuDeDessus, poseSurLeMur, rayonDuDoigt, reperesDuMur, type FaceDePose, type Place } from '../../geometry/poserAuMur';
import { mursDEnFace, vueDePres, vueDuMur } from '../../geometry/vueDuMur';
import { useScanStore } from '../../store/scanStore';
import type { View3DParams, VueDeLaMaquette } from '../Iso3DView';
import type { AppuiSurLeMur, MurOuvert } from './PoserAuMur';

/** L'app installée sait tenir un objet à part (et une épreuve sans vue native, non). */
export const peutPoserAuMur = (): boolean => typeof saitTenir === 'function' && saitTenir();

/** Un mur touché du doigt, et où. */
export interface MurTouche {
  piece: string;
  face: FaceDePose;
  vers: Pt;
  ici: Place;
}

const AUCUN: string[] = [];
/** Plus bas, l'objet est posé au sol contre le mur, pas accroché (m). */
const ACCROCHE = 0.25;
/** Le tiroir, sous le pied du mur : il se lit sans cacher ce qu'on pose. */
const SOUS_LE_MUR = 290;

/** Objet choisi, ce qui s'ouvre en bas de l'écran : la barre, les réglages, le pavé d'une cote. */
const TIROIR_BAS = 260;

/** Les faces de mur d'une pièce, chacune vue du dedans. */
export function facesDeLaPiece(pieceId: string): { face: FaceDePose; vers: Pt }[] {
  const st = useScanStore.getState();
  const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === pieceId);
  if (!part) return [];
  const vus = new Set<string>();
  const out: { face: FaceDePose; vers: Pt }[] = [];
  for (const w of part.walls) {
    if (w.type !== 'wall' || vus.has(w.id)) continue;
    const vers = duCoteDeLaPiece(w.a, w.b, part.surface?.pts) ?? part.labelAt;
    const face = faceDePose(part.walls, w.id, vers);
    if (!face) continue;
    face.murs.forEach((id) => vus.add(id));
    out.push({ face, vers });
  }
  return out;
}

/** Un point de la pièce, juste devant le milieu du mur : dans un L, son centre est parfois de l'autre côté. */
function duCoteDeLaPiece(a: Pt, b: Pt, contour: Pt[] | undefined): Pt | null {
  if (!contour || contour.length < 3) return null;
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const n = { x: -(b.z - a.z) / l, z: (b.x - a.x) / l };
  for (const d of [0.25, 0.4]) {
    for (const s of [1, -1]) {
      const p = { x: (a.x + b.x) / 2 + n.x * d * s, z: (a.z + b.z) / 2 + n.z * d * s };
      if (pointInPolygon(p, contour)) return p;
    }
  }
  return null;
}

/** Ce que ce mur porte, vu de face : ses portes, ses fenêtres, ce qui y est accroché. */
function accrochesAuMur(face: FaceDePose, piece: string): { x0: number; x1: number; y0: number; y1: number }[] {
  const st = useScanStore.getState();
  const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === piece);
  if (!part) return [];
  const solY = solDesMurs(st.walls);
  const auMur = st.objects
    .filter((o) => o.roomId === piece && face.murs.includes(murDeLObjet(part.walls, o)?.mur ?? ''))
    .map((o) => poseSurLeMur(face, o, solY))
    .filter((p) => p.y > ACCROCHE)
    .map((p) => ({ x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y, y1: p.y + p.h }));
  return [...reperesDuMur(face, st.walls, st.openings, [], () => '', solY), ...auMur];
}

/** L'objet qu'on vient de choisir : où il est sur le mur, et sa largeur (m). */
export interface Cible {
  x: number;
  w: number;
}

/** Les deux vues d'un mur : entier, pour choisir ; de près, pour placer. */
function vues(face: FaceDePose, layout: { w: number; h: number }, encoche: number, suivre?: number) {
  // Le haut du mur, seize points sous les boutons ; sur un petit iPhone, le tiroir garde sa place.
  const haut = Math.max(encoche, 20) + 4 + 44 + 16;
  const entiere = vueDuMur(face, layout, { haut, bas: Math.min(SOUS_LE_MUR, layout.h * 0.4), suivre });
  return { entiere, pres: (c: Cible) => vueDePres(face, layout, { haut, bas: Math.min(TIROIR_BAS, layout.h * 0.4), entier: entiere.echelle }, c) };
}

export function useMurEn3D(o: {
  vue: View3DParams;
  /** Où va la vue, quand elle est en train d'y aller : c'est là qu'on revient en sortant. */
  vueVisee?: () => View3DParams | null;
  poserLaVue: (v: View3DParams) => void;
  peutEntrer: boolean;
  taille: () => { w: number; h: number } | undefined;
}) {
  const { width, height } = useWindowDimensions();
  const marges = useSafeAreaInsets();
  const [ouvert, setOuvert] = useState<MurOuvert | null>(null);
  const [hors, setHors] = useState<string[]>(AUCUN);
  const [figee, setFigee] = useState(false);
  const avant = useRef<View3DParams>(o.vue);
  const relais = useRef<AppuiSurLeMur | null>(null);
  const vif = useRef({ ...o, ouvert });
  vif.current = { ...o, ouvert };

  const entrer = useCallback(
    (piece: string, face: FaceDePose, vers: Pt, { pose: cible, ...plus }: Pick<MurOuvert, 'ici' | 'objet' | 'neuf'> & { pose?: Cible } = {}) => {
      if (!peutPoserAuMur()) return false;
      const layout = vif.current.taille() ?? { w: width, h: height };
      const { entiere, pres } = vues(face, layout, marges.top, plus.ici?.x);
      const proche = cible ? pres(cible) : null;
      const v = proche ?? entiere;
      avant.current = vif.current.vueVisee?.() ?? vif.current.vue;
      const enFace = mursDEnFace(face, facesDeLaPiece(piece).map((f) => f.face));
      setHors(AUCUN);
      setFigee(false);
      setOuvert({ mur: face.mur, vers, piece, enFace, cadre: { ...v.cadre, enFace: enFace.flatMap((f) => f.murs) }, entier: v.entier, pied: v.pied, pres: !!proche, ...plus });
      vif.current.poserLaVue(v.vue);
      return true;
    },
    [width, height, marges.top],
  );

  /**
   * LE MUR VIENT, OU RECULE (vote 51). `cible` : l'objet choisi ; `null` : plus rien ne
   * l'est, on revoit le mur entier. `partir` mène le mouvement (un fondu, quand les
   * animations sont réduites) ; il n'est appelé que s'il y en a un.
   */
  const cadrer = useCallback(
    (cible: Cible | null, partir: (aller: () => void) => void = (f) => f()) => {
      const m = vif.current.ouvert;
      const st = useScanStore.getState();
      const part = m && roomParts(st.walls, st.rooms).find((p) => p.roomId === m.piece);
      const face = part && faceDePose(part.walls, m.mur, m.vers);
      if (!m || !face) return;
      const { entiere, pres } = vues(face, vif.current.taille() ?? { w: width, h: height }, marges.top, cible?.x);
      const proche = cible ? pres(cible) : null;
      if (!proche && !m.pres) return;
      const v = proche ?? entiere;
      partir(() => {
        if (!vif.current.ouvert) return;
        setOuvert({ ...vif.current.ouvert, cadre: { ...v.cadre, enFace: m.cadre.enFace }, entier: v.entier, pied: v.pied, pres: !!proche });
        vif.current.poserLaVue(v.vue);
      });
    },
    [width, height, marges.top],
  );

  /** Le mur de cet objet, s'il tient à un mur. */
  const entrerPar = useCallback(
    (id: string, neuf = false) => {
      const st = useScanStore.getState();
      const x = st.objects.find((y) => y.id === id);
      if (!x?.roomId) return false;
      const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === x.roomId);
      const m = part && murDeLObjet(part.walls, x);
      const face = m && faceDePose(part.walls, m.mur, m.vers);
      return !!face && entrer(x.roomId, face, m.vers, { objet: id, neuf, pose: poseSurLeMur(face, x, solDesMurs(st.walls)) });
    },
    [entrer],
  );

  /** Le mur sous ce doigt, sur n'importe quelle maquette (celle de « Décorer » aussi). */
  const chercher = useCallback((x: number, y: number, vue: VueDeLaMaquette, accroches = false): MurTouche | null => {
    const rayon = rayonDuDoigt(vue.orbite, { sx: x, sy: y }, vue.layout);
    const par = vue.scene.rooms.flatMap((r) => (r.roomId ? facesDeLaPiece(r.roomId).map((f) => ({ ...f, piece: r.roomId })) : []));
    const faces = par.map((f) => f.face);
    const q =
      (accroches ? murDeCeQuOnTouche(rayon, faces, (f) => accrochesAuMur(f, par.find((p) => p.face === f)!.piece)) : null) ??
      murSousLeDoigt(rayon, faces) ??
      murVuDeDessus(rayon, faces, { sx: x, sy: y }, (p) => projeterParLaCamera(vue.orbite, p, vue.layout));
    const de = q && par.find((f) => f.face === q.face);
    return de && q ? { piece: de.piece, face: de.face, vers: de.vers, ici: { x: q.x, y: q.y } } : null;
  }, []);

  const entrerPour = useCallback((m: MurTouche) => entrer(m.piece, m.face, m.vers, { ici: m.ici }), [entrer]);

  const onAppui = useCallback(
    (x: number, y: number, vue: VueDeLaMaquette): boolean => {
      if (vif.current.ouvert) {
        relais.current?.(x, y);
        return true;
      }
      const m = vif.current.peutEntrer ? chercher(x, y, vue) : null;
      return !!m && entrerPour(m);
    },
    [chercher, entrerPour],
  );

  const sortir = useCallback(() => {
    relais.current = null;
    setOuvert(null);
    setHors(AUCUN);
    setFigee(false);
    vif.current.poserLaVue(avant.current);
  }, []);

  const mettreHors = useCallback((ids: string[]) => {
    setHors(ids);
    // La pièce est bâtie, sans ce qu'on tient : elle ne se refait plus avant la sortie.
    setFigee(true);
  }, []);

  // La pièce supprimée, le mur retiré (« Annuler » remonte plus loin qu'ici) : il n'y a plus rien devant soi.
  const murs = useScanStore((s) => s.walls);
  useEffect(() => {
    if (ouvert && !murs.some((w) => w.id === ouvert.mur)) sortir();
  }, [ouvert, murs, sortir]);

  return useMemo(
    () => ({ ouvert, hors, figee, relais, chercher, entrerPour, entrerPar, onAppui, sortir, mettreHors, cadrer }),
    [ouvert, hors, figee, chercher, entrerPour, entrerPar, onAppui, sortir, mettreHors, cadrer],
  );
}

