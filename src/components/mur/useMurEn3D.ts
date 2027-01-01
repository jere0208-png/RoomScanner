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
import { roomParts, type Pt } from '../../geometry/floorplan';
import { faceDePose, murDeLObjet, murSousLeDoigt, rayonDuDoigt, type FaceDePose } from '../../geometry/poserAuMur';
import { vueDuMur } from '../../geometry/vueDuMur';
import { useScanStore } from '../../store/scanStore';
import type { View3DParams, VueDeLaMaquette } from '../Iso3DView';
import type { AppuiSurLeMur, MurOuvert } from './PoserAuMur';

const AUCUN: string[] = [];
/** Le tiroir, sous le pied du mur : il se lit sans cacher ce qu'on pose. */
const SOUS_LE_MUR = 290;

/** Les faces de mur d'une pièce, chacune vue du dedans. */
function facesDeLaPiece(pieceId: string): { face: FaceDePose; vers: Pt }[] {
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

export function useMurEn3D(o: { vue: View3DParams; poserLaVue: (v: View3DParams) => void; peutEntrer: boolean; taille: () => { w: number; h: number } | undefined }) {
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
    (piece: string, face: FaceDePose, vers: Pt, plus: Pick<MurOuvert, 'ici' | 'objet' | 'article'> = {}) => {
      if (!saitTenir()) return false;
      const layout = vif.current.taille() ?? { w: width, h: height };
      // Le haut du mur, seize points sous les boutons ; sur un petit iPhone, le tiroir garde sa place.
      const suivre = plus.ici?.x;
      const v = vueDuMur(face, layout, { haut: Math.max(marges.top, 20) + 4 + 44 + 16, bas: Math.min(SOUS_LE_MUR, layout.h * 0.4), suivre });
      avant.current = vif.current.vue;
      setHors(AUCUN);
      setFigee(false);
      setOuvert({ mur: face.mur, vers, piece, cadre: v.cadre, entier: v.entier, ...plus });
      vif.current.poserLaVue(v.vue);
      return true;
    },
    [width, height, marges.top],
  );

  /** Le mur de cet objet, s'il tient à un mur. */
  const entrerPar = useCallback(
    (id: string) => {
      const st = useScanStore.getState();
      const x = st.objects.find((y) => y.id === id);
      if (!x?.roomId) return false;
      const part = roomParts(st.walls, st.rooms).find((p) => p.roomId === x.roomId);
      const m = part && murDeLObjet(part.walls, x);
      const face = m && faceDePose(part.walls, m.mur, m.vers);
      return !!face && entrer(x.roomId, face, m.vers, { objet: id });
    },
    [entrer],
  );

  const onAppui = useCallback(
    (x: number, y: number, vue: VueDeLaMaquette): boolean => {
      if (vif.current.ouvert) {
        relais.current?.(x, y);
        return true;
      }
      if (!vif.current.peutEntrer) return false;
      const rayon = rayonDuDoigt(vue.orbite, { sx: x, sy: y }, vue.layout);
      let mieux: { piece: string; face: FaceDePose; vers: Pt; x: number; y: number; loin: number } | null = null;
      for (const r of vue.scene.rooms) {
        if (!r.roomId) continue;
        const faces = facesDeLaPiece(r.roomId);
        const q = murSousLeDoigt(rayon, faces.map((f) => f.face));
        if (!q) continue;
        const loin = Math.hypot(q.face.A.x + q.face.ux * q.x - rayon.o.x, q.y - rayon.o.y, q.face.A.z + q.face.uz * q.x - rayon.o.z);
        if (!mieux || loin < mieux.loin) mieux = { piece: r.roomId, face: q.face, vers: faces.find((f) => f.face === q.face)!.vers, x: q.x, y: q.y, loin };
      }
      return !!mieux && entrer(mieux.piece, mieux.face, mieux.vers, { ici: { x: mieux.x, y: mieux.y } });
    },
    [entrer],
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
    () => ({ ouvert, hors, figee, relais, entrer, entrerPar, onAppui, sortir, mettreHors }),
    [ouvert, hors, figee, entrer, entrerPar, onAppui, sortir, mettreHors],
  );
}

