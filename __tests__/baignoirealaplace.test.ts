/**
 * UN MEUBLE MIS À LA PLACE D'UN AUTRE NE MORD PAS LE VOISIN EN SILENCE —
 * superviseur compréhension (02/01/2027) : dans l'exemple, la douche changée en
 * baignoire entrait de 7 cm dans le WC. Plus courte ou tournée si cela suffit ;
 * sinon, l'app dit sur quoi elle dépasse. L'exemple, puis des salles d'eau au
 * hasard, graine écrite.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import type { ObjectData } from 'react-native-room-scan';
import { appartementExemple } from '../src/data/exemple';
import { catalogItem } from '../src/geometry/catalogue';
import { coinsDuMeuble } from '../src/geometry/regle';
import { finirLeGeste } from '../src/store/geste';
import { useScanStore } from '../src/store/scanStore';
import { useAstuce } from '../src/ui/astuce';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const la = (id: string) => st().objects.find((o) => o.id === id)!;
const SUITE = /^(paroiDouche|rideauDouche|tapisBain)$/;
const BAINS = ['baignoire', 'baignoireDouche', 'baignoireIlot', 'baignoireAngle', 'douche', 'doucheItalienne', 'doucheAngle'];
let heure = 1e12;
beforeEach(() => void jest.spyOn(Date, 'now').mockImplementation(() => (heure += 5000)));
afterEach(() => jest.restoreAllMocks());

/** De combien l'un entre dans l'autre (m), coins contre coins ; 0 s'ils ne se touchent pas. */
const entre = (a: ObjectData, b: ObjectData): number => {
  const haut = (o: ObjectData) => [o.transform[13] - o.height / 2, o.transform[13] + o.height / 2];
  const [[a0, a1], [b0, b1]] = [haut(a), haut(b)];
  if (Math.min(a1, b1) - Math.max(a0, b0) < 0.05) return 0;
  const [A, B] = [coinsDuMeuble(a), coinsDuMeuble(b)];
  let moins = Infinity;
  for (const P of [A, B]) P.forEach((p, i) => {
    const q = P[(i + 1) % P.length];
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    const sur = (X: typeof P) => X.map((c) => (c.x * -(q.z - p.z) + c.z * (q.x - p.x)) / l);
    const [u, v] = [sur(A), sur(B)];
    moins = Math.min(moins, Math.min(Math.max(...u), Math.max(...v)) - Math.max(Math.min(...u), Math.min(...v)));
  });
  return Math.max(0, moins);
};
const mordus = (id: string) => st().objects.filter((o) => o.id !== id && !SUITE.test(o.modele ?? '') && entre(la(id), o) > 0.025);
const dit = async () => {
  await Promise.resolve();
  const { courante, file } = useAstuce.getState();
  return [courante, ...file].map((a) => a?.texte ?? '').join(' ');
};
const taire = () => {
  finirLeGeste();
  useAstuce.setState({ courante: null, file: [] });
};
const exemple = () => {
  st().reset();
  useScanStore.setState({ ...(appartementExemple() as object), niveauCourant: 0, screen: 'result' } as never);
  taire();
  return st().objects.find((o) => o.modele === 'douche')!;
};

describe('dans la salle d’eau de l’exemple', () => {
  it.each(['baignoire', 'baignoireDouche', 'baignoireIlot'])('%s : de 1,60 m, elle tient, et l’app le dit', async (cle) => {
    const douche = exemple();
    const avant = st().objects;
    st().remplacerMeuble(douche.id, catalogItem(cle)!);
    expect(mordus(douche.id).map((o) => [o.modele, Math.round(entre(la(douche.id), o) * 100)])).toEqual([]);
    expect([la(douche.id).modele, la(douche.id).width]).toEqual([cle, 1.6]);
    expect(await dit()).toBe('Baignoire de 1,60\u00a0m, faute de place.');
    st().undo();
    expect(st().objects).toEqual(avant);
  });
  it.each(['baignoireAngle', 'douche', 'doucheItalienne', 'doucheAngle', 'll'])('%s : ses cotes du catalogue, sans un mot', async (cle) => {
    const douche = exemple();
    const item = catalogItem(cle)!;
    st().remplacerMeuble(douche.id, item);
    expect([mordus(douche.id), la(douche.id).width, la(douche.id).depth, await dit()]).toEqual([[], item.w, item.d, '']);
  });
  it('trop grand même ainsi : il se pose, et l’app dit sur quoi il dépasse', async () => {
    const douche = exemple();
    st().remplacerMeuble(douche.id, catalogItem('canape3')!);
    expect(mordus(douche.id).map((o) => o.modele)).toContain('wc');
    expect(await dit()).toMatch(/^Le canapé.* dépasse sur .*le WC.*\. Glissez-le ailleurs\.$/);
  });
});

it('trois cents salles d’eau au hasard : rien ne mord sans le dire, et un seul « Annuler » rend tout', async () => {
  // Le tapis qui n'a plus de place parle en dernier : c'est lui qu'on a à glisser.
  const compte = { libre: 0, dit: 0, plusCourte: 0, tournee: 0 };
  for (let g = 1; g <= 300; g++) {
    const h = hasard(g * 7919);
    for (let i = 0; i < 5; i++) h();
    const [L, P] = [1.5 + h() * 1.6, 1.5 + h() * 1.6];
    st().commencerAuClavier();
    const piece = st().poserUnePiece(L, P, 'Salle de bains')!;
    const pts = st().walls.flatMap((w) => [w.a, w.b]);
    const c = { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, z: pts.reduce((t, p) => t + p.z, 0) / pts.length };
    const de = BAINS[Math.floor(h() * BAINS.length)];
    const id = st().addObject(catalogItem(de)!, c.x, c.z, true);
    for (const cle of ['wc', 'meubleVasque', 'll', 'tapisBain'].filter(() => h() < 0.7)) st().addObject(catalogItem(cle)!, c.x, c.z, true);
    if (!id || mordus(id).length > 0) continue;
    taire();
    const avant = st().objects;
    const vers = BAINS[Math.floor(h() * BAINS.length)];
    const item = catalogItem(vers)!;
    const cap = (o: ObjectData) => Math.round((Math.atan2(o.transform[2], o.transform[0]) * 180) / Math.PI);
    const k = [g, de, vers, L.toFixed(2), P.toFixed(2)].join(' ');
    st().remplacerMeuble(id, item);
    const mot = await dit();
    const eux = mordus(id);
    if (eux.length === 0) compte.libre++;
    else {
      compte.dit++;
      expect([k, mot]).toEqual([k, expect.stringMatching(/dépasse sur|Plus la place pour le tapis/)]);
    }
    if (la(id).width !== item.w) {
      compte.plusCourte++;
      expect([k, eux.length, item.w > 1.6 && la(id).width >= 1.4, mot]).toEqual([k, 0, true, expect.stringMatching(/^Baignoire de 1,[456]0\u00a0m|Plus la place pour le tapis/)]);
    }
    if (Math.abs(cap(la(id)) - cap(avant.find((o) => o.id === id)!)) % 180 === 90) compte.tournee++;
    expect([k, la(id).roomId]).toEqual([k, piece]);
    st().undo();
    expect([k, st().objects]).toEqual([k, avant]);
  }
  if (process.env.TABLEAU) process.stdout.write(`${JSON.stringify(compte)}\n`);
  expect(compte.libre).toBeGreaterThan(100);
});
