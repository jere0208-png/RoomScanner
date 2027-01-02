/**
 * POSER AU MUR — demande du patron : « on doit pouvoir créer des étagères et voir le
 * rendu en temps réel sur un mur en 3D, avec les cotes qui s'affichent en temps réel,
 * pour un placement parfait ». Planche 47.
 *
 * La vue est face au mur. L'objet suit le doigt, ses distances le suivent ; il
 * s'aligne seul sur ce qui compte, et une distance se touche pour s'écrire. La même
 * main sert à tout ce qui tient au mur.
 *
 * LE DOIGT N'ATTEND RIEN : pendant le geste, seul ce composant se redessine, et la
 * carte graphique ne reçoit que trois nombres (voir `useObjetsTenus`). Le plan
 * n'apprend la place qu'au lâcher, en une fois, qu'un seul « Annuler » défait.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, FlatList, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ObjectData } from 'react-native-room-scan';
import { estVerrouille } from '../../geometry/alignement';
import { catalogItem, seFixeAuMur, type CatalogItem } from '../../geometry/catalogue';
import { cotesDuMur, type Cadre } from '../../geometry/cotesDuMur';
import { ecartEnClair, niveauDe, solDesMurs, type Pt } from '../../geometry/floorplan';
import { nomDuMeuble } from '../../geometry/furniture';
import { laTeinteSeVoit } from '../../geometry/modeles3d';
import { projeterParLaCamera } from '../../geometry/maquette3d';
import {
  baieSous,
  cacheSonMur,
  distancesDuMur,
  ecrireUneDistance,
  faceDePose,
  glisserAuMur,
  murDeLObjet,
  placeDuDouble,
  pointDuMur,
  porteeDeLAimant,
  poseSurLeMur,
  premierePlace,
  rayonDuDoigt,
  reperesDuMur,
  tirerUnBout,
  toucherLeMur,
  type Aimant,
  type Charge,
  type CleDeDistance,
  type FaceDePose,
  type Place,
  type Pose,
} from '../../geometry/poserAuMur';
import { copiesDeCeQuIlPorte, porteurDe, posesSur, sePose, tombes } from '../../geometry/posesSurMeubles';
import { doublerDevantLeMur, estDevantCeMur, jourDerriere, poserDevantLeMur, vaSurUnAppui, type Lieu } from '../../geometry/poserDevantLeMur';
import { avecPrecision, decorFixe } from '../../geometry/precisions';
import { appliquerLeReglage, bornesDeLargeur, estUneEtagere, laTeinteCouvre, reglagesDuMeuble } from '../../geometry/reglagesDuMeuble';
import { ARTICLE, DEPART, MILIEU, composer, compositionsAEssayer, disposer, ensembleDe, memeComposition, phraseDeLaPlace, reglagesDeLEnsemble, reglerLEnsemble, regrouper, separer, suivreLEnsemble, type Composition } from '../../geometry/ensembleDeCadres';
import type { CadreDuMur } from '../../geometry/vueDuMur';
import { phraseDeLaChute, phraseDeLaPose, phraseDuRetrait } from '../../store/libelleDuGeste';
import { useScanStore } from '../../store/scanStore';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../../theme';
import { largeurDuMot } from '../../ui/feuilleDuPlan';
import { annoncer } from '../../ui/annoncer';
import { useAstuce } from '../../ui/astuce';
import { teintesDuMeuble } from '../../ui/couleurDuMeuble';
import { TEINTE_ORIGINE } from '../../ui/habillage';
import { haptic, releaseHaptic } from '../../ui/haptic';
import { ICONE_PINCEAU } from '../../ui/iconesOuvertures';
import { reduireLesAnimations } from '../../ui/useReduceMotion';
import { numeroNeuf } from '../../geometry/numeroNeuf';
import { parImage } from '../../ui/parImage';
import { SOLAIRES } from '../../ui/solaires';
import { BackChevron } from '../BackChevron';
import { CroixFermer } from '../CroixFermer';
import type { VueDeLaMaquette } from '../Iso3DView';
import { Presse } from '../Presse';
import { ReglagesMeuble } from '../ReglagesMeuble';
import { Text } from '../Texte';
import { Verre } from '../Verre';
import { VignetteMeuble } from '../VignetteMeuble';
import { objetNeuf, objetPose, rayonsDuMur, vaDevantLaFenetre } from './articles';
import { TRAIT_PLEIN } from '../../ui/traitPlein';
import { PaveDeCote } from './PaveDeCote';
import { PriseAuMur, type GesteAuMur } from './PriseAuMur';
import { useObjetsTenus } from './useObjetsTenus';

/** Le mur qu'on a devant soi, et par où l'on y est entré. */
export interface MurOuvert {
  mur: string;
  /** Un point de la pièce : de quel côté de la cloison l'on est. */
  vers: Pt;
  piece: string;
  cadre: CadreDuMur;
  /** Ce que l'œil a entre lui et ce mur. */
  enFace: FaceDePose[];
  /** Le mur tient entier à l'écran : sinon, la vue suit l'objet. */
  entier: boolean;
  /** Le pied du mur, à l'écran : dessous, c'est au tiroir. */
  pied: number;
  /** Le mur s'est approché de l'objet choisi (vote 51). */
  pres: boolean;
  /** Où l'on a touché le mur. */
  ici?: Place;
  /** Entré par cet objet ; `neuf` : le catalogue vient de le poser, « Annuler » l'enlève. */
  objet?: string;
  neuf?: boolean;
}

/** Ce que l'écran demande au mur ouvert : un appui qui n'a touché aucun objet. */
export type AppuiSurLeMur = (x: number, y: number) => void;

type Main = 'glisse' | 'gauche' | 'droite';
interface EnMain {
  o: ObjectData;
  main: Main;
  debut: Pose;
  /** Du doigt à l'objet : il ne saute pas sous lui. */
  ecart: Place;
  depuis: Place;
  tenu: { x?: string; y?: string };
  arrete: boolean;
  vu: ObjectData;
  pose: Pose;
  /** La largeur du dernier modèle bâti. */
  bati: number;
  /** Ce qu'il porte, et qui passe avec lui. */
  charge?: Charge;
  /** Il se pose : sur quoi il est, et les meubles où il n'entre pas. */
  appui?: { sur: string | null; pleins: Set<string> };
}
interface Vif {
  id: string;
  main: Main;
  pose: Pose;
  jour: number;
  x?: Aimant;
  y?: Aimant;
  doigt: { x: number; y: number };
}

const POIGNEE = 44;
const H_BARRE = 64;
const H_TIROIR = 226;
/** À cette distance du bord, sur un mur plus long que l'écran, la vue avance (points). */
const LISIERE = 56;
/** Pris dans cette lisière, le doigt fait avancer la vue quand il s'est rapproché du bord d'autant (points). */
const JEU_DU_DOIGT = 6;
/** La lisière ne descend jamais plus bas : le doigt tout au bord fait toujours avancer. */
const LISIERE_MIN = 12;

const NOMS: Record<CleDeDistance, string> = {
  sol: 'Hauteur depuis le sol',
  gauche: 'Distance à gauche',
  droite: 'Distance à droite',
  longueur: 'Longueur',
};
/** Ce qu'on a posé sur une étagère garde sa place quand on tire le bout gauche. */
/** L'épaisseur d'un cadre (m), pour ce qui le gêne. */
const PROFONDEUR_DU_CADRE = catalogItem('affiche')!.d;
const garnie = (m: string | undefined) => /^etagere/i.test(m ?? '');

