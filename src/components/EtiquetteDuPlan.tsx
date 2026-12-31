import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, TurboModuleRegistry, View, type TurboModule } from 'react-native';
import { G, Line, Rect, Svg, Text as SvgText, type GProps } from 'react-native-svg';
import { plaqueDeCote, type Boite, type Place } from '../geometry/cotes';
import type { Pt } from '../geometry/floorplan';
import { CORPS_DES_COTES, ENCRE_MAX_DES_COTES, ENCRE_MAX_DES_NOMS, ENCRE_MAX_DU_CHOISI, remettreALEndroit } from '../ui/feuilleDuPlan';
import { reduireLesAnimations } from '../ui/useReduceMotion';

/**
 * CE QUI EST ÉCRIT SUR LE PLAN, chaque mot sur son petit papier à lui.
 *
 * Relevé du patron, vidéo à l'appui (30/12/2026) : « le zoom au relâché, les
 * traits changent de clarté ». Sous les doigts, le plan grossit d'un bloc, ses
 * mots avec. Un mot de trente points ne se lit pas mieux : il s'arrête à sa
 * taille de lecture. Mais s'il ne s'arrête qu'AU LÂCHER, il rapetisse d'un
 * coup, et tout ce qui se range autour avec lui.
 *
 * Il s'arrête donc PENDANT le geste. Chaque mot est accroché à un point du
 * plan (`monde`) ; une seule valeur, la CONTRE-ENCRE, le réduit autour de ce
 * point pendant que le plan grandit. C'est la puce graphique qui la mène : ni
 * le plan dessous, ni React ne travaillent. Au lâcher, il n'y a plus rien à
 * corriger.
 *
 * TROIS VUES, ET POURQUOI. Sous iOS, une vue dont le pilote natif a mené la
 * transformation n'écoute plus celle que React lui donne
 * (`RCTViewComponentView.mm`, `propKeysManagedByAnimated`) :
 *   — la vue du dehors n'est JAMAIS animée : sa place suit React, dans le même
 *     rendu que le nouveau cadrage ;
 *   — celle du milieu ne porte que la contre-encre, qui ne dépend que du zoom
 *     et ne se remet jamais à zéro : elle n'a rien à rattraper au lâcher. Son
 *     repos (`pose`) est compté dans la MÊME matrice : voir `MiseAuNet` ;
 *   — celle du dedans glisse ou se fond. Elles renaissent à chaque départ (`cle`) :
 *     sa première image est la bonne, avant même que le pilote s'en mêle.
 */

/** Le temps qu'un mot met à rejoindre sa place, à paraître ou à s'effacer (ms). */
export const DUREE_DU_MOT = 190;

interface P {
  x: number;
  y: number;
}

export interface CadreDesMots {
  /** Le zoom et l'angle posés ; change quand l'un des deux change, jamais quand le plan glisse. */
  vue: { zoom: number; rot: number };
  /** La taille des mots qui s'arrêtent à `max`. */
  encre: (max: number) => number;
  /** Autour de quoi la feuille s'agrandit, de combien, et de quel angle elle tourne : c'est ce qui place les mots. */
  centre: P;
  pas: number;
  tour: number;
  /** Du plan (mètres) à la feuille, et retour. */
  toPx: (p: Pt) => P;
  toMeters: (p: P) => Pt;
  /** La contre-encre, menée pendant le geste. Absente pour l'image partagée, qui ne bouge pas. */
  contre: (max: number) => Animated.Value | null;
  /** Change avec `contre` : la vue qu'elle menait renaît sur la neuve. */
  gen: number;
  net: MiseAuNet;
}
/** Combien de mots renaissent par image, et combien de temps on laisse au plan pour se poser (ms). */
const MOTS_PAR_IMAGE = 6;
const REPOS_DU_PLAN = DUREE_DU_MOT + 60;

/**
 * UN MOT AU REPOS N'EST NI AGRANDI NI RÉDUIT. Relevé du patron sur son iPhone
 * (31/12/2026) : après un zoom, « Chambre » se lisait en pavés flous. Une vue
 * l'agrandissait trois fois, la suivante le réduisait d'autant : le compte est
 * juste, mais si l'écran aplatit la couche entre les deux, il range le mot dans
 * une image trois fois trop petite, puis l'agrandit. Le navigateur, lui,
 * redessine : aucun de nos bancs ne pouvait le voir.
 *
 * La vue menée au pilote porte donc sa contre-encre ET son repos dans une seule
 * matrice, qui vaut 1. Le repos ne peut changer qu'en faisant renaître la vue :
 * au lâcher, le mot garde l'ancien, à la bonne taille, et renaît quand le plan
 * est posé, quelques-uns par image. Le lâcher ne coûte rien de plus, et un
 * nouveau geste fait tout attendre.
 */
