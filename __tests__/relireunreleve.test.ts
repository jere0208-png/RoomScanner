/** Un scan envoyé se relit au banc : même lecteur, mêmes cotes que sur l'iPhone. */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined),
}));
import { relire, reperes } from '../tools/epreuves/relire';
import { filmerLeMur, plier, tirerMur } from '../tools/epreuves/scenesDesMurs';
import { hasard } from '../tools/epreuves/scenesDuScan';

if (process.env.RELEVE) {
  it('le relevé envoyé', () => {
    const fs = require('fs');
    fs.writeFileSync(process.env.TABLEAU ?? '/dev/stdout', [...relire(fs.readFileSync(process.env.RELEVE, 'utf8')), `en l’air aux bords, au banc : ${reperes()}`, ''].join('\n'));
  });
}

it('une gaine de 40 cm, avancée de 15, revient à ses cotes', () => {
  const h = hasard(43);
  const s = tirerMur('murNu', h);
  s.L = 4;
  s.boites.push({ u: [1.5, 1.9], v: [0, s.H], w: [0, 0.15] });
  const devants = [{ id: 'm', longueur: 4, hauteur: s.H, cote: 1, cases: plier(filmerLeMur(s, h)), baies: [], meubles: [] }];
  const lignes = relire(JSON.stringify({ releve: { surfaces: [], objects: [] }, points: { devants } }));
  const [, de, a, avance] = lignes.join('\n').match(/LU saillie : de ([\d,]+) cm à ([\d,]+) cm, avance ([\d,]+) cm/)!.map((x) => parseFloat(x.replace(',', '.')));
  expect(Math.abs(a - de - 40)).toBeLessThan(3);
  expect(Math.abs(avance - 15)).toBeLessThan(2);
  expect(lignes[1]).toContain('en l’air aux bords');
});

it('un relevé d’avant dit qu’il n’a pas ses points', () => {
  expect(relire(JSON.stringify({ releve: {} }))[0]).toContain('Pas de points');
});
