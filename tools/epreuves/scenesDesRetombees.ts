/**
 * LE HAUT D'UN MUR ENTIER — le banc né du relevé du patron, le 31/12/2026.
 *
 * Son coffre court sur tout le mur, du plafond jusqu'au-dessus de la tringle.
 * RoomPlan arrête le mur dessous. Nos scènes n'avaient que des coffres de la
 * largeur de la fenêtre : elles décrivaient notre lecteur, pas les logements.
 *
 * Ici un mur, son plafond, ce qui pend devant, et la hauteur OÙ ROOMPLAN S'ARRÊTE,
 * vraie ou fausse. Filmé par `camera.ts`, rangé comme `auDessus`
 * (`RoomScanAbords.swift`) : `u` depuis le bout `−x`, `v` depuis le haut du mur
 * de RoomPlan, `w` vers la pièce.
 */
import type { AutourDuMur } from '../../src/geometry/hautDesMurs';
import type { DessusDeMur } from 'react-native-room-scan';
import { filmer, retenir, type Prise, type V3 } from './camera';
import { toucher, type ReglagesDuMur, type SceneDeMur } from './scenesDesMurs';
import type { hasard } from './scenesDuScan';

type Hasard = ReturnType<typeof hasard>;

/** Un volume plein, du plafond jusqu'en bas de lui : à poser. */
export type Volume = 'murAMur' | 'murAMurRideaux' | 'debordant' | 'enAngle' | 'aMiMur' | 'poutre' | 'caissonnage' | 'arreteTropHaut';
/** Rien à poser. `monte` : le mur va au plafond ; `pente` et `bas` : il ne bouge pas. */
export type Sans =
  | 'nu' | 'rideauAuPlafond' | 'voilageTendu' | 'cantonniere' | 'cantonniereRigide' | 'bandeauMurAMur' | 'lameMince' | 'corniche' | 'climatiseur' | 'meubleHaut' | 'cuisine' | 'placardToit'
  | 'poutreEnTravers' | 'rampant' | 'rampantDoux' | 'petitRampant' | 'fauxPlafond' | 'fauxPlafondLarge' | 'ilot'
  /** Une cloison voulue basse : rien au-dessus d'elle, la pièce continue derrière. Hors de `SANS` : on n'y cherche pas un coffre, on y juge la hauteur du mur. */
  | 'cloisonBasse';
export const VOLUMES: Volume[] = ['murAMur', 'murAMurRideaux', 'debordant', 'enAngle', 'aMiMur', 'poutre', 'caissonnage', 'arreteTropHaut'];
export const SANS: Sans[] = [
  'nu', 'rideauAuPlafond', 'voilageTendu', 'cantonniere', 'cantonniereRigide', 'bandeauMurAMur', 'lameMince', 'corniche', 'climatiseur', 'meubleHaut', 'cuisine', 'placardToit',
  'poutreEnTravers', 'rampant', 'rampantDoux', 'petitRampant', 'fauxPlafond', 'fauxPlafondLarge', 'ilot',
];

export interface SceneDeHaut {
  famille: Volume | Sans;
  mur: SceneDeMur;
  /** Le haut que RoomPlan donne au mur (m). */
  arret: number;
  /** Le rampant : du haut du mur bas au plafond, sur cette avancée. */
  pente?: { depuis: number; sur: number };
  /** Le plafond vrai au droit du mur (m) ; absent sous un rampant. */
  plafond?: number;
  vrai?: { de: number; a: number; avance: number; bas: number };
  /** Au-dessus de l'arrêt, le mur est ouvert : ce que la pièce a encore de profondeur derrière lui (m). */
  ouvert?: number;
  /** Les meubles que RoomPlan déclare contre ce mur, comme `autourDuMur` les rend. */
  objets?: AutourDuMur['objets'];
}

/** Ce que l'app sait autour du mur : sa fenêtre, ses meubles déclarés. */
export const autourDeLaScene = (s: SceneDeHaut): AutourDuMur => ({ baies: [s.mur.vitre, s.mur.creux?.u].filter((u): u is [number, number] => !!u), objets: s.objets ?? [] });

