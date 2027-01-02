/**
 * LES COFFRES DE VOLET ROULANT ET CE QUI LEUR RESSEMBLE, avec le bruit du vrai iPhone.
 *
 * Né du relevé du patron, le 02/01/2027 : un coffre de la largeur de sa porte-fenêtre
 * et un peu plus, des rideaux pendus DEVANT lui depuis le plafond, un mur que RoomPlan
 * avait mené 17 cm AU-DESSUS du plafond, une baie qu'il nommait « porte ». Aucune de
 * nos scènes n'avait ces quatre choses à la fois.
 *
 * Toutes les géométries sont inventées. Le bruit (`VRAI_BRUIT`) est réglé pour que
 * plafond, mur nu, face et dessous s'étalent comme sur ce relevé-là.
 */
import type { AutourDuMur } from '../../src/geometry/hautDesMurs';
import type { ReglagesDuMur, SceneDeMur } from './scenesDesMurs';
import { filmerHaut, type SceneDeHaut } from './scenesDesRetombees';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

export const COFFRES = [
  'rideaux devant, du plafond', 'débordant', 'court', 'pleine largeur', 'contre un angle', 'sur une fenêtre', 'sur une porte-fenêtre', 'sur une baie vitrée',
  'baie nommée « porte »', 'baie pas vue', 'rideaux dessous', 'tringle dessous', 'sous le plafond, mur entre les deux',
] as const;
export const PIEGES_DE_COFFRE = [
  'cantonnière de tissu', 'cantonnière rigide', 'rideaux seuls', 'voilage tendu', 'placard sur une porte', 'placard sur un passage large', 'placard sur une fenêtre', 'meuble haut à côté',
  'climatiseur sur une fenêtre', 'climatiseur à côté', 'poutre en travers', 'faux plafond', 'faux plafond large', 'hotte', 'store bateau', 'armoire jusqu’au plafond', 'mur nu', 'corniche', 'rampant',
] as const;
/** Un vrai volume sous le plafond, et pas de baie : la boîte est juste, même si ce n'est pas un coffre. */
export const VOLUMES_VRAIS = ['poutre le long du mur', 'retombée de plafond'] as const;
export type Cas = (typeof COFFRES)[number] | (typeof PIEGES_DE_COFFRE)[number] | (typeof VOLUMES_VRAIS)[number];

/** Le 02/01/2027, mesuré sur son relevé : voir `scan.md`. */
export const VRAI_BRUIT: ReglagesDuMur = { images: 44, passages: 4, flou: 2, bruitLent: 0.012, grain: 0.004, derive: 0.045, moyens: 0.25 };
export const FILMS: Record<string, ReglagesDuMur> = {
  'son bruit': VRAI_BRUIT,
  'plus net': { ...VRAI_BRUIT, flou: 1, derive: 0.015, bruitLent: 0.006 },
  'plus bruité': { ...VRAI_BRUIT, flou: 2.4, derive: 0.07, bruitLent: 0.018 },
  'de nuit': { ...VRAI_BRUIT, moyens: 0.6, flou: 2.2 },
  'peu regardé': { ...VRAI_BRUIT, images: 16, passages: 2, viseHaut: 1.9 },
};

export interface SceneDeCoffre extends Omit<SceneDeHaut, 'famille'> { famille: SceneDeHaut['famille']; cas: Cas; autour: (arret: number) => AutourDuMur }

/** `arret` : où RoomPlan finit le mur. `trop haut` : au-dessus du plafond, comme chez le patron. */
export type Arret = 'trop haut' | 'juste' | 'sous le coffre' | 'au hasard';
export const ARRETS: Arret[] = ['trop haut', 'juste', 'sous le coffre', 'au hasard'];

