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
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { GestureResponderEvent } from 'react-native';
import { Circle, ClipPath, Defs, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { epaisseurDe, pointOnSeg, type Pt, type WallSeg } from '../geometry/floorplan';
import { aireSignee, boutTenu, courseDUnMur, lireLeGeste, longueurAuNu, MUR_TIRE_MIN_PX, PORTEE_AIMANT_PX, suitLeMur, viser, type DepartDuMur, type LectureDuGeste, type Repere, type Visee } from '../geometry/traceMurs';
import { plaqueDeCote } from '../geometry/cotes';
import { useAstuce } from '../ui/astuce';
import { CORPS_DES_COTES, lectureDuTrait } from '../ui/feuilleDuPlan';
import { APPUI_MAX_MS, GLISSEMENT_MIN, placeDuDoigt, type PlaceDuDoigt } from '../ui/geste';

type Px = { x: number; y: number };

const MOT_DE_L_ACCROCHE: Record<string, string> = {
  premier: 'Fermer la pièce',
  coin: 'Sur le coin',
  mur: 'Sur le mur',
  aligne: 'Aligné',
  equerre: 'Droit',
  biais: 'À 45°',
};

/**
 * UNE LONGUEUR ET UNE SEULE CHOSE DE PLUS, la plus utile : à quoi l'on touche,
 * sinon le passage qui reste, sinon que le mur est droit, sinon son angle.
 * « 82° · à l'équerre » disait les deux, et se contredisait.
 */
export function mentionDuMur(v: Visee): string {
  const l = enMetres(v.longueur ?? 0);
  const mot = v.accroche ? MOT_DE_L_ACCROCHE[v.accroche] : null;
  if (v.passage !== undefined) return `${l} · passage ${enMetres(v.passage)}`;
  if (mot) return `${l} · ${mot[0].toLowerCase()}${mot.slice(1)}`;
  return v.angle === null || v.angle > 179.5 ? l : `${l} · ${Math.round(v.angle)}°`;
}
/** « à 1,20 m de l'angle » : la place d'un départ pris sur un mur. */
export const mentionDuDepart = (r: Repere) => `à ${enMetres(r.distance)} ${r.libre ? 'du bout' : 'de l’angle'}`;

const enMetres = (v: number) => `${v.toFixed(2).replace('.', ',')} m`;

/** La loupe : son rayon, son grossissement, sa distance au doigt (points). */
const LOUPE_R = 46;
const LOUPE_X = 2;
const LOUPE_LOIN = 108;
/** La place de sa mention, au-dessus d'elle. */
const LOUPE_MOTS = 30;
/** Demi-largeur de la mention la plus longue (« 3,30 m · passage 0,90 m »). */
const DEMI_MENTION = 96;
/** Du trait au milieu du chiffre d'un mur posé (points) : il ne touche ni le trait, ni un mur du plan. */
const ECART_COTE = 11;
/** Ce que la pulpe du doigt cache autour d'elle (points). */
const SOUS_LE_DOIGT = 24;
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

interface CoteDuTrace {
  x: number;
  y: number;
  angle: number;
  texte: string;
  /** Trois points de son mot : ses deux bouts et son milieu. */
  mot: Px[];
}

/**
 * CHAQUE MUR POSÉ GARDE SA LONGUEUR — choix n° 22 : elle ne se lisait qu'à la
 * loupe, et le mur suivant commencé, on ne savait plus ce que faisait le
 * précédent. Écrite dehors, où la pièce qu'on trace n'a rien ; dedans si un mur
 * y passe déjà : sans plaque, elle ne se lirait pas dessus. Ni l'un ni l'autre,
 * ou un mur plus court que son mot : elle se tait.
 */
function cotesDuTrace(coins: Pt[], walls: WallSeg[], mapping: CalqueTraceProps['mapping'], corps: number): CoteDuTrace[] {
  const px = coins.map((p) => mapping.toPx(p));
  // À l'écran, le tour laisse son dehors d'un seul côté de tous ses murs.
  const tour = aireSignee(px.map((p) => ({ x: p.x, z: p.y })));
  const traits = [
    ...px.slice(1).map((b, i) => ({ a: px[i], b, demi: 2 })),
    ...walls.map((w) => ({ a: mapping.toPx(w.a), b: mapping.toPx(w.b), demi: (epaisseurDe(w) * mapping.scale) / 2 })),
  ];
  const enPt = (p: Px): Pt => ({ x: p.x, z: p.y });
  return px.slice(1).flatMap((b, i) => {
    const a = px[i];
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const texte = enMetres(longueurAuNu(coins[i], coins[i + 1], walls));
    const { w, h } = plaqueDeCote(texte, corps);
    if (L < w + 8) return [];
    const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
    const { angle, n } = lectureDuTrait(a, b);
    // Un mur seul n'a pas de dehors : au-dessus, comme un refend.
    const s = Math.abs(tour) < 1 ? 1 : (u.y * n.x - u.x * n.y) * tour > 0 ? 1 : -1;
    for (const cote of [s, -s]) {
      const x = (a.x + b.x) / 2 + n.x * cote * ECART_COTE;
      const y = (a.y + b.y) / 2 + n.y * cote * ECART_COTE;
      const mot = [-1, 0, 1].map((k) => ({ x: x + (u.x * k * w) / 2, y: y + (u.y * k * w) / 2 }));
      if (mot.every((p) => traits.every((t) => pointOnSeg(enPt(p), enPt(t.a), enPt(t.b)).dist > t.demi + h / 2))) return [{ x, y, angle, texte, mot }];
    }
    return [];
  });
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
  /** L'épaisseur du mur à venir (m). */
  epaisseur?: number;
  /** Écran → cadre du plan (voir `pointDuCadre` de l'éditeur). */
  versCadre: (e: PlaceDuDoigt) => { x: number; y: number };
  /** Un coin est posé ; `depart` : un mur est tiré, et voici d'où. */
  onCoin: (v: Visee, depart?: DepartDuMur) => void;
  /** Ce que l'en-tête et la barre laissent voir du plan : rien ne se pose dessous. */
  marges?: { haut: number; bas: number };
  /** Un second doigt est posé : le geste est au plan, rien ne se pose. */
  plusieursDoigts?: () => boolean;
  couleurs: { trait: string; accroche: string; texte: string; fond: string; mur?: string; cote?: string };
  /** Le corps des cotes du plan, au zoom du moment. */
  corpsDesCotes?: number;
}

export const CalqueTrace = memo(function CalqueTrace({
  largeur,
  hauteur,
  mapping,
  walls,
  coins,
  aimant,
  cadre,
  epaisseur,
  versCadre,
  onCoin,
  marges,
  plusieursDoigts,
  couleurs,
  corpsDesCotes = CORPS_DES_COTES.mur,
}: CalqueTraceProps) {
  const [vu, setVu] = useState<{ doigt: Px; montre: boolean; lu: LectureDuGeste } | null>(null);
  /** Où le doigt s'est posé, et où il est : relus DANS LE CADRE à chaque fois, voir `lire`. */
  const pose = useRef<PlaceDuDoigt | null>(null);
  const debut = useRef(0);
  const suivi = useRef<PlaceDuDoigt | null>(null);
  /** Il a glissé assez pour tirer un mur. Une fois vrai, vrai jusqu'au lâcher. */
  const tire = useRef(false);
  /** Le mur d'où l'on part : le départ glisse sur lui tant qu'on le longe. */
  const rail = useRef<WallSeg | null>(null);
  /** Le doigt est resté posé : voir `TENU_MS`. */
  const tenu = useRef(false);
  const attente = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (attente.current) clearTimeout(attente.current);
      useAstuce.getState().retenir(false);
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
    // Qui tient un bout du tracé tire dès qu'il glisse ; ailleurs, il en faut plus, ou qu'il y mette le temps.
    const assez = boutTenu(depuis, coins, mapping.scale) ? GLISSEMENT_MIN : Date.now() - debut.current < APPUI_MAX_MS ? MUR_TIRE_MIN_PX : courseDUnMur(mapping.scale);
    if (course > assez) tire.current = true;
    const lu = lireLeGeste({
      pose: depuis,
      // Tant qu'on règle un départ, c'est LUI qu'on montre : lu sous le doigt, il
      // disait 1,20 et la cloison partait de 1,15.
      doigt: rail.current && !tire.current ? depuis : mapping.toMeters(doigt),
      tire: tire.current,
      coins,
      walls,
      parMetre: mapping.scale,
      aimant,
      cadre,
      epaisseur,
    });
    // Sur un mur, sa place se lit dès que le doigt se pose : c'est elle qu'on règle.
    return { doigt, montre: tire.current || tenu.current || !!lu.visee.repere, lu };
  };
  /*
    LE DÉPART SE RÈGLE EN GLISSANT LE LONG DU MUR, et reste où le doigt le
    quitte. Seulement sans tracé ouvert : ailleurs, un appui sur un mur est le
    coin suivant du tracé.
  */
  const longer = (place: PlaceDuDoigt) => {
    const a = pose.current;
    if (!a || tire.current || !aimant || coins.length > 0) return;
    const depuis = mapping.toMeters(visible(versCadre(a)));
    if (!rail.current) {
      const v = viser(depuis, [], walls, PORTEE_AIMANT_PX / mapping.scale);
      rail.current = (v.accroche === 'mur' && walls.find((w) => w.id === v.murId)) || null;
    }
    if (rail.current && suitLeMur(depuis, mapping.toMeters(visible(versCadre(place))), rail.current, mapping.scale)) pose.current = place;
  };
  const finir = () => {
    pose.current = null;
    suivi.current = null;
    rail.current = null;
    tire.current = false;
    tenu.current = false;
    if (attente.current) clearTimeout(attente.current);
    attente.current = null;
    useAstuce.getState().retenir(false);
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
  const etiquette = !visee ? null : origine && visee.longueur ? mentionDuMur(visee) : visee.repere ? mentionDuDepart(visee.repere) : mot;
  /** D'où part le mur, compté depuis l'angle : le bout de mur qu'on mesure. */
  const depuis = vu?.montre && lu?.repere && !lu.rien ? { coin: mapping.toPx(lu.repere.coin), pose: origine ?? vise! } : null;
  const but = coins.length >= 2 && visee?.accroche !== 'premier' ? mapping.toPx(coins[0]) : null;
  const loupe = vu?.montre && vise ? placeDeLaLoupe(vu.doigt, origine ?? depuis?.coin ?? null, zone, but) : null;

  const cotes = useMemo(() => cotesDuTrace(coins, walls, mapping, corpsDesCotes), [coins, walls, mapping, corpsDesCotes]);
  /** Sous le doigt ou la loupe (son mot compris), une longueur ne ferait que dépasser. */
  const cachee = (c: CoteDuTrace) =>
    !!vu &&
    c.mot.some(
      (p) =>
        Math.hypot(p.x - vu.doigt.x, p.y - vu.doigt.y) < SOUS_LE_DOIGT ||
        (!!loupe &&
          (Math.hypot(p.x - loupe.x, p.y - loupe.y) < LOUPE_R + corpsDesCotes ||
            (Math.abs(p.x - loupe.x) < DEMI_MENTION && p.y < loupe.y && p.y > loupe.y - LOUPE_R - LOUPE_MOTS - corpsDesCotes))),
    );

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
    LA FEUILLE BLANCHE MONTRE QUOI FAIRE — la consigne, en petit en bas, ne se
    lisait pas : on arrivait devant du blanc. Un trait et son doigt, au milieu,
    jusqu'au premier appui. Le geste se voit ; les mots sont dans la barre, une
    seule fois.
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
    </G>
  );

  return (
    <G>
      {invite}
      {/* La cote du départ se montre sur le mur : on voit DE QUEL angle elle part. */}
      {depuis && (
        <G>
          {/* Sur son liseré clair : bleu sur le noir d'un mur, elle ne se voyait pas. */}
          {[7, 3].map((l) => (
            <Line
              key={l}
              x1={depuis.coin.x}
              y1={depuis.coin.y}
              x2={depuis.pose.x}
              y2={depuis.pose.y}
              stroke={l === 7 ? couleurs.fond : couleurs.trait}
              strokeWidth={l}
              strokeLinecap="round"
            />
          ))}
        </G>
      )}
      {trace}
      {/* Sous la capture du doigt, peinte en dernier : une longueur ne lui prend jamais un coin. */}
      {cotes
        .filter((c) => !cachee(c))
        .map((c, i) => (
          <SvgText
            key={`cote-${i}`}
            testID="cote-du-trace"
            x={c.x}
            y={c.y + corpsDesCotes * 0.36}
            transform={`rotate(${c.angle}, ${c.x}, ${c.y})`}
            fontSize={corpsDesCotes}
            fontWeight="700"
            fill={couleurs.cote ?? couleurs.texte}
            textAnchor="middle"
          >
            {c.texte}
          </SvgText>
        ))}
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
          {etiquette && mention(etiquette, loupe.x, loupe.y - LOUPE_R - 16)}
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
          // Un message encore là cachait la loupe : poser le doigt, c'est l'avoir
          // lu. Le suivant attend qu'il se lève.
          useAstuce.getState().fermer();
          useAstuce.getState().retenir(true);
          pose.current = placeDuDoigt(e);
          suivi.current = pose.current;
          debut.current = Date.now();
          attente.current = setTimeout(() => {
            tenu.current = true;
            setVu(lireRef.current());
          }, TENU_MS);
          setVu(lire());
        }}
        onResponderMove={(e: GestureResponderEvent) => {
          if (!pose.current) return;
          if (plusieursDoigts?.()) return finir();
          suivi.current = placeDuDoigt(e);
          longer(suivi.current);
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
