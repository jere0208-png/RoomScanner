/**
 * LE CALQUE QUI TRACE LES MURS — relevé du patron : « ajouter un mur
 * exactement là où on le souhaite », puis « "Dessiner" fait des erreurs si on
 * glisse le doigt et qu'on lâche ». Voir `geometry/traceMurs.ts` pour le
 * cerveau ; ici, le doigt et ce que l'œil voit.
 *
 *   — Un APPUI pose un coin là où tombe le doigt (aimant compris).
 *   — Un GLISSÉ tire un mur, de sous le doigt à sous le doigt. Une loupe
 *     montre à côté ce que le pouce cache. Un réticule levé au-dessus du
 *     doigt l'avait précédé : le mur ne suivait pas la main, on lâchait à
 *     côté.
 *   — Ce que le trait montre au moment de lâcher est ce qui se pose : le
 *     dessin et la pose lisent la même réponse (`lireLeGeste`).
 *
 * Il vit dans son propre composant : sa visée change à chaque image du
 * doigt, et rendre tout le plan à chaque image ferait ramer l'écran (voir
 * « maj-plan2d »). Seul ce calque se redessine.
 */
import React, { memo, useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Circle, ClipPath, Defs, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { epaisseurDe, pointOnSeg, type Pt, type WallSeg } from '../geometry/floorplan';
import { boutTenu, lireLeGeste, MUR_TIRE_MIN_PX, type DepartDuMur, type LectureDuGeste, type Visee } from '../geometry/traceMurs';
import { GLISSEMENT_MIN } from '../ui/geste';

type Px = { x: number; y: number };

const MOT_DE_L_ACCROCHE: Record<string, string> = {
  premier: 'Fermer la pièce',
  coin: 'Sur le coin',
  mur: 'Sur le mur',
  aligne: 'Aligné',
  equerre: 'À l’équerre',
  biais: 'À 45°',
};

const enMetres = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;

/** La loupe : son rayon, son grossissement, sa distance au doigt (points). */
const LOUPE_R = 46;
const LOUPE_X = 2;
const LOUPE_LOIN = 108;
/** La place de sa mention, au-dessus d'elle. */
const LOUPE_MOTS = 30;
/** Demi-largeur de la mention la plus longue (« 3,30 m · fermer la pièce »). */
const DEMI_MENTION = 86;
/** Un doigt qui reste posé demande à voir : la loupe paraît (ms). */
const TENU_MS = 220;

/**
 * OÙ POSER LA LOUPE : au-dessus du doigt, sinon de côté, et dessous en dernier
 * — c'est la main. Ramenée dans le plan visible, sans couvrir ni le doigt ni
 * le mur qu'on tire.
 */
export function placeDeLaLoupe(doigt: Px, origine: Px | null, zone: { gauche: number; droite: number; haut: number; bas: number }, but: Px | null = null): Px {
  const demi = LOUPE_R + 6;
  const borner = (v: number, min: number, max: number) => (max < min ? (min + max) / 2 : Math.max(min, Math.min(max, v)));
  const biais = LOUPE_LOIN * 0.75;
  const places = [
    [0, -LOUPE_LOIN],
    [-biais, -biais],
    [biais, -biais],
    [-LOUPE_LOIN, 0],
    [LOUPE_LOIN, 0],
    [-biais, biais + 20],
    [biais, biais + 20],
  ].map(([dx, dy]) => ({
    x: borner(doigt.x + dx, zone.gauche + demi, zone.droite - demi),
    y: borner(doigt.y + dy, zone.haut + LOUPE_R + LOUPE_MOTS, zone.bas - demi),
  }));
  const libre = (p: Px) => {
    if (Math.hypot(p.x - doigt.x, p.y - doigt.y) < LOUPE_R + 22) return false;
    if (!origine) return true;
    for (let i = 0; i <= 20; i++) {
      const x = origine.x + ((doigt.x - origine.x) * i) / 20;
      const y = origine.y + ((doigt.y - origine.y) * i) / 20;
      if (Math.hypot(x - p.x, y - p.y) < demi) return false;
      if (Math.abs(x - p.x) < DEMI_MENTION && y < p.y - LOUPE_R && y > p.y - LOUPE_R - LOUPE_MOTS) return false;
    }
    return true;
  };
  // Le premier coin, c'est lui qu'on cherche des yeux pour fermer.
  const montreLeBut = (p: Px) =>
    !but ||
    (Math.hypot(p.x - but.x, p.y - but.y) > demi + 8 &&
      !(Math.abs(p.x - but.x) < DEMI_MENTION && Math.abs(p.y - LOUPE_R - LOUPE_MOTS / 2 - but.y) < LOUPE_MOTS));
  return places.find((p) => libre(p) && montreLeBut(p)) ?? places.find(libre) ?? places[0];
}

export interface CalqueTraceProps {
  largeur: number;
  hauteur: number;
  mapping: {
    scale: number;
    toPx: (p: Pt) => { x: number; y: number };
    toMeters: (px: { x: number; y: number }) => Pt;
  };
  walls: WallSeg[];
  coins: Pt[];
  aimant: boolean;
  /** L'orientation du logement (`planFrameAngle`). */
  cadre: number;
  /** Écran → cadre du plan (voir `pointDuCadre` de l'éditeur). */
  versCadre: (e: GestureResponderEvent) => { x: number; y: number };
  /** Un coin est posé ; `depart` : un mur est tiré, et voici d'où. */
  onCoin: (v: Visee, depart?: DepartDuMur) => void;
  /** Ce que l'en-tête et la barre laissent voir du plan : rien ne se pose dessous. */
  marges?: { haut: number; bas: number };
  /** Un second doigt est posé : le geste est au plan, rien ne se pose. */
  plusieursDoigts?: () => boolean;
  couleurs: { trait: string; accroche: string; texte: string; fond: string; mur?: string };
}

export const CalqueTrace = memo(function CalqueTrace({
  largeur,
  hauteur,
  mapping,
  walls,
  coins,
  aimant,
  cadre,
  versCadre,
  onCoin,
  marges,
  plusieursDoigts,
  couleurs,
}: CalqueTraceProps) {
  const [vu, setVu] = useState<{ doigt: Px; montre: boolean; lu: LectureDuGeste } | null>(null);
  /** L'évènement de la pose et le dernier suivi : relus DANS LE CADRE à chaque fois, voir `lire`. */
  const pose = useRef<GestureResponderEvent | null>(null);
  const suivi = useRef<GestureResponderEvent | null>(null);
  /** Il a glissé assez pour tirer un mur. Une fois vrai, vrai jusqu'au lâcher. */
  const tire = useRef(false);
  /** Le doigt est resté posé : voir `TENU_MS`. */
  const tenu = useRef(false);
  const attente = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (attente.current) clearTimeout(attente.current);
    },
    [],
  );

  const zone = { gauche: 0, droite: largeur, haut: marges?.haut ?? 0, bas: hauteur - (marges?.bas ?? 0) };
  /*
    LE TRAIT NE SORT PAS DE CE QU'ON VOIT. Lâché sur la barre ou hors de
    l'écran, le coin se posait dessous, introuvable : le mur s'arrête au bord.
  */
  const visible = (p: Px): Px =>
    zone.bas - zone.haut < 80
      ? p
      : { x: Math.max(zone.gauche, Math.min(zone.droite, p.x)), y: Math.max(zone.haut, Math.min(zone.bas, p.y)) };

  /*
    LE GESTE SE RELIT EN ENTIER À CHAQUE PAS, la pose comprise. L'appui part
    avant `onTouchStart`, qui mesure la place du cadre : une pose convertie
    une fois pour toutes lisait la place d'avant (126 points trop bas au
    premier appui).
  */
  const lire = (): { doigt: Px; montre: boolean; lu: LectureDuGeste } | null => {
    const a = pose.current;
    const b = suivi.current;
    if (!a || !b) return null;
    const p = visible(versCadre(a));
    const doigt = visible(versCadre(b));
    const depuis = mapping.toMeters(p);
    /*
      LA COURSE DU DOIGT SE COMPTE DANS LA PAGE. Comptée dans le cadre, elle
      ajoutait au doigt ce dont le cadre venait de se corriger.
    */
    const course = Math.hypot(b.nativeEvent.pageX - a.nativeEvent.pageX, b.nativeEvent.pageY - a.nativeEvent.pageY);
    // Qui tient un bout du tracé tire dès qu'il glisse ; ailleurs, il en faut plus.
    if (course > (boutTenu(depuis, coins, mapping.scale) ? GLISSEMENT_MIN : MUR_TIRE_MIN_PX)) tire.current = true;
    return {
      doigt,
      montre: tire.current || tenu.current,
      lu: lireLeGeste({
        pose: depuis,
        doigt: mapping.toMeters(doigt),
        tire: tire.current,
        coins,
        walls,
        parMetre: mapping.scale,
        aimant,
        cadre,
      }),
    };
  };
  const finir = () => {
    pose.current = null;
    suivi.current = null;
    tire.current = false;
    tenu.current = false;
    if (attente.current) clearTimeout(attente.current);
    attente.current = null;
    setVu(null);
  };
  // Le minuteur part d'un rendu et sonne dans un autre : il lit celui du jour.
  const lireRef = useRef(lire);
  lireRef.current = lire;

  const lu = vu?.lu ?? null;
  const px = coins.map((p) => mapping.toPx(p));
  /*
    UN APPUI BREF NE MONTRE QUE SA CROIX. Le mur visé se dessinait dès la
    pose, depuis le dernier coin : au départ d'un mur tiré d'ailleurs, une
    diagonale traversait l'écran le temps d'un éclair.
  */
  const origine = vu?.montre && lu?.origine && !lu.rien ? mapping.toPx(lu.origine) : null;
  // Rien ne se poserait : le trait s'efface, au lieu de promettre un mur.
  const vise = lu && !lu.rien ? mapping.toPx(lu.visee.p) : null;
  const visee = lu && !lu.rien ? lu.visee : null;
  const mot = visee?.accroche ? MOT_DE_L_ACCROCHE[visee.accroche] : null;
  // L'angle ne se dit que s'il apprend quelque chose : droit, « À l'équerre » suffit.
  const angle = visee?.angle ?? 90;
  const etiquette =
    origine && visee && visee.longueur
      ? `${enMetres(visee.longueur)}${Math.abs(angle - 90) < 0.5 || angle > 179.5 ? '' : ` · ${Math.round(angle)}°`}`
      : null;
  const but = coins.length >= 2 && visee?.accroche !== 'premier' ? mapping.toPx(coins[0]) : null;
  const loupe = vu?.montre && vise ? placeDeLaLoupe(vu.doigt, origine, zone, but) : null;

  const trace = (
    <G>
      {px.length >= 2 && (
        <Polyline
          points={px.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke={couleurs.trait}
          strokeWidth={4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {px.map((p, i) => (
        <Circle key={`coin-${i}`} cx={p.x} cy={p.y} r={i === 0 ? 6 : 4.5} fill={couleurs.trait} />
      ))}
      {/* Le mur tiré d'un point neuf : son départ se voit. */}
      {origine && lu?.depart.de === 'neuf' && <Circle cx={origine.x} cy={origine.y} r={6} fill={couleurs.trait} />}
      {origine && vise && (
        <Line
          x1={origine.x}
          y1={origine.y}
          x2={vise.x}
          y2={vise.y}
          stroke={couleurs.trait}
          strokeWidth={4}
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
      )}
    </G>
  );
  const croix = vise && (
    <G>
      <Circle cx={vise.x} cy={vise.y} r={15} fill="none" stroke={mot ? couleurs.accroche : couleurs.texte} strokeWidth={2} />
      <Line x1={vise.x - 7} y1={vise.y} x2={vise.x + 7} y2={vise.y} stroke={couleurs.texte} strokeWidth={1.2} />
      <Line x1={vise.x} y1={vise.y - 7} x2={vise.x} y2={vise.y + 7} stroke={couleurs.texte} strokeWidth={1.2} />
    </G>
  );
  /** Un mot sur sa plaque : lisible sur un mur, une cote ou un meuble. */
  const mention = (texte: string, x: number, y: number) => {
    const corps = 14;
    const l = texte.length * corps * 0.56 + 14;
    // Une loupe près du bord ne coupe pas son mot.
    const cx = Math.max(zone.gauche + l / 2, Math.min(zone.droite - l / 2, x));
    return (
      <G>
        <Rect x={cx - l / 2} y={y - 11} width={l} height={22} rx={11} fill={couleurs.fond} opacity={0.94} />
        <SvgText x={cx} y={y + corps * 0.36} fontSize={corps} fontWeight="700" fill={couleurs.texte} textAnchor="middle">
          {texte}
        </SvgText>
      </G>
    );
  };

  /*
    LA FEUILLE BLANCHE DIT QUOI FAIRE — la consigne, en petit en bas, ne se
    lisait pas : on arrivait devant du blanc. Un trait et son doigt, au milieu,
    jusqu'au premier appui.
  */
  const milieuDuPlan = { x: largeur / 2, y: zone.haut + (zone.bas - zone.haut) * 0.42 };
  const invite = !vu && coins.length === 0 && walls.length === 0 && zone.bas - zone.haut > 160 && (
    <G>
      <Line
        x1={milieuDuPlan.x - 70}
        y1={milieuDuPlan.y}
        x2={milieuDuPlan.x + 70}
        y2={milieuDuPlan.y}
        stroke={couleurs.trait}
        strokeWidth={4}
        strokeDasharray="7 6"
        strokeLinecap="round"
        opacity={0.45}
      />
      <Circle cx={milieuDuPlan.x - 70} cy={milieuDuPlan.y} r={6} fill={couleurs.trait} />
      <Circle cx={milieuDuPlan.x + 70} cy={milieuDuPlan.y} r={18} fill={couleurs.trait} opacity={0.18} />
      <Circle cx={milieuDuPlan.x + 70} cy={milieuDuPlan.y} r={6} fill={couleurs.trait} />
      <SvgText x={milieuDuPlan.x} y={milieuDuPlan.y + 48} fontSize={17} fontWeight="600" fill={couleurs.texte} textAnchor="middle">
        Tirez un mur du doigt
      </SvgText>
    </G>
  );

  return (
    <G>
      {invite}
      {trace}
      {/* Le premier coin s'offre pour refermer la pièce. */}
      {px.length >= 3 && (
        <Circle
          cx={px[0].x}
          cy={px[0].y}
          r={13}
          fill="none"
          stroke={couleurs.accroche}
          strokeWidth={2}
          strokeDasharray="4 3"
        />
      )}
      {croix}
      {/*
        LA LOUPE — le point visé est sous le pouce. Elle montre les murs, le
        tracé et la croix, grossis deux fois : assez pour voir l'accroche se
        faire, et rien de lourd à redessiner à chaque image.
      */}
      {loupe && vise && (
        <G>
          <Defs>
            <ClipPath id="loupe-du-trace">
              <Circle cx={loupe.x} cy={loupe.y} r={LOUPE_R} />
            </ClipPath>
          </Defs>
          <Circle cx={loupe.x} cy={loupe.y} r={LOUPE_R} fill={couleurs.fond} />
          <G clipPath="url(#loupe-du-trace)">
            <G transform={`translate(${loupe.x - vise.x * LOUPE_X} ${loupe.y - vise.y * LOUPE_X}) scale(${LOUPE_X})`}>
              {walls
                .filter(
                  (w) =>
                    w.type === 'wall' &&
                    pointOnSeg(visee!.p, w.a, w.b).dist * mapping.scale < LOUPE_R / LOUPE_X + epaisseurDe(w) * mapping.scale,
                )
                .map((w) => {
                  const a = mapping.toPx(w.a);
                  const b = mapping.toPx(w.b);
                  return (
                    <Line
                      key={w.id}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={couleurs.mur ?? couleurs.texte}
                      strokeWidth={epaisseurDe(w) * mapping.scale}
                      strokeLinecap="square"
                      opacity={0.35}
                    />
                  );
                })}
              {trace}
            </G>
            <Line x1={loupe.x - 9} y1={loupe.y} x2={loupe.x + 9} y2={loupe.y} stroke={couleurs.texte} strokeWidth={1.4} />
            <Line x1={loupe.x} y1={loupe.y - 9} x2={loupe.x} y2={loupe.y + 9} stroke={couleurs.texte} strokeWidth={1.4} />
          </G>
          <Circle cx={loupe.x} cy={loupe.y} r={LOUPE_R} fill="none" stroke={mot ? couleurs.accroche : couleurs.texte} strokeWidth={2} opacity={mot ? 1 : 0.35} />
          {(etiquette || mot) &&
            mention(
              etiquette && mot ? `${etiquette} · ${mot[0].toLowerCase()}${mot.slice(1)}` : (etiquette ?? mot!),
              loupe.x,
              loupe.y - LOUPE_R - 16,
            )}
        </G>
      )}
      {/*
        LA CAPTURE, PAR-DESSUS TOUT : on pose un coin sans risquer
        d'attraper un mur ou un meuble en chemin (comme le calque de pose).
      */}
      <Rect
        x={0}
        y={0}
        width={largeur}
        height={hauteur}
        fill="transparent"
        accessibilityLabel="Tracer un mur"
        onPressIn={(e: GestureResponderEvent) => {
          finir();
          pose.current = e;
          suivi.current = e;
          attente.current = setTimeout(() => {
            tenu.current = true;
            setVu(lireRef.current());
          }, TENU_MS);
          setVu(lire());
        }}
        onResponderMove={(e: GestureResponderEvent) => {
          if (!pose.current) return;
          if (plusieursDoigts?.()) return finir();
          suivi.current = e;
          setVu(lire());
        }}
        /* LE PLAN REPREND LA MAIN (deux doigts) : on zoome, on ne pose rien. */
        onResponderTerminate={finir}
        onPressOut={() => {
          /*
            SUR LE DERNIER POINT SUIVI, pas sur celui du lâcher : un doigt qui
            se lève roule de quelques points, et le coin quittait l'endroit
            où on le voyait.
          */
          const fin = plusieursDoigts?.() ? null : lire();
          const tirait = tire.current;
          finir();
          if (fin && !fin.lu.rien) onCoin(fin.lu.visee, tirait ? fin.lu.depart : undefined);
        }}
      />
    </G>
  );
});