export function tirerCoffre(cas: Cas, h: Hasard, arret: Arret): SceneDeCoffre {
  const H = h.entre(2.4, 2.75);
  const large0 = cas === 'sur une fenêtre' ? h.entre(0.7, 1.4) : cas === 'sur une baie vitrée' || cas === 'placard sur un passage large' ? h.entre(1.7, 2.4) : cas === 'sur une porte-fenêtre' || cas === 'baie nommée « porte »' ? h.entre(0.85, 1.5) : h.entre(0.85, 1.8);
  const large = cas === 'placard sur une porte' ? h.entre(0.75, 0.95) : large0;
  const L = cas === 'placard sur une porte' ? h.entre(1.1, 3.2) : Math.max(large + 0.9, h.entre(2.4, 4.4));
  const u0 = h.entre(0.35, Math.max(0.36, L - large - 0.35));
  const fenetre: [number, number] = [u0, u0 + large];
  const mur: SceneDeMur = { famille: 'murNu', L, H, boites: [], tissus: [], tuyaux: [], cadre: { dw: h.bruit(0.012), angle: h.bruit(0.004), d0: h.bruit(0.01), d1: h.bruit(0.01) } };
  const boite = (u: [number, number], v: [number, number], w: [number, number]) => mur.boites.push({ u, v, w });
  const drap = (u: [number, number], haut: number, w: number, pli: number) => mur.tissus.push({ u: [Math.max(0.02, u[0]), Math.min(L - 0.02, u[1])], v: [0.03, haut], w, pli, onde: h.entre(35, 70) });
  /** Deux pans poussés de côté, ou un drap tiré une fois sur `fermes`. */
  const rideaux = (haut: number, w: number, fermes = 0.25, [g, d] = fenetre) => {
    if (h.nu() < fermes) drap([g - 0.2, d + 0.2], haut, w, h.entre(0.02, 0.04));
    else for (const a of [g - h.entre(0.05, 0.35), d - h.entre(0.05, 0.3)]) drap([a, a + h.entre(0.25, 0.45)], haut, w, h.entre(0.025, 0.05));
  };
  const s: SceneDeCoffre = { famille: 'nu', cas, mur, arret: H, plafond: H, autour: () => ({ baies: [], objets: [] }) };
  /** Le haut vrai de la baie ; `nommee` : ce que RoomPlan en dit, ou rien. */
  let baie: { haut: number; quoi: 'window' | 'door' | null } = { haut: 2.1, quoi: 'window' };
  const objets: { u: [number, number]; v: [number, number]; w: number; cuisine: boolean }[] = [];
  const vitre = (haut: number, bas = h.entre(0, 1)) => { mur.vitre = fenetre; mur.vitreEntre = [bas, haut]; baie.haut = haut; };
  // Un volet baissé, un voilage : derrière la vitre quelque chose rend parfois des points, en retrait.
  const fond = (bas: number) => { if (h.nu() < 0.5) { mur.vitre = undefined; mur.creux = { u: fenetre, v: [0, bas], w: [-h.entre(0.04, 0.12), 0] }; } };
  let bas = H;
  if ((COFFRES as readonly string[]).includes(cas)) {
    const avance = h.entre(0.14, 0.32);
    bas = Math.min(H - 0.16, Math.max(H - 0.5, cas === 'sous le plafond, mur entre les deux' ? H - h.entre(0.3, 0.5) : H - h.entre(0.17, 0.48)));
    let [de, a] = [Math.max(0.12, u0 - h.entre(0.1, 0.5)), Math.min(L - 0.12, u0 + large + h.entre(0.1, 0.5))];
    if (cas === 'court' || cas === 'sous le plafond, mur entre les deux') [de, a] = [u0 - h.entre(0, 0.06), u0 + large + h.entre(0, 0.06)];
    if (cas === 'pleine largeur') [de, a] = [0, L];
    if (cas === 'contre un angle') { if (h.nu() < 0.5) de = 0; else a = L; }
    const dessus = cas === 'sous le plafond, mur entre les deux' ? bas + h.entre(0.17, Math.min(0.28, H - bas - 0.08)) : 3;
    boite([de === 0 ? -1 : de, a === L ? L + 1 : a], [bas, dessus], [-0.3, avance]);
    vitre(bas - h.entre(0, 0.04), cas === 'sur une fenêtre' ? h.entre(0.8, 1.1) : 0);
    fond(bas);
    if (cas === 'rideaux devant, du plafond') rideaux(H - h.entre(0, 0.03), avance + h.entre(0.06, 0.18), 0);
    else if (cas === 'rideaux dessous') rideaux(bas - h.entre(0.01, 0.05), h.entre(0.05, avance - 0.04), 0.4);
    else if (cas === 'tringle dessous') { const w = h.entre(0.06, avance + 0.05); const y = bas - h.entre(0.04, 0.1); boite([de + 0.05, a - 0.05], [y - 0.014, y + 0.014], [w - 0.014, w + 0.014]); rideaux(y, w, 0.2); }
    else if (h.nu() < 0.35) rideaux(bas - 0.03, h.entre(0.05, 0.14));
    if (cas === 'baie pas vue') baie = { ...baie, quoi: null };
    if (cas === 'baie nommée « porte »' || (cas === 'rideaux devant, du plafond' && h.nu() < 0.5)) baie = { ...baie, quoi: 'door' };
    s.vrai = { de, a, avance, bas };
    s.famille = 'debordant';
  } else switch (cas) {
    case 'cantonnière de tissu': case 'cantonnière rigide': {
      bas = H - h.entre(0.15, 0.35);
      const [a, t] = [h.entre(0.1, 0.24), h.nu() < 0.5 ? 0 : h.entre(0.02, 0.2)];
      const [g, d] = [Math.max(0.03, u0 - h.entre(0.05, 0.35)), Math.min(L - 0.03, u0 + large + h.entre(0.05, 0.35))];
      vitre(h.nu() < 0.5 ? bas + h.entre(-0.02, 0.05) : 2.1);
      if (cas === 'cantonnière de tissu') mur.tissus.push({ u: [g, d], v: [bas, H - t], w: a, pli: h.entre(0.003, 0.025), onde: h.entre(25, 55) });
      else {
        boite([g, d], [bas, H - t], [a - 0.018, a]);
        boite([g, d], [H - t - 0.018, H - t], [0, a]);
        for (const x of [g, d - 0.018]) boite([x, x + 0.018], [bas, H - t], [0, a]);
      }
      rideaux(bas + 0.06, a * 0.5, 0.35);
      break;
    }
    case 'rideaux seuls': vitre(2.15); rideaux(H - h.entre(0, 0.05), h.entre(0.07, 0.3), 0.5); break;
    case 'voilage tendu': vitre(2.15); drap([0.03, L - 0.03], H - h.entre(0, 0.04), h.entre(0.07, 0.2), h.entre(0, 0.006)); break;
    case 'placard sur une porte': case 'placard sur un passage large': {
      bas = H - h.entre(0.25, 0.5);
      baie = { haut: Math.min(bas - 0.01, 2.1), quoi: 'door' };
      mur.creux = { u: fenetre, v: [0, baie.haut], w: [-h.entre(1, 2), 0] };
      const mur2mur = h.nu() < 0.5;
      boite([mur2mur ? -1 : u0 - 0.1, mur2mur ? L + 1 : u0 + large + 0.1], [bas, H - h.entre(0, 0.03)], [0, h.entre(0.3, 0.6)]);
      break;
    }
    case 'placard sur une fenêtre': { bas = H - h.entre(0.35, 0.6); vitre(Math.min(bas - 0.02, 2.1), 1); const a = h.entre(0.33, 0.6); boite([Math.max(0, u0 - h.entre(0, 0.6)), Math.min(L, u0 + large + h.entre(0, 0.6))], [bas, H - h.entre(0, 0.04)], [0, a]); boite([0, L], [-0.1, 0.9], [0, 0.6]); objets.push({ u: [u0, u0 + 0.6], v: [0.7, 0.95], w: 0.55, cuisine: true }); break; }
    case 'meuble haut à côté': { bas = H - h.entre(0.4, 0.9); mur.vitre = undefined; baie = { haut: 2.1, quoi: null }; const l = h.entre(1.2, L - 0.3); const x = h.entre(0, L - l); boite([x, x + l], [bas, H - h.entre(0, 0.03)], [0, h.entre(0.3, 0.6)]); break; }
    case 'climatiseur sur une fenêtre': case 'climatiseur à côté': {
      const l = h.entre(0.75, 1); const t = h.entre(0.04, 0.15); const haut = h.entre(0.27, 0.32); bas = H - t - haut;
      vitre(Math.min(2.1, bas - 0.03));
      const x = cas === 'climatiseur à côté' ? Math.max(0.05, Math.min(L - l - 0.05, h.nu() < 0.5 ? u0 - l * 0.8 : u0 + large - l * 0.2)) : Math.max(0.05, Math.min(L - l - 0.05, u0 + large / 2 - l / 2 + h.entre(-0.1, 0.1)));
      boite([x, x + l], [bas, bas + haut], [0, h.entre(0.18, 0.25)]);
      break;
    }
    case 'poutre en travers': { const x = h.entre(0.5, L - 0.8); vitre(2.1); bas = H - h.entre(0.15, 0.3); boite([x, x + h.entre(0.15, 0.3)], [bas, 3], [-0.3, 5]); break; }
    case 'faux plafond': vitre(2.15); break;
    case 'faux plafond large': { bas = H - h.entre(0.12, 0.3); vitre(Math.min(2.1, bas - 0.05)); boite([-1, L + 1], [bas, 3], [-0.3, h.entre(0.85, 1.4)]); s.plafond = bas; break; }
    case 'hotte': { const l = h.entre(0.6, 0.9); const x = h.entre(0.2, L - l - 0.2); bas = h.entre(1.55, 1.75); baie = { haut: 2.1, quoi: null }; boite([x, x + l], [bas, bas + h.entre(0.06, 0.4)], [0, h.entre(0.3, 0.5)]); boite([x + l / 2 - 0.13, x + l / 2 + 0.13], [bas, 3], [0, 0.26]); boite([0, L], [-0.1, 0.9], [0, 0.6]); objets.push({ u: [x, x + l], v: [0, 0.9], w: 0.6, cuisine: true }); break; }
    case 'store bateau': { const haut = h.entre(2.05, 2.25); vitre(haut); bas = haut - h.entre(0, 0.06); mur.tissus.push({ u: [u0 - 0.05, u0 + large + 0.05], v: [bas, haut + h.entre(0.12, 0.25)], w: h.entre(0.05, 0.1), pli: h.entre(0.003, 0.012), onde: 9 }); break; }
    case 'armoire jusqu’au plafond': { mur.vitre = undefined; baie = { haut: 2.1, quoi: null }; const l = h.entre(1, L - 0.4); boite([0, l], [-0.1, 3], [-0.3, h.entre(0.45, 0.65)]); bas = 0; break; }
    case 'mur nu': vitre(2.15); break;
    case 'corniche': vitre(2.1); boite([-1, L + 1], [H - h.entre(0.05, 0.1), 3], [-0.3, h.entre(0.04, 0.1)]); break;
    case 'rampant': { const depuis = H - h.entre(0.25, 0.6); s.pente = { depuis, sur: (H - depuis) / Math.tan(h.entre(20, 48) * (Math.PI / 180)) }; vitre(depuis - 0.1, 0.9); bas = depuis; delete s.plafond; break; }
    case 'poutre le long du mur': case 'retombée de plafond': {
      bas = H - h.entre(0.15, 0.35);
      const avance = cas === 'retombée de plafond' ? h.entre(0.35, 0.6) : h.entre(0.12, 0.28);
      baie = { haut: 2.1, quoi: null };
      boite([-1, L + 1], [bas, 3], [-0.3, avance]);
      s.vrai = { de: 0, a: L, avance, bas };
      break;
    }
  }
  s.arret = arret === 'trop haut' ? H + h.entre(0.08, 0.3) : arret === 'juste' ? H + h.bruit(0.015) : arret === 'sous le coffre' && bas > 1.9 ? bas + h.entre(-0.02, 0.1) : H - h.entre(0.1, 0.5);
  if (cas === 'rampant') s.arret = bas + h.bruit(0.015);
  const { haut, quoi } = baie;
  const juste = h.bruit(0.02);
  s.autour = (v) => ({
    baies: quoi === 'window' ? [fenetre] : [], portes: quoi === 'door' ? [fenetre] : [], ouvertures: quoi ? [{ u: fenetre, haut: haut + juste - v, fenetre: quoi === 'window' }] : [],
    objets: objets.map((o) => ({ ...o, v: [o.v[0] - v, o.v[1] - v] as [number, number] })),
  });
  return s;
}

/** Filmé, et ce que RoomPlan met autour. `bave` : rien, l'iPhone du patron n'a pas pu la mesurer. */
export function filmerCoffre(s: SceneDeCoffre, h: Hasard, reglages: ReglagesDuMur) {
  return { d: { ...filmerHaut(s, h, reglages), bave: undefined }, autour: s.autour(s.arret) };
}
