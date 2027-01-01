/**
 * DES PIÈCES GLISSÉES L'UNE DANS L'AUTRE : AUCUN MUR NE MANQUE AU PLAN.
 *
 * Le doigt peut lâcher une pièce en travers d'une autre : rien ne l'en empêche.
 * Des suites au hasard avec les gestes de l'écran — ajouter, glisser,
 * dupliquer —, et le noir contrôlé après chacun. Avant c93a3eb, les suites 48 et
 * 246 perdaient jusqu'à 29 m de murs. `TABLEAU=1` : 300 suites.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { niveauDe } from '../src/geometry/floorplan';
import { pocheDesMurs } from '../src/geometry/poche';
import { controlerLeNoir } from '../tools/epreuves/noirDesMurs';
import { hasard, PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const ici = <T extends object>(l: readonly T[]): T[] => l.filter((x) => niveauDe(x as never) === st().niveauCourant);
const noms = [...Object.keys(PRETS), ...Object.keys(RELEVES)];

it('ajouter, glisser, dupliquer, dans n’importe quel ordre : tous les murs sont là', () => {
  const mal: string[] = [];
  for (const g of process.env.TABLEAU ? Array.from({ length: 300 }, (_, i) => i + 1) : [48, 246, 1, 2, 3, 4, 5, 6]) {
    const h = hasard(g + 500);
    for (let i = 0; i < 9; i++) h();
    const nom = noms[g % noms.length];
    const degres = [-3, -0.4, 0, 0.4, 3, 0.03][Math.floor(h() * 6)];
    if (PRETS[nom]) PRETS[nom]();
    else RELEVES[nom](g, degres);
    const suite = [`${nom}, graine ${g}, ${degres}°`];
    for (let k = 0; k < 7; k++) {
      const quoi = h();
      const pieces = ici(st().rooms);
      const r = pieces[Math.floor(h() * pieces.length)];
      if (quoi < 0.35) {
        const m = MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)];
        st().poserUnePiece(m.largeur, m.profondeur, m.nom);
        suite.push(`+ ${m.nom}`);
      } else if (quoi < 0.9) {
        const [dx, dz] = [(h() - 0.5) * 4, (h() - 0.5) * 4];
        st().moveRoom(r.id, dx, dz, true);
        suite.push(`${r.name} de ${dx.toFixed(2)} ; ${dz.toFixed(2)}`);
      } else {
        st().duplicateRoom(r.id);
        suite.push(`copie de ${r.name}`);
      }
      const plan = { walls: ici(st().walls), openings: ici(st().openings), rooms: ici(st().rooms) };
      const { metres } = controlerLeNoir(plan, pocheDesMurs(plan.walls, plan.openings, plan.rooms).contours);
      if (metres > 0.02) mal.push(`${metres.toFixed(2)} m absents : ${suite.join(', ')}`);
    }
  }
  expect(mal).toEqual([]);
});
