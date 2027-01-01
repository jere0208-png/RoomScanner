/**
 * Le calque PLAFOND du plan 2D.
 *
 * Trois choses qui vont ensemble et ne servent qu'à lui : les symboles des
 * appareils, les liens de commande qui les relient à leurs interrupteurs, et
 * les dégagements de celui qu'on est en train de régler.
 *
 * Il vivait dans le corps de `FloorplanEditor`, entre le calque des meubles
 * et celui des gaines. Sorti ici, il se lit d'un bloc — et le fichier qui
 * l'hébergeait perd deux cents lignes qu'il fallait traverser pour arriver
 * au reste.
 */
import React from 'react';
import type { GestureResponderEvent } from 'react-native';
import { GROUPE_MUET, RondAViser, TraceAViser } from './SurLaFeuille';
import { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { plaqueDeCote } from '../geometry/cotes';
import { angleDeLecture } from '../ui/feuilleDuPlan';
import type { Palette } from '../theme';
import {
  LienQuiSeTisse,
  OndeePose,
  useNaissances,
  VIE_TISSAGE,
} from './Vivant';
import {
  faceX,
  facePoint,
  wallFace,
  type Fixture,
} from '../geometry/electrical';
import { castToWall, facesDesMurs, type Pt, type RoomPart, type WallSeg } from '../geometry/floorplan';
import { sortieDeLAppareil } from './FixtureLayer';
import {
  TAILLE_ECART,
  etiquettesDesEcarts,
} from '../ui/etiquettesPlafond';

import {
  CEILINGS,
  CEILING_SYMBOL,
  C_LED,
  linkAnchor,
  linkCurve,
  type CeilingFixture,
} from '../geometry/ceiling';
import { pointDAccroche, zigzag } from '../geometry/ruban';

/**
 * LA TAILLE D'UN POINT LUMINEUX SUR LE PLAN — relevé du patron : « les
 * points lumineux (croix + rond) sont légèrement trop grands ; si on dézoome
 * le plan, les icônes doivent suivre le dézoom, et ne pas garder leur
 * grandeur ». Ils tenaient neuf points au moins, quel que soit le zoom : sur
 * la vue d'ensemble, ils grossissaient à mesure que le logement rapetissait.
 *
 * Ils sont maintenant une taille DU MONDE — dix-sept centimètres de rayon,
 * la platine d'un point de centre —, bornée aux extrêmes : deux points et
 * demi pour rester visibles de très loin, onze au plus de très près (quinze
 * avant). La cible du doigt, elle, garde sa taille.
 */
const RAYON_POINT_LUMINEUX_M = 0.17;
export function rayonDuPointLumineux(echelle: number): number {
  return Math.min(11, Math.max(2.5, echelle * RAYON_POINT_LUMINEUX_M));
}

/**
 * LA LARGEUR DE LA CIBLE D'UN RUBAN LED (px) : le doigt, de part et d'autre
 * du tracé — pas plus. Voir le dessin du ruban, plus bas.
 */
export const LARGEUR_CIBLE_RUBAN = 18;

interface Mapping {
  scale: number;
  toPx: (p: Pt) => { x: number; y: number };
}

export function CeilingLayer({
  ceiling,
  ecartsGardes,
  showCeiling,
  selectedCeilingId,
  selectedCeilingRow,
  showMeasures,
  onSelectCeiling,
  fixtures,
  walls,
  quads,
  partOf,
  mapping,
  frame,
  encre,
  c,
}: {
  /** L'encre du plan électrique : voir `FixtureLayer`. */
  encre?: string;
  ceiling?: CeilingFixture[];
  /**
   * LES ÉCARTS QUE LE PLAN A GARDÉS. Le plan place TOUTES les étiquettes
   * ensemble et les écrit lui-même (voir `EtiquetteDuPlan`) : ce calque ne
   * trace alors que leurs lignes. Absent, il écrit tout : c'est le cas d'un
   * calque monté seul, dans un banc.
   */
  ecartsGardes?: ReadonlySet<string>;
  showCeiling?: boolean;
  selectedCeilingId?: string | null;
  /**
   * La LIGNE tenue en main : tous ses spots se surlignent ensemble.
   *
   * Sans ça, prendre une ligne ne se voyait pas — le bandeau parlait de
   * quatre spots pendant que le dessin n'en montrait aucun de choisi.
   */
  selectedCeilingRow?: string | null;
  /**
   * LE BOUTON « COTES » VAUT AUSSI POUR LE PLAFOND.
   *
   * Il cotait les murs et l'appareillage, pas ce qu'on pose en l'air. Or
   * une ligne de spots s'implante exactement comme une rangée de prises :
   * du mur au premier, entre chacun, du dernier au mur. Sans ces écarts, on
   * relit six positions et on refait la soustraction à la main, sous le
   * plafond, le mètre à bout de bras.
   */
  showMeasures?: boolean;
  /** `e` : le toucher, pour qui veut savoir ce qu'il y a d'autre sous le doigt. */
  onSelectCeiling?: (id: string, e?: GestureResponderEvent) => void;
  fixtures?: Fixture[];
  walls: WallSeg[];
  /** Les onglets des murs, calculés une fois par le plan. */
  quads: Map<string, { a1: Pt; b1: Pt; a2: Pt; b2: Pt } | undefined>;
  partOf: Map<string, RoomPart>;
  mapping: Mapping;
  /** Angle de la trame du logement : les cotes s'y alignent. */
  frame: number;
  c: Palette;
}) {
  /*
    LES POSES SE VOIENT NAÎTRE — voir `Vivant`. Une ligne de spots posée
    d'un geste fait sa cascade d'ondées ; un lien noué se tisse de
    l'interrupteur au point lumineux, puis la lampe s'allume.
  */
  const nes = useNaissances((ceiling ?? []).map((cl) => cl.id));
  const liensNes = useNaissances(
    (ceiling ?? []).flatMap((cl) =>
      (cl.commands ?? []).map((fid) => `${cl.id}|${fid}`),
    ),
    VIE_TISSAGE,
  );

  return (
    <>
      {/*
        LE PLAFOND, et surtout LES LIENS DE COMMANDE.
        Un plan qui montre six interrupteurs et huit points lumineux
        sans dire lequel allume quoi n'est pas un plan de travail,
        c'est un inventaire. Le trait pointillé courbe — jamais droit,
        pour ne pas le confondre avec une cote ou une gaine — va de la
        commande au point qu'elle allume.
      */}
      {showCeiling &&
        (ceiling ?? []).map((cl) => {
          const spec = CEILINGS[cl.kind];
          const q = mapping.toPx(cl.at);
          const r = rayonDuPointLumineux(mapping.scale);
          const choisi =
            cl.id === selectedCeilingId ||
            (!!selectedCeilingRow && cl.row === selectedCeilingRow);
          /*
            LE RUBAN LED SUIT SON TRACÉ, en zigzag bleu — le dessin du plan
            d'architecte. Il se touche sur toute sa longueur, ET NULLE PART
            AILLEURS.

            Relevé du patron : « quand une LED est posée, même si on clique
            au centre de la pièce, elle est choisie ». Sa cible était une
            polyligne, et le moteur du dessin compte l'INTÉRIEUR d'un tracé
            dans ce qu'on touche, qu'il soit rempli ou non : un ruban qui fait
            le tour de la pièce prenait tous les doigts posés dedans. La cible
            est désormais faite de ses segments, un sous-tracé par segment —
            un segment n'a pas d'intérieur —, et ses dessins ne se touchent
            plus du tout (`pointerEvents`).
          */
          if (cl.trace && cl.trace.length >= 2) {
            const ecran = cl.trace.map((pt) => mapping.toPx(pt));
            const pas = Math.max(5, Math.min(12, mapping.scale * 0.12));
            const dents = zigzag(ecran, pas, pas * 0.32, cl.ferme)
              .map((g) => `${g.x},${g.y}`)
              .join(' ');
            const tour = cl.ferme ? [...ecran, ecran[0]] : ecran;
            const ligne = tour.map((g) => `${g.x},${g.y}`).join(' ');
            const cible = tour
              .slice(1)
              .map((g, i) => `M${tour[i].x} ${tour[i].y} L${g.x} ${g.y}`)
              .join(' ');
            return (
              <G key={`cl-${cl.id}`} pointerEvents={GROUPE_MUET}>
                {choisi && (
                  <Polyline
                    points={ligne}
                    fill="none"
                    stroke={c.blueSoft}
                    strokeWidth={pas * 1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pointerEvents="none"
                  />
                )}
                <Polyline
                  points={dents}
                  fill="none"
                  stroke={C_LED}
                  strokeWidth={choisi ? 1.9 : 1.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
                <TraceAViser
                  d={cible}
                  large={LARGEUR_CIBLE_RUBAN}
                  strokeLinecap="round"
                  accessible={!!onSelectCeiling}
                  accessibilityLabel={spec.label}
                  onPress={onSelectCeiling ? (e: GestureResponderEvent) => onSelectCeiling(cl.id, e) : undefined}
                />
              </G>
            );
          }
          return (
            <G
              key={`cl-${cl.id}`}
              // Un nom seul ne suffit pas : VoiceOver ne s'arrête que sur ce qui est `accessible`.
              accessible={!!onSelectCeiling}
              accessibilityLabel={spec.label}
              // Sans geste, sa marge invisible n'arrête pas l'appui du meuble ou du nom qu'on voit à côté.
              pointerEvents={onSelectCeiling ? undefined : GROUPE_MUET}
              onPress={
                onSelectCeiling ? (e: GestureResponderEvent) => onSelectCeiling(cl.id, e) : undefined
              }>
              {/* La cible du doigt ne rapetisse pas avec le dessin. */}
              <RondAViser cx={q.x} cy={q.y} corps={r} marge={6} mini={14} pointerEvents={onSelectCeiling ? undefined : 'none'} />
              {choisi && (
                <Circle
                  cx={q.x}
                  cy={q.y}
                  r={r + 5}
                  fill={c.blueSoft}
                  stroke={c.blue}
                  strokeWidth={1.6}
                />
              )}
              <G transform={`translate(${q.x}, ${q.y}) scale(${r / 9})`}>
                {CEILING_SYMBOL[cl.kind].map((seg, si) => (
                  <Path
                    key={si}
                    d={seg.d}
                    stroke={encre ?? spec.color}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill={seg.fill ? encre ?? spec.color : 'none'}
                  />
                ))}
              </G>
            </G>
          );
        })}
      {showCeiling &&
        (ceiling ?? []).flatMap((cl) =>
          (cl.commands ?? []).map((fid) => {
            const f = fixtures?.find((x) => x.id === fid);
            if (!f) return null;
            const w = walls.find((x) => x.id === f.wallId);
            if (!w) return null;
            const fa = wallFace(w, quads.get(w.id), f.side);
            const depart = facePoint(fa, faceX(fa, f.along), sortieDeLAppareil(f, mapping.scale));
            const rayon = Math.max(0.1, CEILINGS[cl.kind].d * 0.7);
            // Un ruban s'accroche au point de son tracé le plus proche.
            const arrivee = cl.trace
              ? pointDAccroche(cl, { x: depart.x, z: depart.z })
              : linkAnchor({ x: depart.x, z: depart.z }, cl.at, rayon);
            const courbe = linkCurve(
              { x: depart.x, z: depart.z },
              arrivee,
            ).map((pt) => {
              const g = mapping.toPx(pt);
              return `${g.x},${g.y}`;
            });
            return (
              // L'iPhone compte l'intérieur d'une courbe, même sans couleur : entre la lampe et son interrupteur, rien ne répondait.
              <G key={`lien-${cl.id}-${fid}`} pointerEvents={GROUPE_MUET}>
                <Polyline
                  pointerEvents="none"
                  points={courbe.join(' ')}
                  fill="none"
                  stroke={encre ?? c.inkSoft}
                  strokeWidth={1.1}
                  strokeDasharray={encre ? '4 3' : '1.5 3.5'}
                  strokeLinecap="round"
                />
                {liensNes.has(`${cl.id}|${fid}`) && (
                  /* La vitrine demandée : les pointillés se génèrent de
                     l'interrupteur à la lampe, puis la lampe s'allume. */
                  <LienQuiSeTisse
                    points={courbe.join(' ')}
                    bout={mapping.toPx(cl.at)}
                    color={encre ?? c.inkSoft}
                  />
                )}
              </G>
            );
          }),
        )}
      {showCeiling &&
        (ceiling ?? [])
          .filter((cl) => nes.has(cl.id))
          .map((cl, i) => {
            const g = mapping.toPx(cl.at);
            return (
              <OndeePose
                key={`nee-${cl.id}`}
                id={cl.id}
                cx={g.x}
                cy={g.y}
                color={encre ?? c.amber}
                retard={i * 70}
              />
            );
          })}

      {/*
        LES ÉCARTS D'UNE LIGNE D'APPAREILS, sous le bouton « Cotes ».

        Une ligne de spots se pose au cordeau : ce qu'on lit pour
        l'implanter, ce sont les écarts, pas six paires de coordonnées. On
        les écrit en centimètres, le long de la ligne, avec les deux cotes
        de bout jusqu'aux murs — la chaîne complète, celle qu'on relève au
        mètre.
      */}
      {/*
        LES ÉCARTS D'UNE LIGNE D'APPAREILS — DESSINÉS ICI, ARBITRÉS AILLEURS.

        Une ligne de spots se pose au cordeau : ce qu'on lit pour l'implanter,
        ce sont les écarts, pas six paires de coordonnées.

        CE CALQUE NE DÉCIDE PLUS OÙ ILS VONT. Il les écrivait sans regarder
        personne — il ne connaît ni les cotes de mur, ni le cartouche de la
        pièce — et le plan avait donc DEUX arbitres qui ne se parlaient pas.
        Relevé du patron : « il faut absolument pas que 2 cotes se touchent ou
        qu'un élément vienne entrave la lecture d'une cote ». Mesuré sur le
        plan de référence à seize cadrages : 28 chevauchements, dont seize
        impliquaient une de ces cotes-ci.

        La géométrie vit maintenant dans `etiquettesDesEcarts`, et le PLAN
        arbitre l'ensemble d'un coup. Ce calque reçoit la liste de ce qui a
        été gardé (`ecartsGardes`) et dessine, rien de plus. On ne recopie pas
        la géométrie pour l'arbitrer : deux calculs de la même chose finissent
        par diverger, et l'arbitre protégerait alors une place que le dessin
        n'occupe pas.
      */}
      {showCeiling &&
        showMeasures &&
        etiquettesDesEcarts(ceiling, partOf, walls, frame, mapping.toPx)
          .filter((e) => !ecartsGardes || ecartsGardes.has(e.id))
          .map((e) => {
            return (
            <G key={e.id} pointerEvents={GROUPE_MUET}>
              <Line
                pointerEvents="none"
                x1={e.a.x}
                y1={e.a.y}
                x2={e.b.x}
                y2={e.b.y}
                stroke={c.inkFaint}
                strokeWidth={1}
                strokeDasharray="4 3"
              />
              {ecartsGardes ? null : <ChiffreDuPlafond at={e.at} angle={e.angle} texte={e.texte} corps={TAILLE_ECART} teinte={c.inkSoft} c={c} />}
            </G>
            );
          })}

      {/*
        LES DÉGAGEMENTS DE L'APPAREIL DE PLAFOND CHOISI.
        Quatre cotes, vers les quatre murs qui l'entourent, en direct
        pendant qu'on le déplace. Sans elles, on déplace à vue et on
        lit le résultat après coup dans un champ — alors que la
        question qu'on se pose en glissant est exactement « à combien
        du mur ? ».
      */}
      {selectedCeilingId &&
        (() => {
          const cl = (ceiling ?? []).find(
            (x) => x.id === selectedCeilingId,
          );
          if (!cl) return null;
          return degagementsDuPlafond(cl, partOf.get(cl.roomId)?.walls ?? walls, walls, frame).map(({ to, gap, sens }) => {
            const A = mapping.toPx(cl.at);
            const B = mapping.toPx(to);
            if (Math.hypot(B.x - A.x, B.y - A.y) < 22) return null;
            return (
              <G key={`clcote-${sens}`} pointerEvents={GROUPE_MUET}>
                <Line pointerEvents="none" x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={c.blue} strokeWidth={1} strokeDasharray="3 3" />
                <Circle cx={B.x} cy={B.y} r={2} fill={c.blue} />
                {ecartsGardes ? null : (
                  <ChiffreDuPlafond
                    at={{ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }}
                    angle={angleDeLecture((Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI)}
                    texte={gap < 1 ? `${Math.round(gap * 100)}` : gap.toFixed(2).replace('.', ',')}
                    corps={10}
                    teinte={c.blue}
                    c={c}
                  />
                )}
              </G>
            );
          });
        })()}
    </>
  );
}

/** Un chiffre sur sa plaque OPAQUE, taillée à sa mesure et tournée avec lui : une cote interrompt ce qu'elle survole. */
function ChiffreDuPlafond({ at, angle, texte, corps, teinte, c }: { at: { x: number; y: number }; angle: number; texte: string; corps: number; teinte: string; c: Palette }) {
  const p = plaqueDeCote(texte, corps);
  const tourne = `rotate(${angle}, ${at.x}, ${at.y})`;
  return (
    <>
      <Rect x={at.x - p.w / 2} y={at.y - p.h / 2} width={p.w} height={p.h} rx={3} fill={c.surface} transform={tourne} />
      <SvgText x={at.x} y={at.y + corps * 0.37} fill={teinte} fontSize={corps} fontWeight={corps === 10 ? '800' : '700'} textAnchor="middle" transform={tourne}>
        {texte}
      </SvgText>
    </>
  );
}

/**
 * Ce qui sépare un appareil de plafond des quatre murs qui l'entourent.
 * D'ÉQUERRE AVEC LES MURS, pas avec le monde : ARKit oriente son repère selon
 * l'endroit où le scan a commencé, et un logement relevé de biais donnait des
 * cotes en écharpe jusqu'à un coin.
 */
export function degagementsDuPlafond(cl: Pick<CeilingFixture, 'at'>, murs: WallSeg[], tous: WallSeg[], trame: number): { sens: number; gap: number; to: Pt }[] {
  const cos = Math.cos(trame);
  const sin = Math.sin(trame);
  const faces = facesDesMurs(tous);
  return [
    { x: cos, z: sin },
    { x: -cos, z: -sin },
    { x: -sin, z: cos },
    { x: sin, z: -cos },
  ].flatMap((d, sens) => {
    const gap = castToWall(cl.at, d, murs, faces);
    return gap === null || gap < 0.02 || gap > 12 ? [] : [{ sens, gap, to: { x: cl.at.x + d.x * gap, z: cl.at.z + d.z * gap } }];
  });
}
