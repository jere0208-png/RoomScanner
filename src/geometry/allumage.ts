/**
 * CE QU'UNE PLAQUE ALLUME, GROUPE PAR GROUPE — un double allumage a deux touches, deux va-et-vient côte à côte ont
 * chacun leurs lampes. À l'écran la plaque ne fait que quelques pixels : le doigt ne choisit pas la touche. Il appuie,
 * et les groupes passent l'un après l'autre, puis ensemble, puis plus rien. Une seule touche : allumé, éteint.
 */
import type { CeilingFixture } from './ceiling';
import type { Fixture } from './electrical';

type Commande = Pick<Fixture, 'id' | 'kind' | 'commands'>;
type Allume = Pick<CeilingFixture, 'id' | 'commands' | 'touche'>;

/** Les lampes de la plaque, rangées par touche, dans l'ordre des touches. Une touche sans lampe ne compte pas. */
export function groupesDeLaPlaque(plaque: readonly Commande[], plafond: readonly Allume[], murs: readonly (Allume & Commande)[]): string[][] {
  const siennes = new Set(plaque.map((f) => f.id));
  const appareils = murs.filter((f) => !siennes.has(f.id));
  const groupes = plaque.flatMap((f) =>
    (f.kind === 'inter2' ? [1, 2] : [1]).map((touche) => {
      const suit = (x: Allume) => !!x.commands?.includes(f.id) && (f.kind !== 'inter2' || (x.touche ?? 1) === touche);
      // Le lien se noue dans les deux sens au plafond : écrit sur la commande, il vaut pour sa première touche.
      const lampes = plafond.filter((x) => suit(x) || (touche === 1 && !x.commands?.includes(f.id) && !!f.commands?.includes(x.id)));
      return [...lampes, ...appareils.filter(suit)].map((x) => x.id);
    }),
  );
  const vus = new Set<string>();
  return groupes.filter((g) => {
    const cle = [...g].sort().join('|');
    if (!g.length || vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}

/** Ce qui est allumé après un appui sur la plaque ; les lampes des autres commandes ne bougent pas. */
export function apresUnAppui(groupes: readonly string[][], allumees: ReadonlySet<string>): Set<string> {
  const toutes = [...new Set(groupes.flat())];
  const etapes = groupes.length > 1 ? [...groupes, toutes, []] : [toutes, []];
  const cle = (l: readonly string[]) => [...new Set(l)].sort().join('|');
  const ici = etapes.findIndex((e) => cle(e) === cle(toutes.filter((x) => allumees.has(x))));
  // Un état qu'aucune touche ne donne (la moitié d'un groupe, allumée d'ailleurs) : on allume tout.
  const suite = ici < 0 ? toutes : etapes[(ici + 1) % etapes.length];
  const apres = new Set([...allumees].filter((x) => !toutes.includes(x)));
  for (const x of suite) apres.add(x);
  return apres;
}
