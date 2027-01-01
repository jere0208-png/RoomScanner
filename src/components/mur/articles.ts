/** CE QUI SE POSE AU MUR, rangé comme on le cherche. Un modèle ajouté au catalogue vient de lui-même. */
import type { ObjectData } from 'react-native-room-scan';
import { CATALOG_ITEMS, seFixeAuMur, type CatalogItem } from '../../geometry/catalogue';
import { numeroNeuf } from '../../geometry/numeroNeuf';
import { poseDansLaPiece, type FaceDePose, type Pose } from '../../geometry/poserAuMur';

const RAYONS: [string, RegExp][] = [
  ['Étagères', /^etagere/i],
  ['Cadres', /^(tableau|cadre|grandeToile|affiche|triptyque)/i],
  ['Miroirs', /^miroir/i],
  ['Télé', /^(tv|barreDeSon|meubleTv|ecran)/i],
  ['Rangements', /^(meubleHaut|armoire|hotte|placard)/i],
  ['Rideaux', /^(rideaux|voilage|store)/i],
  ['Objets', /^(horloge|pateres|porteManteau|plante)/i],
  ['Chauffage', /^(radiateur|secheServiettes|clim|chaudiere|cumulus)/i],
];

export interface Rayon {
  nom: string;
  articles: CatalogItem[];
}

export const rayonsDuMur = (): Rayon[] => {
  const tous = CATALOG_ITEMS.filter((i) => seFixeAuMur(i.key));
  const pris = new Set<CatalogItem>();
  const out = RAYONS.map(([nom, r]) => {
    const articles = tous.filter((i) => !pris.has(i) && r.test(i.key));
    articles.forEach((i) => pris.add(i));
    return { nom, articles };
  });
  out.push({ nom: 'Autres', articles: tous.filter((i) => !pris.has(i)) });
  return out.filter((x) => x.articles.length > 0);
};

/** Les rideaux se posent DEVANT la fenêtre : elle les attire, elle ne les arrête pas. */
export const vaDevantLaFenetre = (modele: string | undefined): boolean => /^(rideaux|voilage|store)/i.test(modele ?? '');

/** L'objet à sa nouvelle pose : le reste de ce qu'il est ne change pas. */
export function objetPose(o: ObjectData, face: FaceDePose, p: Pose, solY: number): ObjectData {
  const q = poseDansLaPiece(face, p);
  const [c, s] = [Math.cos(q.yaw), Math.sin(q.yaw)];
  const t = [...o.transform];
  [t[0], t[2], t[8], t[10]] = [c, s, -s, c];
  [t[12], t[13], t[14]] = [q.cx, solY + q.base + p.h / 2, q.cz];
  return { ...o, width: p.w, height: p.h, depth: p.d, transform: t };
}

/** Un objet neuf, du catalogue, à cette pose. */
export const objetNeuf = (item: CatalogItem, piece: string, face: FaceDePose, p: Pose, solY: number): ObjectData =>
  objetPose(
    {
      id: numeroNeuf('mb'),
      category: item.category,
      width: p.w,
      depth: p.d,
      height: p.h,
      roomId: piece,
      modele: item.key,
      matiere: item.matiere,
      capAuto: true,
      transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    } as ObjectData,
    face,
    p,
    solY,
  );