export class MiseAuNet {
  private file = new Set<() => void>();
  private minuteur: ReturnType<typeof setTimeout> | undefined;
  private tenu = false;
  /** Rend de quoi y renoncer. */
  demander(renaitre: () => void): () => void {
    this.file.add(renaitre);
    this.dans(REPOS_DU_PLAN);
    return () => {
      this.file.delete(renaitre);
      if (this.file.size === 0) clearTimeout(this.minuteur);
    };
  }
  /** Les doigts sont sur le plan. */
  tenir() {
    this.tenu = true;
    clearTimeout(this.minuteur);
  }
  lacher() {
    this.tenu = false;
    if (this.file.size) this.dans(REPOS_DU_PLAN);
  }
  private dans(ms: number) {
    clearTimeout(this.minuteur);
    if (!this.tenu) this.minuteur = setTimeout(this.pas, ms);
  }
  private pas = () => {
    const lot = [...this.file].slice(0, MOTS_PAR_IMAGE);
    for (const renaitre of lot) {
      this.file.delete(renaitre);
      renaitre();
    }
    if (this.file.size) this.dans(16);
  };
}
export const CadreDesMotsContext = React.createContext<CadreDesMots | null>(null);
/** Voir `tourLuDuPlan` : à part, pour ne réveiller les cotes que si le plan a vraiment tourné. */
export const TourLuContext = React.createContext(0);

/** Une valeur menée par le pilote natif dès sa naissance, là où il y en a un (ni le navigateur, ni les épreuves). */
const PILOTE = !!(TurboModuleRegistry.get<TurboModule>('NativeAnimatedModule') ?? TurboModuleRegistry.get<TurboModule>('NativeAnimatedTurboModule'));
export function valeurDuPilote(v: number): Animated.Value {
  return PILOTE ? new Animated.Value(v, { useNativeDriver: true }) : new Animated.Value(v);
}

interface EtatDuMot {
  vue: CadreDesMots['vue'];
  monde: Pt;
  /** Du point d'accroche au milieu du mot, et l'angle du mot (degrés), tels qu'on les voit à l'encre 1. */
  ecart: P;
  angle: number;
  taille: number;
  mots: string;
}
const tourner = (p: P, r: number): P => ({ x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) });
/** Où un point du plan se voit, avant le glissement que porte la couche. */
const placer = (c: Pick<CadreDesMots, 'toPx' | 'centre' | 'pas' | 'tour'>, p: Pt): P => {
  const q = c.toPx(p);
  const d = tourner({ x: (q.x - c.centre.x) * c.pas, y: (q.y - c.centre.y) * c.pas }, c.tour);
  return { x: c.centre.x + d.x, y: c.centre.y + d.y };
};
export interface Depart {
  dx: number;
  dy: number;
  /** Degrés. */
  tour: number;
  ech: number;
  neuf: boolean;
}

/**
 * D'OÙ PART UN MOT AU LÂCHER, compté depuis sa place d'arrivée. Sous les
 * doigts, il a tourné et glissé avec le plan ; il part de là, au point près.
 * `null` : il y est déjà, le cas courant. `neuf` : ses mots ont changé, il
 * paraît au lieu de glisser.
 */
export function departDuMot(avant: EtatDuMot | null, apres: EtatDuMot, cadre: Pick<CadreDesMots, 'toPx' | 'centre' | 'pas' | 'tour'>, encre: number): Depart | null {
  if (!avant || avant.vue === apres.vue) return null;
  const r = apres.vue.rot - avant.vue.rot;
  const e = tourner(avant.ecart, r);
  const p = placer(cadre, avant.monde);
  const q = placer(cadre, apres.monde);
  // Un mot qui se retourne ne fait pas la roue : il se lit déjà dans l'autre sens.
  let tour = avant.angle + (r * 180) / Math.PI - apres.angle;
  tour -= 180 * Math.round(tour / 180);
  const d = {
    dx: p.x - q.x + (e.x - apres.ecart.x) * encre,
    dy: p.y - q.y + (e.y - apres.ecart.y) * encre,
    tour,
    ech: avant.taille / apres.taille,
    neuf: avant.mots !== apres.mots,
  };
  const enPlace = Math.hypot(d.dx, d.dy) < 0.5 && Math.abs(tour) < 0.2 && Math.abs(d.ech - 1) < 0.01;
  return enPlace && !d.neuf ? null : d;
}