export function PoserAuMur({
  vue,
  ouvert,
  relais,
  onHors,
  onFinir,
  onCadrer,
}: {
  vue: VueDeLaMaquette;
  ouvert: MurOuvert;
  relais: React.MutableRefObject<AppuiSurLeMur | null>;
  onHors: (ids: string[]) => void;
  /** `objet` : ce qu'on avait en main. */
  onFinir: (objet?: string) => void;
  /** Le mur s'approche de l'objet choisi ; `null`, il recule. */
  onCadrer: (cible: { x: number; w: number } | null, partir?: (aller: () => void) => void) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const marges = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const grossi = Math.min(fontScale, 1.6);
  const murs = useScanStore((st) => st.walls);
  const baies = useScanStore((st) => st.openings);
  const tous = useScanStore((st) => st.objects);
  const pieces = useScanStore((st) => st.rooms);
  const solY = useMemo(() => solDesMurs(murs), [murs]);
  const piece = pieces.find((r) => r.id === ouvert.piece);
  const mursDeLaPiece = useMemo(() => {
    const ids = new Set(piece?.wallIds ?? []);
    return murs.filter((w) => ids.has(w.id));
  }, [murs, piece]);
  const face = useMemo(() => faceDePose(mursDeLaPiece, ouvert.mur, ouvert.vers)!, [mursDeLaPiece, ouvert.mur, ouvert.vers]);
  const dansLaPiece = useMemo(() => tous.filter((o) => o.roomId === ouvert.piece), [tous, ouvert.piece]);
  const reperes = useMemo(
    () => reperesDuMur(face, mursDeLaPiece, baies.filter((b) => niveauDe(b) === niveauDe(piece ?? {})), dansLaPiece, nomDuMeuble, solY),
    [face, mursDeLaPiece, baies, dansLaPiece, piece, solY],
  );
  const surPlace = useMemo((): Lieu => ({ face, objets: dansLaPiece, reperes, sol: solY }), [face, dansLaPiece, reperes, solY]);
  /** Ce qui tient à CE mur : ce que le doigt peut prendre. */
  const duMur = useMemo(
    () =>
      dansLaPiece.filter((o) => {
        // Sur un meuble de ce mur, ou par terre à son pied : posé là, il se reprend.
        if (estDevantCeMur(o, surPlace)) return true;
        if (!seFixeAuMur(o.modele) && o.transform[13] - o.height / 2 - solY < 0.25) return false;
        const m = murDeLObjet(mursDeLaPiece, o);
        return !!m && face.murs.includes(m.mur);
      }),
    [dansLaPiece, mursDeLaPiece, face, solY, surPlace],
  );
  /** Ce que le doigt prend : un objet, ou les cadres d'un même ensemble, d'un bloc. */
  const prises = useMemo(() => regrouper(duMur, face, solY), [duMur, face, solY]);
  const cadresDe = (id: string) => prises.find((p) => p.o.id === id)?.cadres;
  /** Ce qu'il porte. */
  const portesPar = (id: string) => { const o = dansLaPiece.find((x) => x.id === id); return o ? posesSur(o, dansLaPiece, solY) : []; };
  /** Ce qui compte autour d'un objet : ni la fenêtre pour un rideau, ni ses propres cadres pour un ensemble, ni la lampe qu'il porte. */
  const reperesDe = (modele: string | undefined, id?: string) => {
    const siens = new Set((id ? cadresDe(id) ?? portesPar(id) : undefined)?.map((x) => x.id));
    const autres = siens.size > 0 ? reperes.filter((x) => !siens.has(x.id)) : reperes;
    return vaDevantLaFenetre(modele) ? autres.map((x) => (x.genre === 'fenetre' ? { ...x, z1: 0 } : x)) : autres;
  };

  const tenus = useObjetsTenus({ cle: vue.cle, scene: vue.scene, orbite: vue.orbite, face, enFace: ouvert.enFace, objets: duMur, tous: dansLaPiece, solY, posee: vue.posee, onHors });

  const [choisi, setChoisi] = useState<string | null>(ouvert.objet ?? null);
  /** Ce qui s'est ouvert sous l'objet choisi. */
  const [tiroirOuvert, setTiroirOuvert] = useState<'remplacer' | 'regler' | null>(null);
  const [teintes, setTeintes] = useState(false);
  const [vif, setVif] = useState<Vif | null>(null);
  const [cote, setCote] = useState<CleDeDistance | null>(null);
  const [mot, setMot] = useState<string | null>(null);
  /** Les gestes faits ici : « Annuler » ne défait que ceux-là. */
  const [faits, setFaits] = useState(ouvert.neuf ? 1 : 0);
  const ici = useRef<Place | null>(ouvert.ici ?? null);
  const choisie = prises.find((p) => p.o.id === choisi || p.cadres?.some((x) => x.id === choisi)) ?? null;
  const objet = choisie?.o ?? null;
  const cadres = choisie?.cadres;
  /** Rien de choisi : tout ce qui se pose, sous le mur entier. Un objet choisi : de quoi le remplacer. */
  const tiroir = !objet ? 'poser' : tiroirOuvert;
  const enMain = useRef<EnMain | null>(null);

  const dire = (t: string) => {
    setMot(t);
    annoncer(t);
  };
  useEffect(() => {
    if (!mot) return;
    const j = setTimeout(() => setMot(null), 3200);
    return () => clearTimeout(j);
  }, [mot]);

  // Face au mur, rien ne passe devant : les messages du plan attendent la sortie.
  useEffect(() => {
    useAstuce.getState().retenir(true);
    return () => useAstuce.getState().retenir(false);
  }, []);

  const ecrireTous = (l: ObjectData[], retires: string[] = []) => {
    const avant = useScanStore.getState().objects;
    useScanStore.getState().mettreTousAuMur(l, retires);
    setFaits((n) => n + 1);
    // Ce qu'un objet portait et n'a plus où tenir : il est par terre, on le dit.
    const chute = tombes(avant, useScanStore.getState().objects, () => solY).filter((o) => !l.some((x) => x.id === o.id));
    if (chute.length > 0) dire(phraseDeLaChute(chute));
  };
  const chargeDe = (o: ObjectData): Charge | undefined => {
    const boites = portesPar(o.id).map((x) => poseSurLeMur(face, x, solY));
    return boites.length > 0 ? { de: poseSurLeMur(face, o, solY), boites } : undefined;
  };
  /** L'objet à sa nouvelle place ; un ensemble, chacun de ses cadres. */
  const ecrire = (o: ObjectData) => {
    const siens = cadresDe(o.id);
    ecrireTous(siens ? suivreLEnsemble(siens, o, face, solY) : [o]);
  };

  // ------------------------------------------------------------- de l'écran au mur
  const { orbite, layout } = vue;
  const camera = useRef({ orbite, layout });
  camera.current = { orbite, layout };
  const aLEcran = (p: Place, out = 0) => projeterParLaCamera(orbite, pointDuMur(face, p.x, p.y, out), layout);
  const auMur = (x: number, y: number) =>
    toucherLeMur(rayonDuDoigt(camera.current.orbite, { sx: x, sy: y }, camera.current.layout), face);
  /** De combien un objet qui se pose est en avant du mur ; ce qui est accroché y touche. */
  const jourDe = (o: ObjectData) => (sePose(o.modele) ? jourDerriere(face, o) : 0);
  /** Points par mètre, sur le mur, ici. */
  const echelle = Math.abs(aLEcran({ x: 1, y: 1 }).sx - aLEcran({ x: 0, y: 1 }).sx) || 100;
  /** Son cadre à l'écran ; `jour` : de combien son dos s'écarte du mur. */
  const contour = (p: Pose, jour = 0): Cadre => {
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const x of [p.x - p.w / 2, p.x + p.w / 2]) {
      for (const y of [p.y, p.y + p.h]) {
        for (const d of [jour, jour + p.d]) {
          const q = aLEcran({ x, y }, d);
          [x0, x1, y0, y1] = [Math.min(x0, q.sx), Math.max(x1, q.sx), Math.min(y0, q.sy), Math.max(y1, q.sy)];
        }
      }
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };

  // ------------------------------------------------------------------ le geste
  const appliquer = useRef((_: { x: number; y: number }) => {});
  appliquer.current = ({ x, y }) => {
    const m = enMain.current;
    if (!m || m.arrete) return;
    const q = auMur(x, y);
    if (!q) return;
    const rep = reperesDe(m.o.modele, m.o.id);
    const seuil = porteeDeLAimant(echelle);
    let r;
    if (m.appui && m.main === 'glisse') {
      const voulu = { x: q.x + m.ecart.x, y: q.y + m.ecart.y };
      const la = poserDevantLeMur(surPlace, m.o, voulu, { seuil, pleins: m.appui.pleins, dernier: m.appui.sur });
      if (!la) return;
      if ((la.sur?.id ?? null) !== m.appui.sur) haptic('accroche');
      m.appui.sur = la.sur?.id ?? null;
      r = { pose: la.pose, x: la.x, y: undefined, butee: false };
      m.vu = la.objet;
      bougerLeTenu(m.vu);
    } else if (m.main === 'glisse') {
      r = glisserAuMur(face, m.debut, { x: q.x + m.ecart.x, y: q.y + m.ecart.y }, rep, {
        seuil,
        depuis: m.depuis,
        tenu: m.tenu,
        habituelle: catalogItem(m.o.modele ?? '')?.base,
        sauf: m.o.id,
        charge: m.charge,
      });
      if (!r) return;
      m.vu = objetPose(m.o, face, r.pose, solY);
      bougerLeTenu(m.vu);
    } else {
      const b = bornesDeLargeur(m.o.modele)!;
      r = tirerUnBout(face, m.debut, m.main, q.x + m.ecart.x, rep, { seuil, ...b, sauf: m.o.id, tenu: m.tenu.x });
      const etire = objetPose(etirer(m.o, m.debut, r.pose), face, r.pose, solY);
      if (m.appui) {
        // Plus large que son meuble, il ne tiendrait plus dessus : il s'arrête là.
        const la = tenirSonAppui(etire, m.o);
        if (!la) return haptic('butee', true);
        r.pose = poseSurLeMur(face, la, solY);
        m.vu = la;
      } else m.vu = etire;
      // Le modèle se refait au centimètre : entre deux, rien ne se verrait.
      if (Math.abs(r.pose.w - m.bati) >= 0.01) {
        m.bati = r.pose.w;
        tenus.tenir(m.vu);
      }
    }
    const neuf = (r.x && r.x.raison !== m.tenu.x) || (r.y && r.y.raison !== m.tenu.y);
    if (neuf) haptic('accroche');
    if (r.butee) haptic('butee', true);
    else releaseHaptic('butee');
    m.tenu = { x: r.x?.raison, y: r.y?.raison };
    m.depuis = { x: r.pose.x, y: r.pose.y };
    m.pose = r.pose;
    setVif({ id: m.o.id, main: m.main, pose: r.pose, jour: jourDe(m.vu), x: r.x, y: r.y, doigt: { x, y } });
  };
  /** Retaillé, un objet qui se pose reste sur ce qui le porte. `null` : il n'y tient plus. */
  const tenirSonAppui = (neuf: ObjectData, avant: ObjectData): ObjectData | null => {
    const [p, q] = [poseSurLeMur(face, neuf, solY), poseSurLeMur(face, avant, solY)];
    const la = poserDevantLeMur(surPlace, { ...neuf, transform: [...neuf.transform.slice(0, 12), avant.transform[12], neuf.transform[13], avant.transform[14], 1] }, { x: p.x, y: q.y });
    return la && Math.abs(la.pose.y - q.y) < 0.005 && Math.abs(la.pose.x - p.x) < 0.05 ? la.objet : null;
  };
  const bougerLeTenu = (o: ObjectData) => {
    const siens = cadresDe(o.id);
    if (siens) suivreLEnsemble(siens, o, face, solY).forEach(tenus.bouger);
    else tenus.bouger(o);
  };
  const suivre = useRef(parImage<{ x: number; y: number }>((p) => appliquer.current(p))).current;
  useEffect(() => suivre.annuler, [suivre]);

  /*
    SUR UN MUR PLUS LONG QUE L'ÉCRAN, le doigt qui va au bord fait avancer la vue. Le doigt,
    jamais l'objet : une étagère de 1,20 m, toujours près d'un bord, partait à un mètre de là
    pour trente points de doigt. Au bout du mur, elle s'arrête et se voit entière.
  */
  const doigtVif = useRef<{ x: number; y: number } | null>(null);
  /** Où commence chaque lisière : pris tout au bord, un objet ne fait rien défiler tant que le doigt ne s'en approche pas. */
  const lisieres = useRef({ g: LISIERE, d: LISIERE });
  const decaler = useRef(vue.decaler);
  decaler.current = vue.decaler;
  useEffect(() => {
    if (ouvert.entier || !vif) return;
    let jeton = 0;
    let avant = Date.now();
    const image = () => {
      const d = doigtVif.current;
      const dt = Math.min(50, Date.now() - avant);
      avant = Date.now();
      if (d) {
        const W = camera.current.layout.w;
        const l = lisieres.current;
        l.g = Math.min(LISIERE, Math.max(LISIERE_MIN, l.g, d.x));
        l.d = Math.min(LISIERE, Math.max(LISIERE_MIN, l.d, W - d.x));
        const force = d.x < l.g ? Math.min(1, (l.g - d.x) / LISIERE) : W - d.x < l.d ? -Math.min(1, (l.d - W + d.x) / LISIERE) : 0;
        const bout = projeterParLaCamera(camera.current.orbite, pointDuMur(face, force > 0 ? 0 : face.len, 1), camera.current.layout).sx;
        // Le bout du mur s'arrête à sa marge : au-delà, il n'y a rien à voir.
        if (force && (force > 0 ? bout < 16 : bout > W - 16)) {
          decaler.current(force * 0.9 * dt);
          suivre(d);
        }
      }
      jeton = requestAnimationFrame(image);
    };
    jeton = requestAnimationFrame(image);
    return () => cancelAnimationFrame(jeton);
    // Un seul battement par geste.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert.entier, !!vif]);

  /** Lâché, ou l'appel qui arrive, ou l'application qu'on ferme : la dernière place VUE est gardée. */
  const duDoigt = useRef(false);
  const poser = useRef(() => {});
  poser.current = () => {
    suivre.annuler();
    doigtVif.current = null;
    const m = enMain.current;
    enMain.current = null;
    setVif(null);
    releaseHaptic('butee');
    // Lâché sur un mur déjà proche, il reste où on le voyait s'il s'y voit en entier : la vue ne bouge plus.
    duDoigt.current = ouvert.pres && !!m && m.vu !== m.o;
    // La vue qui a suivi l'objet remonte au plan ; sans cela, plus rien ne la ramenait (ni « Annuler », ni la sortie).
    if (m) vue.rendre();
    if (!m || m.vu === m.o) return;
    const p = m.debut;
    const q = m.pose;
    if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) + Math.abs(p.w - q.w) < 1e-3) {
      if (m.main === 'glisse') bougerLeTenu(m.o);
      else tenus.tenir(m.o);
      return;
    }
    ecrire(m.vu);
  };
  useEffect(() => {
    const abo = AppState.addEventListener('change', (e) => {
      if (e !== 'active') poser.current();
    });
    return () => {
      abo.remove();
      poser.current();
    };
  }, []);

  const gesteDe = (o: ObjectData, main: Main): GesteAuMur => ({
    prendre: (x, y) => {
      if (estVerrouille(o) || cote) return;
      const q = auMur(x, y);
      const debut = poseSurLeMur(face, o, solY);
      if (!q) return;
      lisieres.current = { g: x - JEU_DU_DOIGT, d: layout.w - x - JEU_DU_DOIGT };
      const ecart =
        main === 'glisse' ? { x: debut.x - q.x, y: debut.y - q.y } : { x: debut.x + (main === 'droite' ? 1 : -1) * (debut.w / 2) - q.x, y: 0 };
      enMain.current = { o, main, debut, ecart, depuis: { x: debut.x, y: debut.y }, tenu: {}, arrete: false, vu: o, pose: debut, bati: debut.w, charge: chargeDe(o), ...(vaSurUnAppui(o, dansLaPiece, solY) ? { appui: { sur: porteurDe(o, dansLaPiece, solY)?.id ?? null, pleins: new Set<string>() } } : {}) };
    },
    tirer: (x, y) => {
      if (!enMain.current) return;
      if (choisi !== o.id) setChoisi(o.id);
      if (tiroirOuvert) setTiroirOuvert(null);
      doigtVif.current = { x, y };
      suivre({ x, y });
    },
    arreter: () => {
      if (enMain.current) enMain.current.arrete = true;
      doigtVif.current = null;
    },
    lacher: (glisse) => {
      // La dernière place demandée compte, même si l'image n'est pas encore passée.
      if (glisse && doigtVif.current) appliquer.current(doigtVif.current);
      poser.current();
      if (glisse) return;
      if (estVerrouille(o)) dire('Cet objet est verrouillé.');
      haptic('leger');
      setChoisi(o.id);
      setTiroirOuvert(null);
      setTeintes(false);
    },
  });

  // ------------------------------------------------------- poser, doubler, retirer
  const choisir = (item: CatalogItem) => {
    const avant = tiroir === 'remplacer' ? objet : null;
    const p0 = avant ? poseSurLeMur(face, avant, solY) : null;
    const rep = reperesDe(item.key, avant?.id).filter((r) => r.id !== avant?.id);
    const partent = avant ? cadresDe(avant.id)?.map((x) => x.id) ?? [avant.id] : [];
    const fenetre = vaDevantLaFenetre(item.key) ? rep.find((r) => r.genre === 'fenetre') : undefined;
    const centre = auMur(layout.w / 2, layout.h / 3)?.x ?? face.len / 2;
    const voulu = {
      x: p0?.x ?? (fenetre ? (fenetre.x0 + fenetre.x1) / 2 : ici.current?.x ?? centre),
      y: p0 && item.category === avant?.category ? p0.y : item.base ?? 0,
    };
    // Un objet neuf se pose où on le verra ; celui qu'on remplace garde sa place.
    const visible = avant || vaDevantLaFenetre(item.key) ? rep : cacheSonMur(rep);
    if (item.key === ARTICLE) return composerIci(DEPART, { x: voulu.x, y: p0 ? p0.y + p0.h / 2 : MILIEU }, visible, partent, []);
    const b = bornesDeLargeur(item.key);
    // L'étagère qui portait une lampe se change contre une étagère au dessus libre : garnie, elle la mettrait par terre.
    const porte = avant ? chargeDe(avant) : undefined;
    const libre = porte && estUneEtagere(item.key.toLowerCase()) ? appliquerLeReglage({ modele: item.key, width: item.w, depth: item.d, height: item.h, attributes: [] }, 'Garniture', 'vide') : null;
    const c = { w: item.w, h: libre?.height ?? item.h, d: libre?.depth ?? item.d };
    // Ce qu'elle portait se retrouve sur son nouveau dessus.
    const charge = porte && { de: porte.de, boites: porte.boites.map((x) => ({ ...x, y: x.y + c.h - porte.de.h })) };
    const enVue = visible === rep ? null : premierePlace(face, c, voulu, visible, b ?? undefined);
    const aPlace = enVue?.pose ? enVue : premierePlace(face, c, voulu, rep, b ?? undefined, charge);
    // Pas la place pour les deux : l'article choisi passe d'abord.
    const r = aPlace.pose && (!aPlace.raccourcie || aPlace === enVue) ? aPlace : premierePlace(face, c, voulu, rep, b ?? undefined);
    if (!r.pose) {
      haptic('alerte');
      dire(r.libre > 0.05 ? `Place libre : ${ecartEnClair(r.libre)}. ${item.label} : ${ecartEnClair(item.w)}.` : 'Plus de place sur ce mur.');
      return;
    }
    const neuf = { ...objetNeuf(item, ouvert.piece, face, r.pose, solY), ...(libre ? { attributes: libre.attributes } : {}) };
    // Un seul pour un seul : il garde son identité et son nom.
    const memeId = avant && partent[0] === avant.id;
    ecrireTous([memeId ? { ...neuf, id: avant.id, ...(avant.nom ? { nom: avant.nom } : {}) } : neuf], partent);
    haptic('succes');
    setChoisi(memeId ? avant.id : neuf.id);
    setTiroirOuvert(null);
    ici.current = null;
    if (r.raccourcie) dire(`Posée à ${ecartEnClair(r.pose.w)} : c’est la place libre.`);
    else annoncer(`${item.label}, ${ecartEnClair(r.pose.y)} du sol.`);
  };
  /**
   * UN MUR DE CADRES : autour de ce milieu, au plus près. Trop grand, l'app pose d'elle-même la
   * composition la plus proche qui tient (« Il en faut 2,75 m » ne disait pas quoi faire), et le dit.
   * `cle` : le réglage qu'on vient de toucher ; absent, la composition est neuve.
   */
  const composerIci = (voulue: Composition, milieu: Place, rep: typeof reperes, retires: string[], avant: ObjectData[], cle?: string) => {
    for (const essayee of compositionsAEssayer(voulue, cle)) {
      const d = disposer(essayee);
      const r = premierePlace(face, { w: d.w, h: d.h, d: PROFONDEUR_DU_CADRE }, { x: milieu.x, y: milieu.y - d.h / 2 }, rep);
      if (!r.pose) continue;
      const telle = essayee.nombre === voulue.nombre && essayee.w === voulue.w && essayee.ecart === voulue.ecart;
      // Ce qui tient est déjà là : rien ne se refait, et « Annuler » n'a rien de plus à défaire.
      if (!telle && memeComposition(essayee, avant)) {
        haptic('alerte');
        return dire(phraseDeLaPlace(voulue, essayee, true));
      }
      const ensemble = ensembleDe(avant[0] ?? { attributes: [] }) ?? numeroNeuf('en');
      // L'étagère remplacée prête son identité : partie sans elle, sa lampe disparaissait.
      const quiPortaient = retires.filter((id) => portesPar(id).length > 0);
      const poses = composer(essayee, r.pose, face, solY, ouvert.piece, { avant, ensemble, numero: () => quiPortaient.pop() ?? numeroNeuf('mb') });
      const gardes = new Set(poses.map((x) => x.id));
      ecrireTous(poses, [...retires, ...avant.map((x) => x.id)].filter((id) => !gardes.has(id)));
      haptic('succes');
      setChoisi(`ensemble-${ensemble}`);
      if (!cle) setTiroirOuvert('regler');
      ici.current = null;
      if (!telle) dire(phraseDeLaPlace(voulue, essayee, false));
      else if (cle) direLeDeplacement({ x: milieu.x, y: milieu.y - d.h / 2 }, r.pose);
      return;
    }
    haptic('alerte');
    dire(!cle ? 'Pas la place ici : essayez un autre mur.' : cle === 'Format' ? 'Pas la place ici : essayez plus petit.' : 'Pas la place ici : essayez une autre disposition.');
  };
  const direLeDeplacement = (voulu: Place, p: Place) => {
    const l = Math.hypot(voulu.x - p.x, voulu.y - p.y);
    if (l > 0.02) dire(`Décalé de ${ecartEnClair(l)} : c’est la place libre.`);
  };
  /*
    UN RÉGLAGE, SUR LE MUR : la taille neuve se pose au même milieu, ou au plus près si un
    voisin gêne ; si elle n'entre nulle part, rien ne change et l'on dit la place qu'il y a.
  */
  const regler = (cle: string, valeur: string | number) => {
    if (!objet) return;
    const verrou = estVerrouille(objet);
    if (cadres) {
      const r = reglerLEnsemble(cadres, cle, valeur);
      if (verrou) return dire('Cet objet est verrouillé.');
      if ('cadres' in r) return ecrireTous(r.cadres);
      const p = poseSurLeMur(face, objet, solY);
      return composerIci(r.composition, { x: p.x, y: p.y + p.h / 2 }, reperesDe(objet.modele, objet.id), [], cadres, cle);
    }
    const r = appliquerLeReglage(objet, cle, valeur);
    const p0 = poseSurLeMur(face, objet, solY);
    const neuf = { ...objet, ...(r.sansTeinte ? { teinte: undefined } : {}), ...(r.modele ? { modele: r.modele } : {}), attributes: r.attributes, ...(objet.accord && laTeinteCouvre(objet.modele, cle) ? { accord: null } : {}) } as ObjectData;
    if (Math.abs(r.width - p0.w) + Math.abs(r.height - p0.h) + Math.abs(r.depth - p0.d) < 1e-4) return ecrire(neuf);
    if (verrou) return dire('Cet objet est verrouillé.');
    if (vaSurUnAppui(objet, dansLaPiece, solY)) {
      const la = tenirSonAppui({ ...neuf, width: r.width, height: r.height, depth: r.depth }, objet);
      if (la) return ecrire(la);
      haptic('alerte');
      return dire('Pas la place ici : essayez plus petit.');
    }
    const voulu = { x: p0.x, y: Math.max(0, p0.y + r.dessous) };
    const c0 = { w: r.width, h: r.height, d: r.depth };
    const q = premierePlace(face, c0, voulu, reperesDe(objet.modele, objet.id).filter((x) => x.id !== objet.id));
    if (!q.pose) {
      haptic('alerte');
      return dire(q.libre > 0.05 ? `Place libre : ${ecartEnClair(q.libre)}. Il en faut ${ecartEnClair(r.width)}.` : 'Trop haut pour la place libre.');
    }
    ecrire(objetPose(neuf, face, q.pose, solY));
    direLeDeplacement(voulu, q.pose);
  };
  const doubler = () => {
    if (!objet) return;
    if (vaSurUnAppui(objet, dansLaPiece, solY)) {
      const la = doublerDevantLeMur(surPlace, objet, { ...objet, id: numeroNeuf('mb') });
      if (!la) {
        haptic('alerte');
        return dire('Plus de place sur ce mur.');
      }
      ecrire(la.objet);
      haptic('succes');
      setChoisi(la.objet.id);
      return annoncer(phraseDeLaPose({ key: objet.modele!, label: nomDuMeuble(objet) }, '', { sur: la.sur, tous: dansLaPiece, sol: solY }));
    }
    // Ce qu'il porte n'aligne rien, mais la copie n'y entre pas ; et la copie a la place de ce qu'elle porte aussi.
    const p = placeDuDouble(face, poseSurLeMur(face, objet, solY), cadres ? reperesDe(objet.modele, objet.id) : reperes, objet.id, cadres ? undefined : chargeDe(objet));
    if (!p) {
      haptic('alerte');
      dire('Plus de place sur ce mur.');
      return;
    }
    if (cadres) {
      const ensemble = numeroNeuf('en');
      ecrireTous(suivreLEnsemble(cadres, objetPose(objet, face, p, solY), face, solY).map((x) => ({ ...x, id: numeroNeuf('mb'), attributes: avecPrecision(x.attributes, 'Ensemble', ensemble) })));
      haptic('succes');
      setChoisi(`ensemble-${ensemble}`);
      return;
    }
    const copie = { ...objetPose(objet, face, p, solY), id: numeroNeuf('mb') };
    // La lampe de l'étagère vient avec sa copie, comme sur le plan.
    ecrireTous([copie, ...copiesDeCeQuIlPorte(objet, copie, dansLaPiece, solY, () => numeroNeuf('mb'))]);
    haptic('succes');
    setChoisi(copie.id);
  };
  const retirer = () => {
    if (!objet) return;
    if (estVerrouille(objet)) {
      dire('Cet objet est verrouillé.');
      return;
    }
    if (cadres) ecrireTous([], cadres.map((x) => x.id));
    else {
      // Ce qu'il portait part avec lui : on le dit, comme sur le plan.
      if (portesPar(objet.id).length > 0) dire(phraseDuRetrait([objet], { tous: dansLaPiece, sol: solY, rooms: pieces }));
      useScanStore.getState().removeObject(objet.id);
      setFaits((n) => n + 1);
    }
    haptic('leger');
    setChoisi(null);
  };
  const teindre = (cle: string, hex: string) => {
    if (!objet) return;
    ecrire({ ...objet, teinte: cle === TEINTE_ORIGINE ? undefined : hex });
    haptic('leger');
  };

  // --------------------------------------------------------- une distance écrite
  const essai = useRef<ObjectData | null>(null);
  /** Ce qui est tapé et pas encore placé : on sort par « Terminer » ou par le mur sans attendre la pause. */
  const saisie = useRef<(() => void) | null>(null);
  /*
    CHAQUE ESSAI PART DE SA PLACE D'AVANT, et un refus l'y ramène : de « 9,9 », seul le « 9 »
    passait, et « OK » laissait l'étagère à neuf centimètres du mur (vote 100).
  */
  const essayer = (v: number | null): string | null => {
    if (!cote || !objet) return null;
    const non = v === null ? null : placer(v, cote, objet);
    if ((v === null || non) && essai.current) {
      essai.current = null;
      if (cote === 'longueur') tenus.tenir(objet);
      else bougerLeTenu(objet);
      setVif(null);
    }
    return non;
  };
  const placer = (v: number, cle: CleDeDistance, o: ObjectData): string | null => {
    const p = poseSurLeMur(face, o, solY);
    const b = bornesDeLargeur(o.modele);
    const r = ecrireUneDistance(face, p, cle, v, reperesDe(o.modele, o.id), { ...b, sauf: o.id, charge: chargeDe(o) });
    if ('auPlus' in r) return `${ecartEnClair(r.auPlus)} au plus`;
    if ('auMoins' in r) return `${ecartEnClair(r.auMoins)} au moins`;
    let neuf = objetPose(etirer(o, p, r.pose), face, r.pose, solY);
    if (vaSurUnAppui(o, dansLaPiece, solY)) {
      const la = cle === 'longueur' ? tenirSonAppui(neuf, o) : poserDevantLeMur(surPlace, o, r.pose)?.objet;
      if (!la || Math.abs(poseSurLeMur(face, la, solY).x - r.pose.x) > 0.005) return 'Pas la place ici';
      neuf = la;
    }
    essai.current = neuf;
    if (cle === 'longueur') tenus.tenir(neuf);
    else bougerLeTenu(neuf);
    setVif({ id: o.id, main: 'glisse', pose: poseSurLeMur(face, neuf, solY), jour: jourDe(neuf), doigt: { x: -999, y: -999 } });
    return null;
  };
  const finirLaCote = () => {
    saisie.current?.();
    const o = essai.current;
    essai.current = null;
    setVif(null);
    setCote(null);
    if (o) ecrire(o);
  };

  const finir = () => {
    poser.current();
    finirLaCote();
    haptic('succes');
    tenus.rendre();
    onFinir(cadres ? cadres[0].id : objet?.id);
  };

  relais.current = (x, y) => {
    if (cote) {
      finirLaCote();
      return;
    }
    const q = auMur(x, y);
    const surLeMur = q && q.x >= 0 && q.x <= face.len && q.y >= 0 && q.y <= face.plafond[0].h;
    setTeintes(false);
    setTiroirOuvert(null);
    setChoisi(null);
    if (!surLeMur) return;
    haptic('leger');
    ici.current = { x: q.x, y: q.y };
  };

  // ---------------------------------------------------------------------- dessin
  const hautTete = Math.max(marges.top, 20) + 4;
  const basBarre = Math.max(marges.bottom, 12);
  const tirant = !!vif && !cote;
  const pose = objet ? (vif?.id === objet.id ? vif.pose : poseSurLeMur(face, objet, solY)) : null;
  const rect = pose && contour(pose, vif?.id === objet!.id ? vif.jour : jourDe(objet!));
  /** Une porte ajoutée depuis, sur le plan : l'objet reste, et l'on dit ce qu'il couvre. */
  const devant = pose && objet && !vif ? baieSous(pose, reperesDe(objet.modele, objet.id)) : null;
  const aDire = mot ?? (devant ? `Devant ${devant.genre === 'fenetre' ? 'la fenêtre' : 'la porte'} : glissez-le à côté.` : null);
  const reglable = !!objet && !cadres && !estVerrouille(objet) && !!bornesDeLargeur(objet.modele);
  /*
    LE MUR VIENT À VOUS (vote 51). Un objet choisi, posé, ou qu'une distance écrite
    envoie hors de l'écran : la vue vient à lui, en un seul mouvement. Plus rien de
    choisi : elle recule. Jamais le doigt posé, et jamais pour ce qui se voit déjà.
  */
  const voile = useRef(new Animated.Value(0)).current;
  const fondre = (aller: () => void) => {
    if (!reduireLesAnimations()) return aller();
    Animated.timing(voile, { toValue: 1, duration: 110, useNativeDriver: true }).start(() => {
      aller();
      Animated.timing(voile, { toValue: 0, duration: 220, delay: 50, useNativeDriver: true }).start();
    });
  };
  const versLui = useRef<() => void>(() => {});
  versLui.current = () => {
    const suite = duDoigt.current;
    duDoigt.current = false;
    if (enMain.current) return;
    if (!pose || !rect) {
      if (!suite) onCadrer(null, fondre);
      return;
    }
    const loge = rect.x >= 24 && rect.x + rect.w <= layout.w - 24;
    // Lâché en vue, rien ne bouge ; à moitié dehors, la vue vient à lui.
    if (suite && loge) return;
    if (!ouvert.pres || !loge) onCadrer({ x: pose.x, w: pose.w }, fondre);
  };
  // Une distance qu'on écrit déplace l'objet sans la main : la vue le suit, il sortait de l'écran pendant qu'on tapait.
  const place = vif && !cote ? 'au doigt' : pose ? [objet!.id, pose.x, pose.w].join() : 'rien';
  const arrivee = useRef(false);
  useEffect(() => {
    if (place !== 'au doigt' && arrivee.current) versLui.current();
  }, [place]);
  // Bâti pendant le premier vol : il ne se montre qu'une fois devant le mur, puis ne s'en va plus.
  if (vue.posee) arrivee.current = true;
  const enVol = !vue.posee;
  const poignees = rect && reglable && !cote && (!tiroir || tiroir === 'regler') && !enVol && (!vif || vif.main !== 'glisse');
  /** Ce qu'une poignée prend sur l'objet : un cadre de vingt centimètres garde son milieu, pour le glisser. */
  const mord = rect ? Math.min(POIGNEE / 2, rect.w / 4) : 0;
  /** Le tiroir prend tout ce que le mur laisse ; devant un mur proche, il reste bas. */
  const hTiroir = ouvert.pres || tiroir !== 'poser' ? H_TIROIR + basBarre : Math.max(H_TIROIR + basBarre, layout.h - ouvert.pied - 24);
  const couvert = tiroir ? hTiroir : cote ? 320 : H_BARRE + basBarre + 8;
  const mx = rect ? rect.x + rect.w / 2 : 0;
  const raisons = vif
    ? [vif.x && { a: vif.x, w: vif.x.raison.length * 7.4 * grossi + 24 }, vif.y && { a: vif.y, w: vif.y.raison.length * 7.4 * grossi + 24 }].filter((x): x is { a: Aimant; w: number } => !!x)
    : [];
  const hPuce = 30 * grossi;
  const puces = rect
    ? raisons.map((r, i) => ({
        ...r,
        x: Math.min(layout.w - 16 - r.w, Math.max(16, (r.a.axe === 'x' ? aLEcran({ x: lieu(r.a, pose!, vif?.main), y: pose!.y }).sx : mx) - r.w / 2)),
        y: Math.max(hautTete + 52, rect.y - (i + 1) * (hPuce + 6) - (vif?.main === 'glisse' ? 20 : 40)),
      }))
    : [];
  const cotes =
    objet && pose && rect && (!tiroir || tiroir === 'regler') && !enVol
      ? cotesDuMur({
          face,
          pose,
          reperes: reperesDe(objet.modele, objet.id),
          distances: distancesDuMur(face, pose, reperesDe(objet.modele, objet.id), { sauf: objet.id, longueur: reglable && vif?.main !== 'glisse' })
            // La hauteur d'une lampe est celle de son meuble : elle ne s'écrit pas.
            .filter((k) => k.cle !== 'sol' || !vaSurUnAppui(objet, dansLaPiece, solY)),
          sauf: objet.id,
          versLEcran: (p) => aLEcran(p),
          objet: rect,
          prises: [
            ...puces.map((p) => ({ x: p.x, y: p.y, w: p.w, h: hPuce })),
            ...(poignees ? [rect.x, rect.x + rect.w].map((x) => ({ x: x - 12, y: rect.y + rect.h / 2 - 12, w: 24, h: 24 })) : []),
          ],
          doigt: tirant ? vif!.doigt : null,
          zone: { x0: 0, x1: layout.w, y0: hautTete + 48, y1: layout.h - couvert },
          ecrire: ecartEnClair,
          grossi,
        })
      : [];
  const trait = (k: string, a: { sx: number; sy: number }, b: { sx: number; sy: number }, o: { tirets?: boolean; bouts?: boolean } = {}) => {
    const l = Math.hypot(b.sx - a.sx, b.sy - a.sy) || 1;
    const [nx, ny] = [(-(b.sy - a.sy) / l) * 5, ((b.sx - a.sx) / l) * 5];
    const d =
      `M${a.sx} ${a.sy}L${b.sx} ${b.sy}` +
      (o.bouts ? [a, b].map((p) => `M${p.sx - nx} ${p.sy - ny}L${p.sx + nx} ${p.sy + ny}`).join('') : '');
    return (
      <React.Fragment key={k}>
        <Path d={d} stroke="#FFFFFF" strokeOpacity={0.85} strokeWidth={4.5} strokeLinecap="round" fill="none" />
        <Path d={d} stroke="#1F5BFF" strokeWidth={2} strokeLinecap="round" strokeDasharray={o.tirets ? '5 5' : TRAIT_PLEIN} fill="none" />
      </React.Fragment>
    );
  };
  const zoneDe = (o: ObjectData): Cadre => {
    const r = o.id === objet?.id && rect ? rect : contour(poseSurLeMur(face, o, solY), jourDe(o));
    const w = Math.max(44, r.w);
    // Petit, il se prend jusqu'à un doigt plus bas : la main ne le cache pas.
    const h = r.h < 44 ? r.h + 44 : r.h;
    return { x: r.x - (w - r.w) / 2, y: r.y, w, h };
  };
  const rayons = useMemo(rayonsDuMur, []);

  if (!arrivee.current) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="poser-au-mur">
      {/* Celui qu'on a choisi passe devant les autres : deux étagères proches se disputent la même place. */}
      {prises.map((p) => p.o).sort((a, b) => Number(a.id === objet?.id) - Number(b.id === objet?.id)).map((o) =>
        cote || enVol ? null : (
          <PriseAuMur key={o.id} testID={`objet-au-mur-${o.id}`} nom={cadresDe(o.id) ? `Mur de ${cadresDe(o.id)!.length} cadres` : nomDuMeuble(o)} indice="Touchez deux fois pour régler sa place" choisie={o.id === objet?.id} zone={zoneDe(o)} geste={gesteDe(o, 'glisse')} />
        ),
      )}
      <Svg width={layout.w} height={layout.h} style={StyleSheet.absoluteFill} pointerEvents="none">
        {rect && !enVol && (
          <Rect x={rect.x - 4} y={rect.y - 4} width={rect.w + 8} height={rect.h + 8} rx={7} fill="none" stroke={devant ? '#D92D20' : '#1F5BFF'} strokeWidth={2} />
        )}
        {raisons.map(({ a }, i) => {
          const v = lieu(a, pose!, vif?.main);
          const [p, q] = a.axe === 'x' ? [aLEcran({ x: v, y: a.de }), aLEcran({ x: v, y: a.a })] : [aLEcran({ x: a.de, y: v }), aLEcran({ x: a.a, y: v })];
          return <Line key={i} x1={p.sx} y1={p.sy} x2={q.sx} y2={q.sy} stroke="#1F5BFF" strokeWidth={2} strokeDasharray="6 5" />;
        })}
        {cotes.map((k) => (
          <React.Fragment key={k.cle}>
            {k.fil && trait(`${k.cle}-f`, k.fil.de, k.fil.a, { tirets: true })}
            {k.rappel && trait(`${k.cle}-r`, k.rappel.de, k.rappel.a, { tirets: true })}
            {trait(k.cle, k.de, k.a, { bouts: true })}
          </React.Fragment>
        ))}
      </Svg>
      {poignees &&
        rect &&
        (['gauche', 'droite'] as const).map((b) => (
          <PriseAuMur
            key={b}
            testID={`poignee-${b}`}
            nom={`Bout ${b === 'gauche' ? 'gauche' : 'droit'} : tirer pour changer la longueur`}
            zone={{ x: b === 'gauche' ? rect.x + mord - POIGNEE : rect.x + rect.w - mord, y: rect.y + rect.h / 2 - POIGNEE / 2, w: POIGNEE, h: POIGNEE }}
            geste={gesteDe(objet!, b)}>
            <View style={[s.poignee, { left: (b === 'gauche' ? POIGNEE - mord : mord) - 10 }]} />
          </PriseAuMur>
        ))}
      {puces.map((p, i) => (
        <View key={i} pointerEvents="none" style={[s.raison, { left: p.x, top: p.y, width: p.w, height: hPuce }]}>
          <Text style={s.raisonTexte} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.6}>{p.a.raison}</Text>
        </View>
      ))}
      {cotes.map((k) => {
        const e = k.etiquette;
        const debord = Math.max(4, (44 - e.h) / 2);
        return (
          <Presse
            key={k.cle}
            testID={`distance-${k.cle}`}
            disabled={tirant}
            hitSlop={{ top: debord, bottom: debord, left: 4, right: 4 }}
            style={[s.cote, { left: e.x, top: e.y, width: e.w, height: e.h, borderRadius: e.h / 2 }, cote === k.cle && s.coteEcrite]}
            accessibilityRole="button"
            accessibilityLabel={`${NOMS[k.cle]}, ${ecartEnClair(k.valeur)}`}
            accessibilityHint="Écrire une autre valeur"
            onPress={() => {
              if (estVerrouille(objet)) return dire('Cet objet est verrouillé.');
              haptic('leger');
              finirLaCote();
              setCote(k.cle);
            }}>
            <Text style={[s.coteTexte, cote === k.cle && s.coteTexteEcrite]} numberOfLines={1} maxFontSizeMultiplier={1.6}>
              {ecartEnClair(k.valeur)}
            </Text>
          </Presse>
        );
      })}

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.surface, opacity: voile }]} />

      {/* ---------------------------------------------------- les boutons */}
      <View style={[s.haut, { top: hautTete }]} pointerEvents="box-none">
        <Verre>
          <Presse style={s.rond} accessibilityRole="button" accessibilityLabel="Retour" accessibilityHint="Ce qui est posé reste" onPress={finir}>
            <BackChevron color={c.ink} />
          </Presse>
        </Verre>
        <Presse style={s.fini} accessibilityRole="button" accessibilityLabel="Terminer" onPress={finir} testID="finir-le-mur">
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path d={SOLAIRES.coche} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Presse>
      </View>
      {faits > 0 && !tirant && !cote && (
        <Verre style={[s.annuler, { bottom: couvert + 8 }]}>
          <Presse
            style={s.rond}
            accessibilityRole="button"
            accessibilityLabel="Annuler"
            onPress={() => {
              haptic('leger');
              useScanStore.getState().undo();
              setFaits((n) => n - 1);
            }}>
            <Svg width={21} height={21} viewBox="0 0 24 24">
              <Path d="M9 5 4 10l5 5M4 10h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke={c.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Presse>
        </Verre>
      )}
      {aDire && !cote && !tirant && (
        <View style={[s.mot, { bottom: couvert + 62 }]} pointerEvents="none">
          <Text style={s.motTexte} maxFontSizeMultiplier={1.4}>{aDire}</Text>
        </View>
      )}
      {!tirant && !cote && !tiroir && objet && (
        <Verre rayon={24} style={[s.barre, { bottom: basBarre }]}>
          {teintes ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.teintes}>
                {teintesDuMeuble(objet, useScanStore.getState().showTextures).map((t) => {
                  const prise = (objet.teinte ?? '').toLowerCase() === (t.cle === TEINTE_ORIGINE ? '' : t.hex.toLowerCase());
                  return (
                    <Presse key={t.cle} style={[s.teinte, prise && s.teintePrise]} accessibilityRole="button" accessibilityLabel={t.nom} accessibilityState={{ selected: prise }} onPress={() => teindre(t.cle, t.hex)}>
                      <View style={[s.teinteRond, { backgroundColor: t.hex }]} />
                    </Presse>
                  );
                })}
              </ScrollView>
              <CroixFermer nom="Fermer les couleurs" onFermer={() => setTeintes(false)} style={s.croixTeintes} />
            </>
          ) : (
            (
              [
                ['Régler', SOLAIRES.regler, () => setTiroirOuvert('regler'), !!cadres || objet.modele === ARTICLE || reglagesDuMeuble(objet).length > 0],
                ['Remplacer', SOLAIRES.meubler, () => setTiroirOuvert('remplacer'), true],
                ['Couleur', ICONE_PINCEAU, () => setTeintes(true), !cadres && laTeinteSeVoit(objet)],
                ['Dupliquer', SOLAIRES.dupliquer, doubler, true],
                ['Retirer', SOLAIRES.supprimer, retirer, true],
              ] as [string, string, () => void, boolean][]
            )
              .filter((x) => x[3])
              .map(([nom, icone, faire]) => (
                <Presse key={nom} style={s.action} accessibilityRole="button" accessibilityLabel={nom} accessibilityShowsLargeContentViewer accessibilityLargeContentTitle={nom} onPress={faire}>
                  <Svg width={22} height={22} viewBox="0 0 24 24">
                    <Path d={icone} fill={nom === 'Retirer' ? c.dangerTexte : c.ink} fillRule="evenodd" />
                  </Svg>
                  <Text style={[s.actionTexte, nom === 'Retirer' && s.danger]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={PLAFOND_BARRE}>{nom}</Text>
                </Presse>
              ))
          )}
        </Verre>
      )}
      {cote && objet && (
        <PaveDeCote key={cote} titre={NOMS[cote]} actuelle={ecartEnClair(cotes.find((k) => k.cle === cote)?.valeur ?? 0)} bas={marges.bottom} essayer={essayer} saisie={saisie} onFini={finirLaCote} />
      )}
      {tiroir === 'regler' && objet && !tirant && !cote && (
        <View style={[s.tiroir, { height: hTiroir }]} testID="regler-au-mur">
          <View style={s.tiroirTete}>
            <Text style={s.tiroirTitre} accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={1.3}>{cadres ? 'Mur de cadres' : nomDuMeuble(objet)}</Text>
            <CroixFermer onFermer={() => setTiroirOuvert(null)} />
          </View>
          <ScrollView key={objet.id} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: basBarre }}>
            <ReglagesMeuble meuble={objet} quoi={cadres ? 'Mur de cadres' : nomDuMeuble(objet)} marge={18} reglages={cadres && reglagesDeLEnsemble(cadres)} onRegler={regler} />
            {cadres || objet.modele === ARTICLE ? (
              <Presse
                style={s.separer}
                accessibilityRole="button"
                accessibilityLabel={cadres ? 'Séparer les cadres' : 'Choisir chaque cadre'}
                onPress={() => {
                  if (estVerrouille(objet)) return dire('Cet objet est verrouillé.');
                  haptic('leger');
                  if (!cadres) {
                    const p = poseSurLeMur(face, objet, solY);
                    return composerIci(DEPART, { x: p.x, y: p.y + p.h / 2 }, reperesDe(ARTICLE).filter((x) => x.id !== objet.id), [objet.id], []);
                  }
                  ecrireTous(separer(cadres));
                  setChoisi(cadres[0].id);
                  dire('Chaque cadre se déplace seul.');
                }}>
                <Text style={s.separerTexte} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{cadres ? 'Séparer les cadres' : 'Choisir chaque cadre'}</Text>
              </Presse>
            ) : null}
          </ScrollView>
        </View>
      )}
      {tiroir && tiroir !== 'regler' && !tirant && (
        <Tiroir
          titre={tiroir === 'remplacer' ? 'Remplacer' : 'Poser sur ce mur'}
          rayons={rayons}
          depart={objet?.modele}
          bas={basBarre}
          haut={hTiroir}
          onChoisir={choisir}
          onFermer={tiroir === 'remplacer' ? () => setTiroirOuvert(null) : undefined}
        />
      )}
    </View>
  );
}

