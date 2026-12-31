/**
 * UNE GRANDE « PORTE » JAMAIS OUVERTE — placard, ou vitrage ? RoomPlan dit la
 * même chose des deux. Relevé du patron : son dressing, fermé, sortait en baie
 * vitrée. Les façades pleines qu'on doit reconnaître, et tout ce qui bouche une
 * vitre et n'en est pas une. Les cotes sont les nôtres, aucune n'est relevée.
 */
import type { CelluleDeMur } from '../../src/geometry/retours';
import { filmerLeMur, type ReglagesDuMur, type SceneDeMur } from './scenesDesMurs';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

/** Des panneaux pleins : au nu du mur, un peu en retrait, ou l'un des deux en miroir. */
export const PLEINES = ['auNu', 'enRetrait', 'unMiroir'] as const;
/** Ce qui n'en est pas une. `store` : dans le tableau ; `storeDevant` : pendu au mur, plus large que la baie. */
export const VITREES = ['vitre', 'vitreQuiRenvoie', 'volet', 'store', 'storeDevant', 'rideaux', 'voilage', 'demiRideau', 'deuxMiroirs'] as const;
export type BaieFermee = (typeof PLEINES)[number] | (typeof VITREES)[number];

export interface SceneDeBaie extends SceneDeMur { porte: { de: number; a: number; haut: number } }

export function tirerLaBaie(quoi: BaieFermee, h: Hasard): SceneDeBaie {
  const large = h.entre(1.6, 2.2);
  const L = large + h.entre(0.8, 2);
  const H = h.entre(2.45, 2.7);
  const haut = h.entre(2.03, 2.25);
  const de = h.entre(0.3, L - large - 0.3);
  const a = de + large;
  const s: SceneDeBaie = {
    famille: 'baie', L, H, boites: [], tissus: [], tuyaux: [], porte: { de, a, haut },
    cadre: { dw: h.bruit(0.01), angle: h.bruit(0.004), d0: h.bruit(0.01), d1: h.bruit(0.01) },
  };
  const boite = (u0: number, u1: number, v0: number, v1: number, w0: number, w1: number) => s.boites.push({ u: [u0, u1], v: [v0, v1], w: [w0, w1] });
  /** Le mur percé sur `fond` ; son linteau reste. */
  const percer = (fond: number) => {
    s.creux = { u: [de, a], v: [0, H], w: [-fond, 0] };
    boite(de, a, haut, H, -fond, 0);
  };
  const vitre = (renvoie = 0) => { s.vitre = [de, a]; s.vitreEntre = [0.05, haut]; s.renvoie = renvoie; };
  switch (quoi) {
    case 'auNu':
    case 'enRetrait':
    case 'unMiroir': {
      percer(0.6);
      const [croise, sort, epais] = [h.entre(0.03, 0.06), h.entre(0.03, 0.05), h.entre(0.016, 0.028)];
      const nu = quoi === 'enRetrait' ? h.entre(-0.03, -0.01) : h.entre(-0.01, 0.015);
      const p = (large + croise) / 2;
      const g = h.nu() < 0.5;
      const miroir = h.nu() < 0.5;
      for (const k of [0, 1]) {
        const w = (k === 0) === g ? nu : nu - epais - sort;
        const u0 = k ? a - p : de;
        // Le miroir ne rend rien d'ici : ce qu'on y voit est la pièce, loin derrière.
        if (quoi !== 'unMiroir' || (k === 0) === miroir) boite(u0, u0 + p, 0.01, haut, w - epais, w);
      }
      if (quoi === 'unMiroir') s.creux!.w[0] = -4;
      break;
    }
    case 'vitre': vitre(); break;
    case 'vitreQuiRenvoie': vitre(h.entre(0.1, 0.5)); break;
    case 'volet': percer(h.entre(0.12, 0.3)); break;
    case 'store': percer(h.entre(0.05, 0.14)); break;
    case 'storeDevant': vitre(); boite(Math.max(0.02, de - 0.08), Math.min(L - 0.02, a + 0.08), 0.03, Math.min(H - 0.02, haut + 0.12), h.entre(0.03, 0.06), 0.065); break;
    case 'rideaux':
    case 'demiRideau':
    case 'voilage': {
      vitre();
      const u1 = quoi === 'demiRideau' ? de + large * h.entre(0.45, 0.6) : Math.min(L - 0.05, a + 0.12);
      s.tissus.push({
        u: [Math.max(0.05, de - 0.12), u1], v: [0.02, Math.min(H - 0.02, haut + 0.1)], w: h.entre(0.07, 0.15),
        pli: quoi === 'voilage' ? h.entre(0.001, 0.006) : h.entre(0.015, 0.035), onde: h.entre(30, 60),
      });
      break;
    }
    case 'deuxMiroirs': vitre(); break;
  }
  return s;
}

export const filmerLaBaie = (s: SceneDeBaie, h: Hasard, r: ReglagesDuMur = {}): CelluleDeMur[] => filmerLeMur(s, h, r);
