import { parTranches, type ParEtapes } from '../src/geometry/parEtapes';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

/** Dix étapes de cinq millisecondes. */
function monter(o: { peut?: () => boolean; presse?: () => boolean; erreur?: boolean } = {}) {
  const vu = { etapes: 0, fini: [] as string[], rate: 0 };
  const calcul = function* (): ParEtapes<string> {
    for (let i = 0; i < 10; i++) {
      jest.setSystemTime(Date.now() + 5);
      vu.etapes++;
      if (o.erreur && i === 3) throw new Error('non');
      yield;
    }
    return 'fait';
  };
  const arreter = parTranches(calcul(), { peut: o.peut ?? (() => true), presse: o.presse ?? (() => false), fini: (v) => vu.fini.push(v), rate: () => { vu.rate++; } });
  return { vu, arreter };
}

it('rend la main au bout de huit millisecondes, et finit', () => {
  const { vu } = monter();
  jest.advanceTimersToNextTimer();
  expect(vu.etapes).toBe(2);
  jest.runAllTimers();
  expect(vu).toEqual({ etapes: 10, fini: ['fait'], rate: 0 });
});

it('se suspend là où il en est, et reprend sans rien refaire', () => {
  let peut = true;
  const { vu } = monter({ peut: () => peut });
  jest.advanceTimersToNextTimer();
  peut = false;
  jest.advanceTimersByTime(5000);
  expect(vu.etapes).toBe(2);
  peut = true;
  jest.runAllTimers();
  expect(vu).toEqual({ etapes: 10, fini: ['fait'], rate: 0 });
});

it('pressé, il n’attend plus personne', () => {
  const { vu } = monter({ peut: () => false, presse: () => true });
  jest.runAllTimers();
  expect(vu.fini).toEqual(['fait']);
});

it('abandonné, il ne fait plus rien ; en erreur, il le dit une fois', () => {
  const a = monter();
  jest.advanceTimersToNextTimer();
  a.arreter();
  jest.runAllTimers();
  expect(a.vu).toEqual({ etapes: 2, fini: [], rate: 0 });
  const b = monter({ erreur: true });
  jest.runAllTimers();
  expect(b.vu).toEqual({ etapes: 4, fini: [], rate: 1 });
});