/** Étirée par la gauche, une étagère garde en place ce qu'on y a posé. */
function etirer(o: ObjectData, avant: Pose, apres: Pose): ObjectData {
  if (!garnie(o.modele)) return o;
  const versLaGauche = avant.x - avant.w / 2 - (apres.x - apres.w / 2);
  return Math.abs(avant.w - apres.w) < 1e-6 ? o : { ...o, attributes: decorFixe(o.attributes, versLaGauche) };
}

/** Là où l'aimant se trace : un centre, un bord, un dessus. Un bout qu'on tire, c'est ce bout. */
function lieu(a: Aimant, p: Pose, main?: Main): number {
  if (main === 'gauche') return p.x - p.w / 2;
  if (main === 'droite') return p.x + p.w / 2;
  if (a.axe === 'x') return a.raison.startsWith('Bord gauche') ? a.v - p.w / 2 : a.raison.startsWith('Bord droit') ? a.v + p.w / 2 : a.v;
  return /^(Même haut que|Haut de la porte)/.test(a.raison) ? a.v + p.h : a.v;
}

/** Ce qu'une carte dit de sa taille. */
const coteDe = (i: CatalogItem) => (i.key === ARTICLE ? 'À composer' : ecartEnClair(i.w));
const H_TITRE = 36;
const CORPS_DU_NOM = 13;
const LIGNE_DU_NOM = 16;
/** Une carte : sa vignette, deux lignes de texte, son air. */
const hCarte = (grossi: number) => Math.round(82 + 36 * grossi);
type Ligne = { rayon: number; titre?: string; articles?: CatalogItem[]; h: number; y: number };

