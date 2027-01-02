/**
 * UN MEUBLE AJOUTÉ RESTE DANS LA PIÈCE QU'ON REGARDE — novice : « Canapé en U »
 * dans un studio meublé tombait dans la salle d'eau, à cheval sur la façade, et
 * l'app disait « posé : Studio » ; le billard se posait sur le canapé. Posé ou
 * copié, il tient dans sa pièce, hors des murs et des autres meubles ; sinon il
 * n'est pas posé, et une phrase le dit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
import { useScanStore } from '../src/store/scanStore';
import { insidePoly, meublesQuiSeChevauchent, pointOnSeg, roomParts } from '../src/geometry/floorplan';
import { coinsDuMeuble } from '../src/geometry/regle';
import { catalogItem, type CatalogItem } from '../src/geometry/catalogue';
import { useAstuce } from '../src/ui/astuce';
import { PRETS } from '../tools/epreuves/plansReleves';
import type { ObjectData } from 'react-native-room-scan';

const st = () => useScanStore.getState();
/** De tout : ce qui est trop grand partout, ce qui s'adosse, ce qui va au large, au mur, sur un meuble, par terre. */
const MEUBLES = `canapePanoramique canapeAngle canape3 canape2 fauteuil lit160 lit90 litBebe billard piscine voiture
  tableRepas tableRonde tableExtensible tableBasse chaiseCoque armoire buffet biblio bureau160 baignoire douche wc
  frigo evier ll colonneFour ilot piano tapis tv etagereCremaillere radiateur planteHaute velo`
  .split(/\s+/)
  .map((k) => catalogItem(k))
  .filter((x): x is CatalogItem => !!x);
const RIDEAU = /^(rideaux|voilage|store)/;
const TAPIS = /^tapis/;

const plat = (o: ObjectData) => ({
  id: o.id,
  cx: o.transform[12],
  cz: o.transform[14],
  width: o.width,
  depth: o.depth,
  yaw: Math.atan2(o.transform[2], o.transform[0]),
  y0: o.transform[13] - o.height / 2,
  y1: o.transform[13] + o.height / 2,
  category: o.category,
});

/** Ce qui ne va pas dans la pose de `id`, en clair. */
function fautes(id: string, roomId: string): string[] {
  const o = st().objects.find((x) => x.id === id)!;
  const out: string[] = [];
  if (o.roomId !== roomId) out.push('dans une autre pièce');
  const part = roomParts(st().walls, st().rooms).find((p) => p.roomId === roomId)!;
  const nu = part.surface!.nu ?? part.surface!.pts;
  const hors = Math.max(
    ...coinsDuMeuble(o).map((p) => (insidePoly(p, nu) ? 0 : Math.min(...nu.map((a, i) => pointOnSeg(p, a, nu[(i + 1) % nu.length]).dist)))),
  );
  if (hors > 0.025) out.push(`hors de ${hors.toFixed(2)} m`);
  if (!RIDEAU.test(o.modele ?? '') && !TAPIS.test(o.modele ?? '')) {
    const autres = st().objects.filter((x) => !TAPIS.test(x.modele ?? '') && !RIDEAU.test(x.modele ?? ''));
    for (const paire of meublesQuiSeChevauchent(autres.map(plat), 0.025)) {
      if (!paire.includes(id)) continue;
      const autre = st().objects.find((x) => x.id === paire.find((i) => i !== id))!;
      // Sous la table, une chaise est rangée, dans un sens comme dans l'autre.
      if ([o.category, autre.category].sort().join() === 'chair,table') continue;
      out.push(`sur ${autre.modele ?? autre.category}`);
    }
  }
  return out;
}

const remettre = (base: ReturnType<typeof st>) => {
  useScanStore.setState({ walls: base.walls, objects: base.objects, rooms: base.rooms, fixtures: base.fixtures, openings: base.openings });
  useAstuce.setState({ courante: null, file: [] });
};
const mot = () => useAstuce.getState().courante?.texte ?? '';
const REFUS = /(Trop grand pour cette pièce|trop grand pour cette pièce|lus la place dans cette pièce)\.$/;

describe.each(['dessiné', 'exemple', 'Studio', 'T2', 'T3'])('%s', (plan) => {
  it.each([['posé', true], ['lâché au doigt', false]] as const)('%s : dans sa pièce, ou pas du tout et c’est dit', (_, degage) => {
    PRETS[plan]();
    const base = st();
    const mal: string[] = [];
    for (const part of roomParts(base.walls, base.rooms).filter((p) => p.surface)) {
      for (const item of MEUBLES) {
        remettre(base);
        const points = st().canUndo;
        const id = st().addObject(item, part.labelAt.x, part.labelAt.z, degage, () => true);
        const ou = `${base.rooms.find((r) => r.id === part.roomId)!.name} ${item.key}`;
        if (id) mal.push(...fautes(id, part.roomId!).map((f) => `${ou} : ${f}`));
        else {
          // Rien n'a bougé, et c'est dit.
          if (st().objects !== base.objects && st().objects.length !== base.objects.length) mal.push(`${ou} : refusé, mais posé`);
          if (!REFUS.test(mot())) mal.push(`${ou} : refusé sans un mot (« ${mot()} »)`);
          if (!points && st().canUndo) mal.push(`${ou} : un « Annuler » pour rien`);
        }
      }
    }
    expect(mal).toEqual([]);
  });

  it('copié : à côté, ailleurs dans sa pièce, ou pas du tout', () => {
    PRETS[plan]();
    for (const part of roomParts(st().walls, st().rooms).filter((p) => p.surface)) {
      for (const k of ['lit160', 'canape3', 'armoire', 'tableRepas']) st().addObject(catalogItem(k)!, part.labelAt.x, part.labelAt.z, true, () => true);
    }
    const base = st();
    const mal: string[] = [];
    for (const o of base.objects) {
      if (!o.roomId || o.transform[13] - o.height / 2 > base.walls[0].yCenter! - base.walls[0].height / 2 + 0.05) continue;
      remettre(base);
      // Ce qui était déjà mal posé dans le plan de départ n'est pas de la copie.
      if (fautes(o.id, o.roomId).length > 0) continue;
      // Trois de suite : la pièce se remplit.
      for (let i = 0; i < 3; i++) {
        const id = st().dupliquerMeuble(o.id, () => true);
        if (!id) break;
        // Plus de place ici : la pièce voisine qui le reçoit, à la même exigence.
        mal.push(...fautes(id, st().objects.find((x) => x.id === id)!.roomId!).map((f) => `${o.modele ?? o.category} n° ${i + 2} : ${f}`));
      }
    }
    expect(mal).toEqual([]);
  });
});

it('trop grand même la pièce vide, ou seulement plus la place : ce n’est pas le même mot', () => {
  st().reset();
  st().commencerAuClavier();
  st().addRoomBox(2.2, 2.2, 'Bureau');
  const ici = () => roomParts(st().walls, st().rooms)[0].labelAt;
  expect(st().addObject(catalogItem('voiture')!, ici().x, ici().z, true)).toBe('');
  expect(mot()).toBe('Trop grand pour cette pièce.');
  expect(st().addObject(catalogItem('lit160')!, ici().x, ici().z, true)).not.toBe('');
  expect(st().addObject(catalogItem('babyfoot')!, ici().x, ici().z, true)).toBe('');
  expect(mot()).toMatch(/cette pièce\.$/);
  expect(st().objects).toHaveLength(1);
  // Un seul geste à défaire : le refus n'en est pas un.
  st().undo();
  expect(st().objects).toHaveLength(0);
});