/**
 * AGRANDIR SANS ÉPAISSIR. `scale` agrandit aussi en profondeur : iOS prend alors
 * la vue pour une vue en trois dimensions, et aplatit ce qu'elle porte dans une
 * image à SA taille avant de l'agrandir. En largeur et en hauteur seulement, le
 * mot reste net, sous les doigts comme au repos.
 */
export const aPlat = <T,>(k: T): [{ scaleX: T }, { scaleY: T }] => [{ scaleX: k }, { scaleY: k }];

/** Ce que la couche dit à ses mots : celui qui naît doit-il paraître en fondu, celui-ci s'en va-t-il ? */
const Passage = React.createContext<{ sort: boolean; fondu: { current: boolean } }>({ sort: false, fondu: { current: false } });

const POSEE = { cle: 0, t: null as Animated.Value | null, d: null as Depart | null, sort: false };

export function EtiquetteDuPlan(p: PropsDuMot) {
  // Un calque monté seul, hors du plan : le dessin, sans son papier.
  return useContext(CadreDesMotsContext) ? <Etiquette {...p} /> : <>{p.children}</>;
}

interface PropsDuMot {
  /** Le point du plan où le mot est accroché, sur la feuille : il se réduit autour de lui. */
  ancre: P;
  /** L'encombrement du dessin, sur la feuille. */
  boite: Boite;
  angle?: number;
  taille?: number;
  mots: string;
  /** Il reste droit à l'écran quand le plan tourne ; une cote, elle, suit son mur. */
  droit?: boolean;
  /** Où il s'arrête de grandir avec le plan (voir `BORNES_DES_MOTS`) ; un nom, sinon. */
  max?: number;
  /** Le dessin, en coordonnées de la feuille. */
  children: React.ReactNode;
}