/**
 * TOUT CE QUI SE POSE, À LA SUITE (vote 51) — un seul défilement : un rayon de trois
 * objets ne laisse plus un écran blanc sous lui. Les mots du haut y mènent, et
 * disent où l'on est.
 */
function Tiroir({ titre, rayons, depart, bas, haut, onChoisir, onFermer }: {
  titre: string;
  rayons: ReturnType<typeof rayonsDuMur>;
  /** Remplacer un cadre ouvre les cadres. */
  depart?: string;
  bas: number;
  /** Sa hauteur (points). */
  haut: number;
  onChoisir: (i: CatalogItem) => void;
  onFermer?: () => void;
}) {
  const s = getStyles(useTheme());
  const { width, fontScale } = useWindowDimensions();
  const grossi = Math.min(fontScale, PLAFOND_BARRE);
  // En gros caractères, deux larges valent mieux que trois où « Bibliothèque » se casse.
  const parLigne = Math.max(grossi > 1.05 ? 2 : 3, Math.floor((width - 32 + 10) / (128 * grossi)));
  const largeur = Math.floor((width - 32 - 10 * (parLigne - 1)) / parLigne);
  const h = hCarte(grossi) + 10;
  const lignes = useMemo(() => {
    const out: Ligne[] = [];
    let y = 0;
    const ajouter = (l: Omit<Ligne, 'y'>) => {
      out.push({ ...l, y });
      y += l.h;
    };
    rayons.forEach((r, rayon) => {
      ajouter({ rayon, titre: r.nom, h: H_TITRE });
      for (let i = 0; i < r.articles.length; i += parLigne) {
        const articles = r.articles.slice(i, i + parLigne);
        // Un nom se lit entier : sa rangée prend une ligne de plus, les autres restent basses.
        const long = articles.some((a) => largeurDuMot(a.label) * CORPS_DU_NOM * grossi > largeur - 14);
        ajouter({ rayon, articles, h: h + (long ? Math.round(LIGNE_DU_NOM * grossi) : 0) });
      }
    });
    return out;
  }, [rayons, parLigne, h, largeur, grossi]);
  const debut = Math.max(0, rayons.findIndex((r) => r.articles.some((i) => i.key === depart)));
  const [rayon, setRayon] = useState(debut);
  const liste = useRef<FlatList<Ligne>>(null);
  const mots = useRef<ScrollView>(null);
  const placeDuMot = useRef<number[]>([]);
  /** Un mot touché mène son rayon en haut ; la liste qui file ne le dédit pas en route. */
  const vise = useRef<number | null>(null);
  const montrer = (i: number) => {
    setRayon(i);
    mots.current?.scrollTo?.({ x: Math.max(0, (placeDuMot.current[i] ?? 0) - 48), animated: true });
  };
  return (
    <View style={[s.tiroir, { height: haut }]} testID="tiroir-du-mur">
      <View style={s.tiroirTete}>
        <Text style={s.tiroirTitre} accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={1.3}>{titre}</Text>
        {onFermer ? <CroixFermer onFermer={onFermer} /> : null}
      </View>
      <ScrollView ref={mots} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rayons} style={s.rayonsCadre}>
        {rayons.map((r, i) => (
          <Presse
            key={r.nom}
            style={[s.rayon, i === rayon && s.rayonPris]}
            accessibilityRole="button"
            accessibilityLabel={r.nom}
            accessibilityState={{ selected: i === rayon }}
            onLayout={(e) => (placeDuMot.current[i] = e.nativeEvent.layout.x)}
            onPress={() => {
              haptic('leger');
              vise.current = i;
              montrer(i);
              liste.current?.scrollToIndex?.({ index: lignes.findIndex((l) => l.rayon === i), animated: !reduireLesAnimations() });
            }}>
            <Text style={[s.rayonTexte, i === rayon && s.rayonTextePris]} maxFontSizeMultiplier={PLAFOND_BARRE}>{r.nom}</Text>
          </Presse>
        ))}
      </ScrollView>
      <FlatList
        ref={liste}
        style={s.liste}
        data={lignes}
        keyExtractor={(l) => `${l.rayon}-${l.y}`}
        getItemLayout={(_d, index) => ({ length: lignes[index].h, offset: lignes[index].y, index })}
        initialScrollIndex={debut > 0 ? lignes.findIndex((l) => l.rayon === debut) : undefined}
        initialNumToRender={6}
        windowSize={5}
        contentContainerStyle={{ paddingBottom: bas }}
        scrollEventThrottle={32}
        onScrollBeginDrag={() => (vise.current = null)}
        onMomentumScrollEnd={() => (vise.current = null)}
        onScroll={(e) => {
          if (vise.current !== null) return;
          const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
          const bout = contentOffset.y + layoutMeasurement.height >= contentSize.height - 4;
          const l = [...lignes].reverse().find((x) => x.y <= contentOffset.y + H_TITRE) ?? lignes[0];
          const ou = bout ? rayons.length - 1 : l.rayon;
          if (ou !== rayon) montrer(ou);
        }}
        renderItem={({ item: l }) =>
          l.titre ? (
            <Text style={[s.rayonTitre, { height: l.h }]} accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{l.titre}</Text>
          ) : (
            <View style={[s.articles, { height: l.h }]}>
              {l.articles!.map((i) => (
                <Presse key={i.key} style={[s.article, { width: largeur, height: l.h - 10 }]} accessibilityRole="button" accessibilityLabel={`${i.label}, ${coteDe(i)}`} onPress={() => onChoisir(i)}>
                  <VignetteMeuble objet={{ id: i.key, category: i.category, modele: i.key, width: i.w, depth: i.d, height: i.h }} largeur={92} hauteur={60} />
                  <Text style={s.articleNom} numberOfLines={2} maxFontSizeMultiplier={PLAFOND_BARRE}>{i.label}</Text>
                  <Text style={s.articleCote} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{coteDe(i)}</Text>
                </Presse>
              ))}
            </View>
          )
        }
      />
    </View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    haut: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
    rond: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    fini: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.blue, alignItems: 'center', justifyContent: 'center' },
    annuler: { position: 'absolute', right: 12 },
    poignee: { position: 'absolute', top: POIGNEE / 2 - 10, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#1F5BFF' },
    raison: { position: 'absolute', borderRadius: 15, backgroundColor: '#1F5BFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
    raisonTexte: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
    cote: {
      position: 'absolute', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
      shadowColor: '#0B0D12', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    },
    coteEcrite: { backgroundColor: '#1F5BFF' },
    coteTexte: { color: '#1C56F5', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
    coteTexteEcrite: { color: '#FFFFFF' },
    mot: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
    motTexte: { color: '#FFFFFF', backgroundColor: 'rgba(11,13,18,0.86)', overflow: 'hidden', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14.5, fontWeight: '600', textAlign: 'center' },
    barre: { position: 'absolute', left: 12, right: 12, height: H_BARRE, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
    action: { flex: 1, height: H_BARRE, alignItems: 'center', justifyContent: 'center', gap: 4 },
    actionTexte: { color: c.ink, fontSize: 12, fontWeight: '600' },
    danger: { color: c.dangerTexte },
    teintes: { alignItems: 'center', paddingHorizontal: 6, gap: 2 },
    teinte: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: 'transparent' },
    teintePrise: { borderColor: c.blue },
    teinteRond: { alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: c.lineStrong },
    croixTeintes: { marginLeft: 6, marginRight: 6 },
    tiroir: {
      position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 12,
      shadowColor: '#0B0D12', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: -4 },
    },
    separer: { minHeight: 44, borderRadius: 22, marginTop: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceSunken, paddingHorizontal: 16 },
    separerTexte: { color: c.ink, fontSize: 15, fontWeight: '700' },
    tiroirTete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 8 },
    tiroirTitre: { flex: 1, color: c.ink, fontSize: 18, fontWeight: '700' },
    rayonsCadre: { flexGrow: 0, flexShrink: 0 },
    liste: { flex: 1 },
    rayons: { paddingHorizontal: 16, gap: 8, paddingBottom: 10 },
    rayon: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: c.surfaceSunken },
    rayonPris: { backgroundColor: c.blue },
    rayonTexte: { color: c.ink, fontSize: 14, fontWeight: '600' },
    rayonTextePris: { color: '#FFFFFF' },
    rayonTitre: { color: c.inkSoft, fontSize: 14, fontWeight: '700', paddingHorizontal: 18, paddingTop: 8 },
    articles: { flexDirection: 'row', paddingHorizontal: 16, gap: 10 },
    article: { borderRadius: radius.md, borderWidth: 1, borderColor: c.line, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4 },
    articleNom: { color: c.ink, fontSize: CORPS_DU_NOM, lineHeight: LIGNE_DU_NOM, fontWeight: '600', textAlign: 'center', marginTop: 2 },
    articleCote: { color: c.inkSoft, fontSize: 12.5 },
  }),
);
