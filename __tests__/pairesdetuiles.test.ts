/**
 * DEUX TUILES TOUCHÉES L'UNE APRÈS L'AUTRE SE COLLENT, et chacune a sa porte à une place libre.
 *
 * Constat (02/01/2027), sur l'exemple : « WC » deux fois. Les seconds se
 * posaient à quarante-six centimètres des premiers, sans mur commun, et leur
 * porte butait sur le réfrigérateur : le contrôle passait au rouge. La porte des
 * premiers étant à l'angle, on croyait qu'une pièce contre eux la couvrirait.
 * Ici : toutes les paires du tiroir, sur chaque logement.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';
import { checkPlan } from '../src/geometry/diagnostics';
import { battantsDesPortes, meublesQuiBloquent } from '../src/geometry/passage';
import { roomParts, segLength, solDesMurs, type Pt } from '../src/geometry/floorplan';
import { baiesEnFaute } from '../tools/epreuves/baiesEnFaute';

const st = () => useScanStore.getState();
const PLANS: Record<string, () => void> = {
  vierge: () => st().commencerAuClavier(),
  exemple: () => st().ouvrirExemple(),
  studio: () => st().ouvrirLogement('studio'),
  t2: () => st().ouvrirLogement('t2'),
  t3: () => st().ouvrirLogement('t3'),
};
const poser = (nom: string) => {
  const m = MODELES_DE_PIECE.find((x) => x.nom === nom)!;
  return st().poserUnePiece(m.largeur, m.profondeur, m.nom)!;
};
/** Une bande perdue entre une pièce posée et une autre : deux murs qui se regardent à moins d'un mètre, avec personne entre eux. */
const bandes = (posees: string[]): string[] => {
  const contours = new Map(roomParts(st().walls, st().rooms).map((p) => [p.roomId, p.surface?.pts ?? []]));
  const dans = (q: Pt) => [...contours.values()].some((c) => {
    let d = false;
    c.forEach((a, i) => {
      const b = c[(i + c.length - 1) % c.length];
      if (a.z > q.z !== b.z > q.z && q.x < ((b.x - a.x) * (q.z - a.z)) / (b.z - a.z) + a.x) d = !d;
    });
    return d;
  });
  const out: string[] = [];
  for (const id of posees) {
    const c = contours.get(id)!;
    c.forEach((a, i) => {
      const b = c[(i + 1) % c.length];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      if (l < 0.3) return;
      const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      for (const k of [1, -1]) {
        const au = (d: number) => ({ x: m.x - ((b.z - a.z) / l) * d * k, z: m.z + ((b.x - a.x) / l) * d * k });
        if (dans(au(0.2))) continue;
        if ([0.3, 0.5, 0.7, 0.9].some((d) => dans(au(d)))) out.push(`${st().rooms.find((r) => r.id === id)!.name} : une bande perdue`);
      }
    });
  }
  return out;
};
const rouges = () => checkPlan(st().walls, st().rooms, st().openings).filter((i) => i.severity === 'alerte').map((i) => i.message);
const bloquees = () => meublesQuiBloquent(battantsDesPortes(st().openings, st().walls, st().rooms), st().objects, solDesMurs(st().walls));

it('« WC » deux fois sur l’exemple : un mur commun, et la porte à une place libre', () => {
  st().ouvrirExemple();
  const [un, deux] = [poser('WC'), poser('WC')];
  const murs = (id: string) => st().rooms.find((r) => r.id === id)!.wallIds!;
  const commun = st().walls.filter((w) => murs(un).includes(w.id) && murs(deux).includes(w.id));
  expect(commun.reduce((s, w) => s + segLength(w), 0)).toBeGreaterThan(1);
  for (const id of [un, deux]) expect(bloquees().has(ceQuElleA(st(), id).entree!)).toBe(false);
  expect(rouges()).toEqual([]);
});

/**
 * Les seules qui s'écartent encore : collées, elles laisseraient un bout de mur de moins de vingt-cinq centimètres,
 * que le contrôle signale.
 */
const ECARTEES = [
  'exemple:Couloir,Cuisine',
  ...['exemple', 't2'].flatMap((p) => ['Salle de bains', 'Dressing', 'Entrée'].map((x) => `${p}:${['Buanderie', x].sort().join()}`)),
];
let paires = 0;
const ecartees = new Set<string>();
const butent: Record<string, number> = {};
const NOMS = MODELES_DE_PIECE.map((m) => m.nom);
describe.each(Object.keys(PLANS))('toutes les paires, %s', (plan) => {
  it.each(NOMS)('« %s », puis chacune', (premiere) => {
    const mal: string[] = [];
    for (const seconde of NOMS) {
      PLANS[plan]();
      const avant = new Set([...rouges(), ...baiesEnFaute(st().walls, st().openings)]);
      const deja = new Set(bloquees().keys());
      const un = poser(premiere);
      const dite = motDeLaPiece(premiere, ceQuElleA(st(), un));
      const posees = [un, poser(seconde)];
      const dire = (x: string) => mal.push(`${premiere} > ${seconde} : ${x}`);
      paires++;
      for (const m of [...rouges(), ...baiesEnFaute(st().walls, st().openings)]) if (!avant.has(m)) dire(m);
      const cle = `${plan}:${[premiere, seconde].sort().join()}`;
      for (const m of new Set(bandes(posees))) {
        if (ECARTEES.includes(cle)) ecartees.add(cle);
        else dire(m);
      }
      for (const id of posees) {
        const q = ceQuElleA(st(), id);
        const nom = st().rooms.find((r) => r.id === id)!.name;
        // Deux balcons, et pas de logement : personne n'en sort encore.
        if (!q.accolee || (!q.porte && !(plan === 'vierge' && premiere === 'Balcon' && seconde === 'Balcon'))) dire(motDeLaPiece(nom, q));
        if (q.entree && !deja.has(q.entree) && bloquees().has(q.entree)) {
          butent[plan] = (butent[plan] ?? 0) + 1;
          // Plus de cloison libre : elle est posée quand même, et le bandeau dit sur quoi elle bute.
          if (!/la porte bute sur/.test(id === un ? dite : motDeLaPiece(nom, q))) dire(`${nom} : sa porte bute sur un meuble, sans un mot`);
        }
      }
    }
    expect(mal).toEqual([]);
  });
});

it('le compte : huit cent quarante-cinq paires ; les portes qui butent, dites, là où les meubles ne laissent plus de mur', () => {
  expect(paires).toBe(845);
  // On entre par le séjour, l'entrée ou le couloir (choix 94, voté) : plutôt un meuble à pousser qu'une chambre à traverser.
  expect(butent).toEqual({ studio: 99, t2: 20, t3: 113 });
  expect([...ecartees].sort()).toEqual([...ECARTEES].sort());
});
