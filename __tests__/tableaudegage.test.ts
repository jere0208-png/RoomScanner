/**
 * LE TABLEAU VEUT UN PAN DE MUR À LUI — le studio du banc portait le sien
 * au-dessus du canapé convertible : on cherchait sa place à 1,35 m du sol, où un
 * canapé ne gêne pas. L'espace technique va du sol au plafond, sur 60 cm.
 *
 * Et le lave-linge qui n'est pas au plan : en cuisine seulement si le logement
 * n'a rien de mieux pour lui.
 */
import type { WallSeg } from '../src/geometry/floorplan';
import { socketsOf } from '../src/geometry/electrical';
import { roomUse } from '../src/geometry/nfc15100';
import { installer } from '../tools/placement-elec/installer';
import { LOGEMENTS, planDuBanc, type LogementDuBanc } from '../tools/placement-elec/logements';
import { defauts, logementAuHasard } from '../tools/placement-elec/tirage';

const poser = (l: LogementDuBanc) => {
  const plan = planDuBanc(l);
  const r = installer(plan);
  const chez = (wallId: string) => plan.rooms.find((p) => p.wallIds.includes(wallId))!;
  return { plan, r, chez, tableau: r.fixtures.find((f) => f.kind === 'tableau') };
};
const banc = (n: string) => poser(LOGEMENTS.find((l) => l.nom.startsWith(n))!);
const bout = (w: WallSeg, t: number) => {
  const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
  return { x: w.a.x + ((w.b.x - w.a.x) * t) / L, z: w.a.z + ((w.b.z - w.a.z) * t) / L };
};

describe('le tableau', () => {
  it('au studio : un pan nu, au plus près de la porte d’entrée', () => {
    const { plan, tableau, r } = banc('04');
    expect(defauts(plan, r).filter((d) => d.startsWith('tableau'))).toEqual([]);
    const p = bout(plan.walls.find((w) => w.id === tableau!.wallId)!, tableau!.along);
    // La porte du logement, en bas à droite : de 5,20 à 6,03 m.
    expect(Math.hypot(p.x - 5.6, p.z - 4.1)).toBeLessThan(1.8);
  });

  it.each(['05', '06', '08', '12'])('logement %s : dans l’entrée ou la circulation', (n) => {
    const { tableau, chez } = banc(n);
    expect(roomUse(chez(tableau!.wallId).name)).toBe('circulation');
  });

  it('aucun pan libre : pas de tableau, et le rapport le dit', () => {
    // Quatre murs couverts de meubles bas : à 1,35 m, tout semblait libre.
    const { tableau, r } = poser({
      nom: 'plein',
      pieces: [{ id: 'p', nom: 'Séjour', au: [0, 0], forme: [2.4, 2.4], meubles: [['buffet', 1.2, 0.25], ['meubleTv', 1.2, 0.25], ['canape3', 1.2, 1.9, 180], ['commode', 0.25, 1.2, 270], ['commode', 2.15, 1.2, 90]] }],
      baies: [{ type: 'door', seg: [0, 1.6, 0, 2.33] }],
    });
    expect(tableau).toBeUndefined();
    expect(r.rapport.join('\n')).toMatch(/Tableau électrique : aucun pan de mur libre.*à placer sur place/);
  });

  it('sur des logements tirés au sort : jamais devant un meuble, une baie, ni en pièce humide', () => {
    const fautes: string[] = [];
    let seconds = 0;
    for (let g = 0; g < 500; g++) {
      const l = logementAuHasard(g);
      const plan = planDuBanc(l);
      const r = installer(plan);
      fautes.push(...defauts(plan, r).map((d) => `${l.nom} ${d}`));
      if (installer({ ...plan, fixtures: r.fixtures }, r.ceiling).neuves.size > 0) seconds += 1;
    }
    expect(fautes).toEqual([]);
    // Un second appui n'ajoute rien, sauf dans des pièces de 2,70 m encombrées au hasard.
    expect(seconds).toBeLessThanOrEqual(2);
  });
});

describe('le lave-linge qui n’est pas au plan', () => {
  const ll = (n: string | LogementDuBanc) => {
    const { r, chez } = typeof n === 'string' ? banc(n) : poser(n);
    const f = r.fixtures.find((x) => x.usage === 'LL');
    return f && { f, piece: roomUse(chez(f.wallId).name), nom: chez(f.wallId).name, rapport: r.rapport.join('\n') };
  };

  it('au garage ou en salle de bains quand une machine y tient, et le rapport dit où', () => {
    const maison = ll({
      nom: 'garage',
      pieces: [
        { id: 'c', nom: 'Cuisine', au: [0, 0], forme: [3, 3], meubles: [['evier', 1.2, 0.3], ['meubleBas80', 2.0, 0.3], ['plaque', 0.5, 0.3]] },
        { id: 's', nom: 'Séjour', au: [3.1, 0], forme: [5, 4] },
        { id: 'h', nom: 'Chambre', au: [8.2, 0], forme: [3, 4] },
        { id: 'g', nom: 'Garage', au: [0, 3.1], forme: [3, 5] },
      ],
      baies: [{ type: 'door', seg: [3.05, 1.2, 3.05, 1.93] }, { type: 'door', seg: [8.15, 1.2, 8.15, 1.93] }, { type: 'door', seg: [1, 3.05, 1.73, 3.05] }],
    })!;
    expect(maison.nom).toBe('Garage');
    expect(maison.f.height).toBeCloseTo(1.1, 2);
    expect(maison.rapport).toMatch(/Prise prête pour un appareil à venir : .*lave-linge \(Garage\)/);
    expect(ll('08')!.piece).toBe('sdb');
  });

  it('en cuisine, faute de mieux', () => {
    expect(ll('01')!.piece).toBe('cuisine');
  });
});

describe('la télévision accrochée', () => {
  it('une simple derrière l’écran, le reste au meuble : quatre prises pour quatre appareils', () => {
    const { r } = banc('04');
    const tele = r.fixtures.filter((f) => r.pour.get(f.id) === 'Télévision');
    expect(tele.filter((f) => f.height > 0.8).map((f) => f.kind)).toEqual(['prise']);
    expect(tele.reduce((n, f) => n + socketsOf(f.kind), 0)).toBe(4);
  });
});