const Etiquette = React.memo(function Etiquette({
  ancre,
  boite,
  angle = 0,
  taille = 1,
  mots,
  droit = false,
  max = ENCRE_MAX_DES_NOMS,
  children,
}: PropsDuMot) {
  const cadre = useContext(CadreDesMotsContext)!;
  const { sort, fondu } = useContext(Passage);
  const { vue, gen } = cadre;
  const encre = cadre.encre(max);
  const contre = cadre.contre(max);
  const incline = droit ? 0 : cadre.tour;
  // Un mot qui s'en va garde le dessin de la feuille d'avant : on le suit par son point du plan.
  const monde = useRef<Pt | null>(null);
  if (!sort || !monde.current) monde.current = cadre.toMeters(ancre);
  const ecart = { x: boite.x + boite.w / 2 - ancre.x, y: boite.y + boite.h / 2 - ancre.y };
  const etat: EtatDuMot = { vue, monde: monde.current, ecart: tourner(ecart, incline), angle: angle + (incline * 180) / Math.PI, taille, mots };
  const dernier = useRef<EtatDuMot | null>(null);
  const course = useRef(POSEE);
  // Une fois par lâcher : la vue change, le départ se relit.
  useMemo(() => {
    if (reduireLesAnimations()) return;
    const nait = !dernier.current && fondu.current;
    const d = sort ? null : nait ? { dx: 0, dy: 0, tour: 0, ech: 1, neuf: true } : departDuMot(dernier.current, etat, cadre, encre);
    if (d || (sort && !course.current.sort)) course.current = { cle: course.current.cle + 1, t: new Animated.Value(0), d, sort };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue, sort]);
  useLayoutEffect(() => {
    dernier.current = etat;
  });
  /** Ce qui ramène la contre-encre à 1 au zoom posé. */
  const pose = contre ? vue.zoom / encre : 1;
  const [net, setNet] = useState(0);
  const nee = useRef({ net, gen, cle: course.current.cle, pose });
  if (nee.current.net !== net || nee.current.gen !== gen || nee.current.cle !== course.current.cle) {
    // Il renaît à sa place : sa course est finie.
    if (nee.current.net !== net) course.current = { ...POSEE, cle: course.current.cle };
    nee.current = { net, gen, cle: course.current.cle, pose };
  }
  const reste = pose / nee.current.pose;
  const aRefaire = !sort && Math.abs(reste - 1) > 0.002;
  useEffect(() => (aRefaire ? cadre.net.demander(() => setNet((n) => n + 1)) : undefined), [aRefaire, vue, cadre.net]);
  const { cle, t, d } = course.current;
  useLayoutEffect(() => {
    if (!t) return;
    const a = Animated.timing(t, {
      toValue: 1,
      duration: DUREE_DU_MOT,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    a.start();
    return () => a.stop();
  }, [t]);

  const dedans = useMemo(() => {
    if (!t) return null;
    // La vue du dehors est déjà inclinée : le départ se compte dans son repère.
    const o = d ? tourner({ x: d.dx, y: d.dy }, -incline) : { x: 0, y: 0 };
    const de = (a: number, b: number) => t.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
    if (course.current.sort) return { opacity: de(1, 0) };
    // Des mots neufs paraissent à leur place : on ne fait pas glisser un autre texte.
    if (!d || d.neuf) return { opacity: t };
    return {
      transform: [
        { translateX: de(o.x, 0) },
        { translateY: de(o.y, 0) },
        { rotate: t.interpolate({ inputRange: [0, 1], outputRange: [`${d.tour}deg`, '0deg'] }) },
        ...aPlat(de(d.ech, 1)),
      ],
    };
    // L'inclinaison est celle du lâcher qui l'a fait partir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, d]);

  const q = placer(cadre, monde.current);
  // `react-native-svg` coupe une taille à l'entier : un papier de 13,2 points y réduirait son mot.
  const w = Math.ceil(boite.w * encre);
  const h = Math.ceil(boite.h * encre);
  // La vue du dehors a l'accroche en son milieu : c'est autour d'elle qu'elle se réduit.
  const rx = Math.abs(ecart.x) * encre + w / 2;
  const ry = Math.abs(ecart.y) * encre + h / 2;
  // Déplacé mais pas agrandi, un mot ne se redessine pas.
  const cadrage = `${boite.x - (w / encre - boite.w) / 2} ${boite.y - (h / encre - boite.h) / 2} ${w / encre} ${h / encre}`;
  const dessin = useMemo(
    () => (
      <Svg width={w} height={h} viewBox={cadrage}>
        {children}
      </Svg>
    ),
    [w, h, cadrage, children],
  );
  return (
    <View
      collapsable={false}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 2 * rx,
        height: 2 * ry,
        transform: [
          { translateX: q.x - rx },
          { translateY: q.y - ry },
          { rotate: `${incline}rad` },
          // 1 dès que le mot est au net.
          ...aPlat(reste),
        ],
      }}>
      <Animated.View
        key={`${gen}.${cle}.${net}`}
        style={[styles.plein, { width: 2 * rx, height: 2 * ry }, contre && { transform: [...aPlat(contre), ...aPlat(nee.current.pose)] }]}>
        <Animated.View
          style={[{ position: 'absolute', left: rx + ecart.x * encre - w / 2, top: ry + ecart.y * encre - h / 2, width: w, height: h }, dedans]}>
          {dessin}
        </Animated.View>
      </Animated.View>
    </View>
  );
});

/**
 * Ce que le doigt touche sous un mot. Les mots sont SOURDS : leur papier, sur
 * l'iPhone, garderait tout appui tombé dans son cadre. La cible vit dans la
 * toile du plan, à son rang, accrochée, réduite et redressée comme son mot ;
 * ses enfants se dessinent autour du point d'accroche.
 */
export function SousLeMot({ ancre, reduit, tour = 0, ...p }: { ancre: { x: number; y: number }; reduit: number; /** Radians. */ tour?: number } & Omit<GProps, 'transform'>) {
  return <G {...p} transform={`translate(${ancre.x} ${ancre.y}) rotate(${(tour * 180) / Math.PI}) scale(${reduit})`} />;
}

const styles = StyleSheet.create({ plein: { position: 'absolute', left: 0, top: 0 } });

/**
 * UNE COTE : son trait d'attache s'il en faut un, sa plaque, son chiffre. Elle
 * est accrochée au nu du mur qu'elle mesure (`place.pied`) : en se réduisant,
 * elle reste contre lui au lieu de s'en éloigner.
 */
export const CoteEcrite = React.memo(function CoteEcrite({
  place,
  angle: ecritA,
  texte,
  corps = 10,
  gras = '700',
  teinte,
  fond,
  voile = 1,
  marge = 0,
  rond = 3,
  trait,
}: {
  place: Place;
  angle: number;
  texte: string;
  corps?: number;
  gras?: '600' | '700' | '800';
  teinte: string;
  /** La teinte de la plaque, et son opacité. */
  fond: string;
  voile?: number;
  /** Ce que la plaque déborde de plus, en long. */
  marge?: number;
  rond?: number;
  /** La teinte du trait d'attache. */
  trait?: string;
}) {
  const angle = remettreALEndroit(ecritA, useContext(TourLuContext));
  const p = plaqueDeCote(texte, corps);
  const pw = p.w + 2 * marge;
  const r = (angle * Math.PI) / 180;
  const rx = (Math.abs(Math.cos(r)) * pw + Math.abs(Math.sin(r)) * p.h) / 2 + 1;
  const ry = (Math.abs(Math.sin(r)) * pw + Math.abs(Math.cos(r)) * p.h) / 2 + 1;
  const a = place.attache;
  const x0 = Math.min(place.x - rx, a ? a.x - 1 : Infinity);
  const y0 = Math.min(place.y - ry, a ? a.y - 1 : Infinity);
  const x1 = Math.max(place.x + rx, a ? a.x + 1 : -Infinity);
  const y1 = Math.max(place.y + ry, a ? a.y + 1 : -Infinity);
  const tourne = `rotate(${angle}, ${place.x}, ${place.y})`;
  return (
    <EtiquetteDuPlan
      ancre={a ?? place.pied ?? place}
      boite={{ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }}
      angle={angle}
      max={corps > CORPS_DES_COTES.totale ? ENCRE_MAX_DU_CHOISI : ENCRE_MAX_DES_COTES}
      taille={corps}
      mots={texte}>
      <G>
        {a ? <Line testID="attache-cote" x1={a.x} y1={a.y} x2={place.x} y2={place.y} stroke={trait ?? teinte} strokeWidth={0.8} /> : null}
        <Rect
          testID="plaque-de-cote"
          x={place.x - pw / 2}
          y={place.y - p.h / 2}
          width={pw}
          height={p.h}
          rx={rond}
          fill={fond}
          opacity={voile}
          transform={tourne}
        />
        <SvgText x={place.x} y={place.y + corps * 0.355} fill={teinte} fontSize={corps} fontWeight={gras} textAnchor="middle" transform={tourne}>
          {texte}
        </SvgText>
      </G>
    </EtiquetteDuPlan>
  );
});

/** Un mot de la couche : `cle` le suit d'un lâcher à l'autre. */
export interface MotDeLaCouche {
  cle: string;
  /** Où il est, sur la feuille. */
  en: P;
  mot: React.ReactElement;
}

/**
 * LA COUCHE DES COTES. Quand un zoom fait céder les longueurs de murs aux cotes
 * de détail, une douzaine de chiffres apparaissait en une image à la place de
 * trois autres. Ceux qui partent s'effacent, ceux qui viennent paraissent, et
 * ceux qui restent ne bougent pas.
 *
 * Seulement quand c'est la VUE qui a changé : une cote qu'on masque, un mur
 * qu'on retire disparaissent à l'instant.
 */
export function CoucheDesCotes({
  mots,
  donnees,
  pres,
}: {
  mots: MotDeLaCouche[];
  /** Le plan qu'elles cotent : s'il change, rien ne se fond. */
  donnees: object;
  /** Assez près de l'écran pour être montée ? */
  pres: (p: P) => boolean;
}) {
  const vue = useContext(CadreDesMotsContext)!.vue;
  const avant = useRef<{ mots: MotDeLaCouche[]; vue: object; donnees: object } | null>(null);
  const fondu = useRef(false);
  const [finis, setFinis] = useState<MotDeLaCouche[] | null>(null);
  const partants = useMemo(() => {
    const a = avant.current;
    const memePlan = !!a && a.donnees === donnees && a.vue !== vue;
    fondu.current = memePlan;
    if (!memePlan || reduireLesAnimations()) return SANS_MOTS;
    const restent = new Set(mots.map((m) => m.cle));
    const l = a.mots.filter((m) => !restent.has(m.cle));
    return l.length ? l : SANS_MOTS;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vue, donnees]);
  useLayoutEffect(() => {
    avant.current = { mots, vue, donnees };
    fondu.current = false;
  });
  useEffect(() => {
    if (partants === SANS_MOTS) return;
    const m = setTimeout(() => setFinis(partants), DUREE_DU_MOT + 20);
    return () => clearTimeout(m);
  }, [partants]);
  const presents = new Set(mots.map((m) => m.cle));
  const sortants = partants === finis ? SANS_MOTS : partants.filter((m) => !presents.has(m.cle));
  const reste = useMemo(() => ({ sort: false, fondu }), []);
  const sort = useMemo(() => ({ sort: true, fondu }), []);
  return (
    <>
      {[...sortants.map((m) => ({ ...m, p: sort })), ...mots.filter((m) => pres(m.en)).map((m) => ({ ...m, p: reste }))].map(({ cle, mot, p }) => (
        <Passage.Provider key={cle} value={p}>
          {mot}
        </Passage.Provider>
      ))}
    </>
  );
}
const SANS_MOTS: MotDeLaCouche[] = [];