/** `monte` : RoomPlan a mené le mur jusqu'au plafond, sans voir ce qui en descend. Aucun relevé ne dit lequel des deux il fait. */
export function tirerHaut(famille: Volume | Sans, h: Hasard, monte = false): SceneDeHaut {
  const L = h.entre(2.4, 4.8);
  const H = h.entre(2.4, 2.75);
  const mur: SceneDeMur = {
    famille: 'murNu', L, H, boites: [], tissus: [], tuyaux: [],
    cadre: { dw: h.bruit(0.01), angle: h.bruit(0.004), d0: h.bruit(0.01), d1: h.bruit(0.01) },
  };
  const large = h.entre(1, Math.min(2.2, L - 0.8));
  const u0 = h.entre(0.4, L - large - 0.4);
  const fenetre: [number, number] = [u0, u0 + large];
  const boite = (u: [number, number], v: [number, number], w: [number, number]) => mur.boites.push({ u, v, w });
  const drap = (u: [number, number], haut: number, w: number, pli: number) =>
    mur.tissus.push({ u: [Math.max(0.02, u[0]), Math.min(L - 0.02, u[1])], v: [0.03, haut], w, pli, onde: h.entre(35, 70) });
  /** Des rideaux ouverts, ou fermés une fois sur trois. */
  const rideaux = (haut: number, w: number) => {
    if (h.nu() < 0.33) drap([u0 - 0.25, u0 + large + 0.25], haut, w, h.entre(0.02, 0.035));
    else for (const a of [u0 - 0.35, u0 + large - 0.05]) drap([a, a + 0.4], haut, w, h.entre(0.03, 0.05));
  };
  const vitre = (haut: number) => { mur.vitre = fenetre; mur.vitreEntre = [h.entre(0, 1), haut]; };
  /** RoomPlan s'arrête sous le volume, à deux centimètres près ; ou n'importe où, quand rien ne l'explique. */
  const arret = (v: number) => v + h.bruit(0.015);
  const auHasard = () => H - h.entre(0.1, 0.55);
  const s: SceneDeHaut = { famille, mur, arret: H, plafond: H };
  switch (famille) {
    case 'murAMur': case 'murAMurRideaux': case 'enAngle': case 'poutre': {
      const [haut, avance] = [famille === 'poutre' ? h.entre(0.15, 0.3) : h.entre(0.15, 0.5), famille === 'poutre' ? h.entre(0.08, 0.25) : h.entre(0.12, 0.45)];
      const bas = H - haut;
      boite([-1, L + 1], [bas, 3], [-0.3, avance]);
      // Le coffre tourne et court aussi sur le mur d'à côté.
      if (famille === 'enAngle') boite([L - h.entre(0.15, 0.35), L + 1], [bas, 3], [-0.3, 5]);
      vitre(bas - h.entre(0, 0.12));
      // La tringle est sous le coffre, ou juste devant lui.
      if (famille === 'murAMurRideaux') rideaux(bas - h.entre(0.02, 0.1), h.nu() < 0.7 ? h.entre(0.06, 0.16) : avance + h.entre(0.02, 0.08));
      s.arret = arret(bas);
      s.vrai = { de: 0, a: L, avance, bas };
      break;
    }
    /*
      LE PREMIER VRAI RELEVÉ D'UN COFFRE MANQUÉ. RoomPlan n'a pas arrêté le mur sous
      le coffre mais quelques centimètres PLUS HAUT, dans sa face ; et derrière la
      baie, un volet fermé rend des points, en retrait.
    */
    case 'arreteTropHaut': {
      const [haut, avance] = [h.entre(0.3, 0.5), h.entre(0.16, 0.35)];
      const bas = H - haut;
      boite([-1, L + 1], [bas, 3], [-0.3, avance]);
      mur.creux = { u: fenetre, v: [0, bas], w: [-h.entre(0.04, 0.12), 0] };
      for (const a of [u0 - 0.35, u0 + large - 0.05]) if (h.nu() < 0.7) drap([a, a + 0.4], bas - h.entre(0.02, 0.1), h.entre(0.06, avance - 0.05), h.entre(0.02, 0.05));
      s.arret = bas + h.entre(0.03, 0.14);
      s.vrai = { de: 0, a: L, avance, bas };
      break;
    }
    case 'debordant': {
      const [bas, avance] = [H - h.entre(0.18, 0.45), h.entre(0.12, 0.35)];
      const [a, b] = [Math.max(0.15, u0 - h.entre(0.3, 0.9)), Math.min(L - 0.15, u0 + large + h.entre(0.3, 0.9))];
      boite([a, b], [bas, 3], [-0.3, avance]);
      vitre(bas - h.entre(0, 0.12));
      if (h.nu() < 0.5) rideaux(bas - 0.05, h.entre(0.06, 0.14));
      s.arret = arret(bas);
      s.vrai = { de: a, a: b, avance, bas };
      break;
    }
    // Parti d'un angle, arrêté au milieu du mur.
    case 'aMiMur': {
      const [bas, avance, part] = [H - h.entre(0.18, 0.45), h.entre(0.15, 0.45), L * h.entre(0.45, 0.65)];
      const [a, b] = h.nu() < 0.5 ? [0, part] : [L - part, L];
      boite([a === 0 ? -1 : a, b === L ? L + 1 : b], [bas, 3], [-0.3, avance]);
      s.arret = arret(bas);
      s.vrai = { de: a, a: b, avance, bas };
      break;
    }
    case 'nu': vitre(2.1); s.arret = auHasard(); break;
    case 'rideauAuPlafond': vitre(2.1); drap([u0 - 0.4, u0 + large + 0.4], H - h.entre(0, 0.04), h.entre(0.07, 0.16), h.entre(0.015, 0.035)); s.arret = auHasard(); break;
    // Un panneau japonais : du tissu, mais plat, d'un mur à l'autre.
    case 'voilageTendu': vitre(2.1); drap([0.03, L - 0.03], H - h.entre(0, 0.04), h.entre(0.07, 0.16), h.entre(0, 0.006)); s.arret = auHasard(); break;
    // Le bandeau va parfois d'un angle à l'autre : tissu une fois sur deux, planche sinon.
    case 'cantonniere': case 'cantonniereRigide': case 'bandeauMurAMur': {
      const [bas, a, t] = [H - h.entre(0.18, 0.4), h.entre(0.1, 0.24), h.entre(0, 0.05)];
      const [g, d] = famille === 'bandeauMurAMur' ? [0, L] : [u0 - h.entre(0.05, 0.35), u0 + large + h.entre(0.05, 0.35)];
      vitre(2.1);
      if (famille === 'cantonniere' || (famille === 'bandeauMurAMur' && h.nu() < 0.5)) mur.tissus.push({ u: [g, d], v: [bas, H - t], w: a, pli: h.entre(0, 0.02), onde: h.entre(35, 55) });
      else {
        boite([g, d], [bas, H - t], [a - 0.018, a]);
        boite([g, d], [H - t - 0.018, H - t], [0, a]);
        for (const x of [g, d - 0.018]) boite([x, x + 0.018], [bas, H - t], [0, a]);
      }
      rideaux(bas + 0.05, a * 0.5);
      s.arret = h.nu() < 0.5 ? arret(bas) : auHasard();
      break;
    }
    case 'corniche': vitre(2.1); boite([-1, L + 1], [H - h.entre(0.05, 0.1), 3], [-0.3, h.entre(0.04, 0.1)]); s.arret = auHasard(); break;
    case 'climatiseur': {
      const [l, t, x] = [h.entre(0.75, 1), h.entre(0.03, 0.15), h.entre(0.3, L - 1.4)];
      const haut = h.entre(0.27, 0.32);
      boite([x, x + l], [H - t - haut, H - t], [0, h.entre(0.18, 0.25)]);
      s.arret = h.nu() < 0.5 ? arret(H - t - haut) : auHasard();
      break;
    }
    // Des meubles de cuisine, ou un pont de lit, jusqu'au plafond.
    case 'meubleHaut': {
      const [l, haut] = [h.entre(1.2, L - 0.6), h.nu() < 0.7 ? h.entre(0.65, 1) : h.entre(0.35, 0.5)];
      const x = h.entre(0, L - l);
      boite([x, x + l], [H - haut, H - h.entre(0, 0.03)], [0, h.entre(0.33, 0.6)]);
      s.arret = auHasard();
      break;
    }
    // Des meubles hauts d'un angle à l'autre, presque au plafond ; une fois sur deux RoomPlan les déclare, sinon l'évier seul.
    case 'cuisine': {
      const [haut, a] = [h.entre(0.36, 0.75), h.entre(0.33, 0.38)];
      boite([0, L], [H - haut, H - h.entre(0, 0.04)], [0, a]);
      boite([0, L], [-0.1, 0.9], [0, 0.6]);
      s.arret = h.nu() < 0.5 ? arret(H - haut) : auHasard();
      const v = (y: number) => y - (monte ? H : s.arret);
      s.objets = h.nu() < 0.5
        ? [{ u: [0.05, L * 0.6], v: [v(H - haut), v(H - 0.05)], w: a, cuisine: false }]
        : [{ u: [L * 0.3, L * 0.3 + 0.6], v: [v(0.7), v(0.95)], w: 0.55, cuisine: true }];
      break;
    }
    // La forme exacte d'un grand coffre, creuse : une planche d'un angle à l'autre, sans dessus ni rideaux. Le pire des pièges.
    case 'lameMince': {
      const [bas, a] = [H - h.entre(0.28, 0.45), h.entre(0.15, 0.26)];
      vitre(2.1);
      boite([-1, L + 1], [bas, 3], [a - 0.018, a]);
      s.arret = bas + h.entre(-0.03, 0.07);
      break;
    }
    case 'placardToit': { const l = h.entre(1.2, L - 0.4); const x = h.nu() < 0.5 ? 0 : L - l; boite([x, x + l], [-0.1, 3], [-0.3, h.entre(0.45, 0.65)]); s.arret = auHasard(); break; }
    case 'poutreEnTravers': { const x = h.entre(0.5, L - 0.8); vitre(2.1); boite([x, x + h.entre(0.15, 0.3)], [H - h.entre(0.15, 0.3), 3], [-0.3, 5]); s.arret = auHasard(); break; }
    // Un faux plafond qui descend tout autour de la pièce : un volume, mais large et mince.
    case 'caissonnage': { vitre(2.1); const [t, a] = [h.entre(0.1, 0.2), h.entre(0.45, 0.6)]; boite([-1, L + 1], [H - t, 3], [-0.3, a]); s.arret = arret(H - t); s.vrai = { de: 0, a: L, avance: a, bas: H - t }; break; }
    // De dix à vingt-six degrés : presque un plafond, et pourtant le mur s'arrête à son pied.
    case 'rampantDoux': {
      const depuis = h.entre(1.95, 2.3);
      s.pente = { depuis, sur: (H - depuis) / h.entre(0.18, 0.5) };
      s.arret = arret(depuis);
      delete s.plafond;
      break;
    }
    case 'rampant': case 'petitRampant': {
      const depuis = famille === 'rampant' ? h.entre(1.6, 2.1) : H - h.entre(0.25, 0.6);
      s.pente = { depuis, sur: (H - depuis) / Math.tan(h.entre(25, 48) * (Math.PI / 180)) };
      if (famille === 'petitRampant') { mur.vitre = fenetre; mur.vitreEntre = [0.9, depuis - 0.1]; }
      s.arret = arret(depuis);
      delete s.plafond;
      break;
    }
    // Le plafond de cette pièce est plus bas que celui des voisines : le mur s'arrête au bon endroit.
    case 'fauxPlafond': vitre(2.1); s.arret = arret(H); break;
    // Un faux plafond qui avance loin du mur : trop large pour un coffre, c'est le plafond de ce mur-là.
    case 'fauxPlafondLarge': { vitre(2); const bas = H - h.entre(0.12, 0.3); boite([-1, L + 1], [bas, 3], [-0.3, h.entre(0.85, 1.4)]); s.plafond = bas; s.arret = Math.min(bas, 2.3) - h.entre(0, 0.1); break; }
    case 'cloisonBasse': s.arret = h.entre(1.65, Math.min(2.2, H - 0.25)); s.ouvert = h.entre(0.9, 3.5); s.plafond = s.arret; break;
    // L'inverse : un îlot descend au milieu de la pièce ; au droit du mur, le plafond est plus haut.
    case 'ilot': { vitre(2.1); boite([0.5, L - 0.5], [H - h.entre(0.1, 0.22), 3], [h.entre(0.45, 0.65), 5]); s.arret = auHasard(); break; }
  }
  if (monte && s.plafond) s.arret = arret(H);
  return s;
}

