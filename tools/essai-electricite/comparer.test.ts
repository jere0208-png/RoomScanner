// ESSAI SEULEMENT, jamais fusionné. Tourne sur le code NEUF : ouvre les plans de `monter` comme des plans d'avant, et compare chaque repère.
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import { appendFileSync, readFileSync } from 'fs';
import { circuitMarks, pointMarks, schemaRows, differentielMarks } from '../src/geometry/schema';
import { listeDuLogement } from '../src/geometry/listedulogement';
import { useScanStore } from '../src/store/scanStore';
type Circuit = { marque: string; nom: string; nature: string; points: string[]; sous?: string };
type Logement = { plan: Record<string, unknown>; circuits: Circuit[]; differentiels: string[]; appareils: [string, string][] };
const plans = JSON.parse(readFileSync(process.env.PLANS!, 'utf8')) as Record<string, Logement>;
const dire = (x: string) => appendFileSync(process.env.RAPPORT!, x + '\n');
const st = () => useScanStore.getState();
const lire = () => {
  const s = st();
  const { liste } = listeDuLogement(s.walls, s.rooms, s.fixtures, s.ceiling, s.openings, s.objects, s.reperes);
  const m = circuitMarks(liste.circuits);
  const sous = new Map(schemaRows(liste.circuits, liste.differentials, s.fixtures, s.ceiling).map((r) => [r.mark, r.under]));
  return {
    circuits: liste.circuits.map((c): Circuit => ({ marque: m.get(c.id)!, nom: c.label, nature: c.nature, points: [...c.fixtureIds, ...(c.ceilingIds ?? [])], sous: sous.get(m.get(c.id)!) })),
    differentiels: liste.differentials.map((d, i) => `${differentielMarks(liste.differentials)[i]} ${d.type} ${d.rating} A`),
    appareils: new Map(pointMarks(liste.circuits)),
  };
};
it.each(Object.keys(plans))('%s', (nom) => {
  const vieux = plans[nom];
  st().reset();
  useScanStore.setState({ saves: [{ id: 'x', name: nom, createdAt: 1, updatedAt: 1, modelPath: null, ...vieux.plan } as never] });
  st().openSave('x');
  const neuf = lire();
  const s = st();
  const nomDe = (id: string) => { const f = s.fixtures.find((x) => x.id === id); const h = s.ceiling.find((x) => x.id === id); return f ? `${f.kind}${f.usage ? ' ' + f.usage : ''}` : h ? h.kind : id; };
  dire(`\n## ${nom} : ${vieux.circuits.length} circuits avant, ${neuf.circuits.length} maintenant ; ${vieux.appareils.length} appareils repérés avant ; à enregistrer : ${s.dirty}`);
  for (const c of vieux.circuits) {
    const la = neuf.circuits.find((x) => x.marque === c.marque);
    const pareil = la && la.nom === c.nom && la.sous === c.sous && JSON.stringify([...la.points].sort()) === JSON.stringify([...c.points].sort());
    dire(`${pareil ? '   ' : ' ! '}${c.marque} ${c.nom} [${c.points.length}] sous ${c.sous ?? '-'}${pareil ? '' : `   -> ${la ? `${la.nom} [${la.points.length}] sous ${la.sous ?? '-'}` : 'ABSENT'}`}`);
  }
  for (const c of neuf.circuits.filter((x) => !vieux.circuits.some((y) => y.marque === x.marque))) dire(` + ${c.marque} ${c.nom} [${c.points.length}] sous ${c.sous ?? '-'}`);
  dire(`   différentiels avant : ${vieux.differentiels.join(', ')}\n   maintenant          : ${neuf.differentiels.join(', ')}`);
  const bouges = vieux.appareils.filter(([id, m]) => neuf.appareils.get(id) !== m);
  dire(`   appareils dont le repère change : ${bouges.length}${bouges.map(([id, m]) => `\n      ${nomDe(id)} : ${m} -> ${neuf.appareils.get(id) ?? 'aucun'}`).join('')}`);
  // Puis un lave-vaisselle de plus, et le premier circuit retiré : les autres ne bougent pas.
  const mur = s.fixtures[0];
  s.poserDAuto([{ ...mur, id: 'neuf-lv', kind: 'prise20', usage: 'LV', commands: undefined } as never], []);
  st().retenirLesReperes();
  const apres = lire();
  expect([...neuf.appareils].filter(([id, m]) => apres.appareils.get(id) !== m)).toEqual([]);
  dire(`   un lave-vaisselle ajouté : ${apres.appareils.get('neuf-lv')} ; les ${neuf.appareils.size} autres repères ne bougent pas`);
  // La même chose sur l'ancien ordre, sans repères gardés : ce que faisait l'app.
  const { liste } = listeDuLogement(st().walls, st().rooms, st().fixtures, st().ceiling, st().openings, st().objects, null);
  const sans = pointMarks(liste.circuits);
  dire(`   sans les garder, ${[...neuf.appareils].filter(([id, m]) => sans.get(id) !== m).length} repères auraient glissé`);
});
