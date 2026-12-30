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
import { RondAViser, TraceAViser } from './SurLaFeuille';
import { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { plaqueDeCote } from '../geometry/cotes';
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
  coteSurTrait = 1,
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
   * LES ÉCARTS QUE LE PLAN A GARDÉS, ET OÙ IL LES A POSÉS.
   *
   * Le plan place TOUTES les étiquettes ensemble — cotes de mur, cotes de
   * tronçon, écarts de plafond — chacune à la première de ses places qui soit
   * libre. Il dit ici lesquelles survivent, et à quel endroit : un écart peut
   * s'être décalé perpendiculairement pour laisser passer une cote de mur.
   *
   * Absent, on dessine tout à sa place d'origine : c'est le cas d'un calque
   * monté seul, dans un banc.
   */
  ecartsGardes?: Map<string, { x: number; y: number }>;
  /** L'encre des cotes rapportée à celle des traits : voir `ui/feuilleDuPlan`. */
  coteSurTrait?: number;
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
              <G key={`cl-${cl.id}`} accessibilityLabel={spec.label}>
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
                  onPress={onSelectCeiling ? (e: GestureResponderEvent) => onSelectCeiling(cl.id, e) : undefined}
                />
              </G>
            );
          }
          return (
            <G
              key={`cl-${cl.id}`}
              accessibilityLabel={spec.label}
              onPress={
                onSelectCeiling ? (e: GestureResponderEvent) => onSelectCeiling(cl.id, e) : undefined
              }>
              {/* La cible du doigt ne rapetisse pas avec le dessin. */}
              <RondAViser cx={q.x} cy={q.y} corps={r} marge={6} mini={14} />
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
              <G key={`lien-${cl.id}-${fid}`}>
                <Polyline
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
          .map((brut) => {
            // La place que le plan lui a trouvée, à défaut la sienne.
            const pose = ecartsGardes?.get(brut.id);
            const e = pose ? { ...brut, at: pose } : brut;
            return (
            <G key={e.id}>
              <Line
                x1={e.a.x}
                y1={e.a.y}
                x2={e.b.x}
                y2={e.b.y}
                stroke={c.inkFaint}
                strokeWidth={1}
                strokeDasharray="4 3"
              />
              {/*
                LE NOMBRE SE LIT TOUJOURS À L'ENDROIT, sur une plaque OPAQUE
                taillée à sa mesure — voir `plaqueDeCote`. Une plaque de cote
                est opaque en dessin technique : c'est sa raison d'être, la
                cote INTERROMPT ce qu'elle survole.
              */}
              <Rect
                x={e.at.x - plaqueDeCote(e.texte, TAILLE_ECART * coteSurTrait).w / 2}
                y={e.at.y - plaqueDeCote(e.texte, TAILLE_ECART * coteSurTrait).h / 2}
                width={plaqueDeCote(e.texte, TAILLE_ECART * coteSurTrait).w}
                height={plaqueDeCote(e.texte, TAILLE_ECART * coteSurTrait).h}
                rx={3}
                fill={c.surface}
                transform={`rotate(${e.angle}, ${e.at.x}, ${e.at.y})`}
              />
              <SvgText
                x={e.at.x}
                y={e.at.y + 3.5 * coteSurTrait}
                fill={c.inkSoft}
                fontSize={TAILLE_ECART * coteSurTrait}
                fontWeight="700"
                textAnchor="middle"
                transform={`rotate(${e.angle}, ${e.at.x}, ${e.at.y})`}>
                {e.texte}
              </SvgText>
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
          const murs = partOf.get(cl.roomId)?.walls ?? walls;
          /**
           * D'ÉQUERRE AVEC LES MURS, pas avec le monde.
           *
           * Les quatre rayons partaient le long des axes x et z du repère
           * de scan. Or ARKit oriente ce repère selon l'endroit où le scan
           * a commencé : un logement relevé de biais donnait des cotes en
           * écharpe, qui traversaient la pièce et annonçaient trois mètres
           * dix jusqu'à un coin. On les lance donc sur la TRAME du
           * logement — les mêmes axes que ceux du plan redressé.
           */
          const cos = Math.cos(frame);
          const sin = Math.sin(frame);
          const sens = [
            { x: cos, z: sin },
            { x: -cos, z: -sin },
            { x: -sin, z: cos },
            { x: sin, z: -cos },
          ];
          return (
            <G>
              {sens.map((d, ci) => {
                const gap = castToWall(cl.at, d, murs, facesDesMurs(walls));
                if (gap === null || gap < 0.02 || gap > 12) return null;
                const to = {
                  x: cl.at.x + d.x * gap,
                  z: cl.at.z + d.z * gap,
                };
                const A = mapping.toPx(cl.at);
                const B = mapping.toPx(to);
                if (Math.hypot(B.x - A.x, B.y - A.y) < 22) return null;
                let angle =
                  (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI;
                if (angle > 90) angle -= 180;
                if (angle < -90) angle += 180;
                const mx = (A.x + B.x) / 2;
                const my = (A.y + B.y) / 2;
                const texte =
                  gap < 1
                    ? `${Math.round(gap * 100)}`
                    : gap.toFixed(2).replace('.', ',');
                return (
                  <G key={`clcote-${ci}`}>
                    <Line
                      x1={A.x}
                      y1={A.y}
                      x2={B.x}
                      y2={B.y}
                      stroke={c.blue}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                    <Circle cx={B.x} cy={B.y} r={2} fill={c.blue} />
                    {/*
                      LA PLAQUE SUIT SON TEXTE — ET ELLE TOURNE AVEC LUI.

                      Deux défauts d'un coup. Elle prenait sept points de
                      blanc de chaque côté (« × 7,2 + 14 ») quand deux
                      suffisent, et elle était translucide, donc traversée
                      par les tiretés. Mais surtout : le TEXTE tournait avec
                      la cote et la plaque, elle, restait droite — sur une
                      cote en biais, le chiffre sortait de son fond par un
                      coin. Elles portent maintenant la même rotation.
                    */}
                    <Rect
                      x={mx - plaqueDeCote(texte, 10 * coteSurTrait).w / 2}
                      y={my - plaqueDeCote(texte, 10 * coteSurTrait).h / 2}
                      width={plaqueDeCote(texte, 10 * coteSurTrait).w}
                      height={plaqueDeCote(texte, 10 * coteSurTrait).h}
                      rx={3}
                      fill={c.surface}
                      transform={`rotate(${angle}, ${mx}, ${my})`}
                    />
                    <SvgText
                      x={mx}
                      y={my + 4 * coteSurTrait}
                      fill={c.blue}
                      fontSize={10 * coteSurTrait}
                      fontWeight="800"
                      textAnchor="middle"
                      transform={`rotate(${angle}, ${mx}, ${my})`}>
                      {texte}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })()}
    </>
  );
}