/** Trois octets de place, un de nature : comme `auDessus`. */
export const plierHaut = (ps: { u: number; v: number; w: number; quoi: number; moyen: boolean; loin?: boolean }[]) => {
  const b = Buffer.alloc(ps.length * 6);
  ps.forEach((p, i) => {
    b.writeUInt16LE(Math.min(65535, Math.round(p.u * 1000)), i * 6);
    b.writeUInt16LE(Math.round((p.v + 1) * 1000), i * 6 + 2);
    b.writeUInt16LE(Math.round((p.w + 0.5) * 1000) + (p.quoi << 12) + (p.moyen ? 1 << 14 : 0) + (p.loin ? 1 << 15 : 0), i * 6 + 4);
  });
  return b.toString('base64');
};

export function filmerHaut(s: SceneDeHaut, h: Hasard, reglages: ReglagesDuMur = {}): DessusDeMur {
  const { images = 28, passages = 2, viseHaut = 2.3, viseBas = 0.6, recul = [1.4, 2.6], biais = 0 } = reglages;
  const { L, cadre: { dw, angle, d0, d1 } } = s.mur;
  const rayon = (o: V3, d: V3) => {
    let t = toucher(s.mur, o, d);
    if (s.ouvert && t !== null && d[2] < 0 && Math.abs(o[2] + t * d[2]) < 1e-4 && o[1] + t * d[1] > s.arret) {
      t = Math.min((-s.ouvert - o[2]) / d[2], ...[[1, s.mur.H], [0, d[0] > 0 ? L : 0]].map(([k, x]) => { const q = (x - o[k]) / d[k]; return q > 0 ? q : Infinity; }));
    }
    if (!s.pente) return t;
    // y = depuis + w · (H − depuis) / sur
    const p = (s.mur.H - s.pente.depuis) / s.pente.sur;
    const k = (s.pente.depuis + o[2] * p - o[1]) / (d[1] - d[2] * p);
    return k > 1e-6 && (t === null || k < t) ? k : t;
  };
  const prises: Prise[] = [];
  const sens = h.nu() < 0.5 ? 1 : -1;
  for (let n = 0; n < images; n++) {
    const parPassage = images / passages;
    const passage = Math.floor(n / parPassage);
    const k = ((n % parPassage) + h.nu()) / parPassage;
    const oeil: V3 = [L / 2 + (passage % 2 ? -sens : sens) * (k - 0.5) * (L - 0.8), h.entre(1.35, 1.55), h.entre(recul[0], recul[1])];
    prises.push({ oeil, vise: [oeil[0] + h.entre(-0.9, 0.9) + (passage % 2 ? -sens : sens) * biais, viseBas + (viseHaut - viseBas) * (0.5 + 0.5 * Math.sin(n * 1.9 + sens)), 0], passage });
  }
  const long = L + d1 - d0;
  const lus = retenir(filmer(rayon, prises, h, reglages), h).flatMap(({ p, n, sur, loin }) => {
    const [px, pz] = [p[0] - L / 2, p[2] - dw];
    const u = px * Math.cos(angle) + pz * Math.sin(angle) + L / 2 - d0;
    const w = pz * Math.cos(angle) - px * Math.sin(angle);
    const v = p[1] - s.arret;
    if (u < 0 || u > long || v < -0.75 || v > 0.9 || w < -0.2 || w > 1.2) return [];
    const q = Math.atan2(n[2], n[0]) - angle;
    const quoi = Math.abs(n[1]) > Math.SQRT1_2 ? 3 : Math.abs(Math.sin(q)) >= Math.SQRT1_2 ? (Math.sin(q) > 0 ? 0 : 1) : 2;
    return [{ u, v, w, quoi, moyen: !sur, loin }];
  });
  const garde = Math.min(lus.length, 5000);
  return {
    id: 'mur', longueur: long, hauteur: s.arret, cote: 1,
    // Ce que le natif mesure quand l'image bave de `flou` pixels (réglé par l'épreuve de la bave).
    bave: Math.round((reglages.flou ?? 0) * 10) / 10 + 0.05,
    points: plierHaut(Array.from({ length: garde }, (_, k) => lus[Math.floor((k * lus.length) / garde)])),
  };
}

