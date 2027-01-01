/**
 * DES PLANS OÙ AJOUTER UNE PIÈCE : relevés bruités (géométrie inventée), tournés
 * dans un sens ou dans l'autre, à étage, dessinés, et les logements tout prêts.
 */
import { useScanStore } from '../../src/store/scanStore';

const st = () => useScanStore.getState();
export const hasard = (graine: number) => {
  let g = graine * 7919 + 17;
  return () => (g = (g * 16807) % 2147483647) / 2147483647;
};

type Trait = [number, number, number, number];
type Baie = ['door' | 'window', number, number, number];
const FORMES: Record<string, { murs: Trait[]; baies: Baie[] }> = {
  studio: {
    murs: [[0, 0, 5.2, 0], [5.2, 0, 5.2, 4.1], [5.2, 4.1, 0, 4.1], [0, 4.1, 0, 0], [3.6, 2.2, 3.6, 4.1], [3.6, 2.2, 5.2, 2.2]],
    baies: [['window', 0, 2.6, 1.8], ['door', 2, 3.6, 0.9], ['door', 4, 0.7, 0.73]],
  },
  t2: {
    murs: [[0, 0, 8, 0], [8, 0, 8, 6], [8, 6, 0, 6], [0, 6, 0, 0], [5, 0, 5, 6], [0, 4.2, 5, 4.2], [2.6, 4.2, 2.6, 6], [5, 3.6, 8, 3.6]],
    baies: [['window', 0, 1.3, 1.3], ['window', 0, 6.4, 1.2], ['door', 2, 4, 0.9], ['door', 4, 2.7, 0.83], ['door', 4, 4.9, 0.83], ['door', 6, 0.6, 0.83], ['window', 3, 1, 1]],
  },
  L: {
    murs: [[0, 0, 6, 0], [6, 0, 6, 3], [6, 3, 3.5, 3], [3.5, 3, 3.5, 6], [3.5, 6, 0, 6], [0, 6, 0, 0]],
    baies: [['window', 0, 3, 1.6], ['door', 4, 1.7, 0.9]],
  },
  biais: {
    murs: [[0, 0, 5, 0], [5, 0, 6.5, 4], [6.5, 4, 0, 4], [0, 4, 0, 0], [2.5, 0, 2.5, 4]],
    baies: [['door', 4, 2, 0.83], ['window', 2, 2, 1.2]],
  },
};

/** Un relevé comme RoomPlan le rend : chaque bout à quelques millimètres du vrai, le tout tourné de `degres`. */
const releve = (forme: string, graine: number, degres: number, etage = '') => {
  const h = hasard(graine);
  const b = () => (h() - 0.5) * 0.016;
  const [co, si] = [Math.cos((degres * Math.PI) / 180), Math.sin((degres * Math.PI) / 180)];
  const surface = (type: string, id: string, ax: number, az: number, bx: number, bz: number, height: number, bas: number) => {
    const length = Math.hypot(bx - ax, bz - az);
    const [c, s] = [(bx - ax) / length, (bz - az) / length];
    return { id, type, length, height, confidence: 'high', completedEdges: [], transform: [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, (ax + bx) / 2, bas + height / 2, (az + bz) / 2, 1] };
  };
  const { murs, baies } = FORMES[forme];
  const lus = murs.map(([ax, az, bx, bz]) => [ax, az, bx, bz].map((v) => v + b())).map(([ax, az, bx, bz]) => [ax * co - az * si, ax * si + az * co, bx * co - bz * si, bx * si + bz * co] as Trait);
  return {
    modelPath: '',
    passages: 1,
    objects: [],
    surfaces: [
      ...lus.map((m, i) => surface('wall', `${etage}mur-${i}`, ...m, 2.5, 0)),
      ...baies.map(([type, m, t, large], i) => {
        const [ax, az, bx, bz] = lus[m];
        const l = Math.hypot(bx - ax, bz - az);
        const le = (k: number): [number, number] => [ax + ((bx - ax) * k) / l, az + ((bz - az) * k) / l];
        return { ...surface(type, `${etage}baie-${i}`, ...le(t - large / 2), ...le(t + large / 2), type === 'door' ? 2.05 : 1.2, type === 'door' ? 0 : 0.95), parentId: `${etage}mur-${m}` };
      }),
    ],
  } as never;
};

/** `graine` : le bruit ; `degres` : de combien le relevé est tourné, et dans quel sens. */
export const RELEVES: Record<string, (graine: number, degres?: number) => void> = {
  ...Object.fromEntries(
    Object.keys(FORMES).map((f) => [
      `scanné : ${f}`,
      (g: number, degres = 0) => {
        st().reset();
        st().finalize(releve(f, g, degres));
      },
    ]),
  ),
  'scanné : à étage': (g, degres = 0) => {
    st().reset();
    st().finalize(releve('t2', g, degres));
    st().finalizeEtage(releve('studio', g + 50, degres, 'haut-'), 1);
    st().allerAuNiveau(1);
  },
};
export const PRETS: Record<string, () => void> = {
  dessiné: () => {
    st().reset();
    st().commencerAuClavier();
    st().addRoomBox(5, 4, 'Séjour');
    st().addRoomBox(3, 3, 'Chambre');
  },
  exemple: () => st().ouvrirExemple(),
  Studio: () => st().ouvrirLogement('studio'),
  T2: () => st().ouvrirLogement('t2'),
  T3: () => st().ouvrirLogement('t3'),
};