/** La même, lue avec plusieurs idées de ce qui est « vu de loin ». */
export function filmerHautSelon(s: SceneDeHaut, h: Hasard, reglages: ReglagesDuMur, loins: ((oeil: V3, p: V3) => boolean)[]): DessusDeMur[] {
  const { images = 28, passages = 2, viseHaut = 2.3, viseBas = 0.6, recul = [1.4, 2.6], biais = 0 } = reglages;
  const { L, cadre: { dw, angle, d0, d1 } } = s.mur;
  const rayon = (o: V3, d: V3) => {
    const t = toucher(s.mur, o, d);
    if (!s.pente) return t;
    // y = depuis + w · (H − depuis) / sur
    const p = (s.mur.H - s.pente.depuis) / s.pente.sur;
    const k = (s.pente.depuis + o[2] * p - o[1]) / (d[1] - d[2] * p);
    return k > 1e-6 && (t === null || k < t) ? k : t;
  };
  const prises: Prise[] = [];
  const sens = h.nu() < 0.5 ? 1 : -1;
  for (let n = 0; n < images; n++) {
    const parPassage = images / passages;
    const passage = Math.floor(n / parPassage);
    const k = ((n % parPassage) + h.nu()) / parPassage;
    const oeil: V3 = [L / 2 + (passage % 2 ? -sens : sens) * (k - 0.5) * (L - 0.8), h.entre(1.35, 1.55), h.entre(recul[0], recul[1])];
    prises.push({ oeil, vise: [oeil[0] + h.entre(-0.9, 0.9) + (passage % 2 ? -sens : sens) * biais, viseBas + (viseHaut - viseBas) * (0.5 + 0.5 * Math.sin(n * 1.9 + sens)), 0], passage });
  }
  const long = L + d1 - d0;
  const film = filmer(rayon, prises, h, reglages);
  return loins.map((estLoin) => {
  const lus = retenir(film.map((x) => ({ ...x, loin: estLoin(x.oeil, x.p) })), h).flatMap(({ p, n, sur, loin }) => {
    const [px, pz] = [p[0] - L / 2, p[2] - dw];
    const u = px * Math.cos(angle) + pz * Math.sin(angle) + L / 2 - d0;
    const w = pz * Math.cos(angle) - px * Math.sin(angle);
    const v = p[1] - s.arret;
    if (u < 0 || u > long || v < -0.75 || v > 0.9 || w < -0.2 || w > 1.2) return [];
    const q = Math.atan2(n[2], n[0]) - angle;
    const quoi = Math.abs(n[1]) > Math.SQRT1_2 ? 3 : Math.abs(Math.sin(q)) >= Math.SQRT1_2 ? (Math.sin(q) > 0 ? 0 : 1) : 2;
    return [{ u, v, w, quoi, moyen: !sur, loin }];
  });
  const garde = Math.min(lus.length, 5000);
  return {
    id: 'mur', longueur: long, hauteur: s.arret, cote: 1,
    // Ce que le natif mesure quand l'image bave de `flou` pixels (réglé par l'épreuve de la bave).
    bave: Math.round((reglages.flou ?? 0) * 10) / 10 + 0.05,
    points: plierHaut(Array.from({ length: garde }, (_, k) => lus[Math.floor((k * lus.length) / garde)])),
  };
  });
}
