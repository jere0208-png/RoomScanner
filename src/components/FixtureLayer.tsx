/**
 * Le calque de l'APPAREILLAGE ÉLECTRIQUE du plan 2D.
 *
 * Il porte tout ce qui se pose sur un mur : le symbole à la couleur de son
 * type, son sigle, son repère de circuit, et le filet qui le rattache à la
 * face qui le porte. Deux cents lignes qui n'ont rien à voir avec les murs
 * ni les meubles, et qu'il fallait traverser pour arriver aux cartouches de
 * pièce.
 *
 * Sorti tel quel : le garde-fou du plan 2D compare l'arbre rendu élément par
 * élément, et il est resté vert — l'extraction n'a pas bougé un point.
 */
import React from 'react';
import type { GestureResponderEvent } from 'react-native';
import { RondAViser } from './SurLaFeuille';
import { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import type { Palette } from '../theme';
import {
  FIXTURES,
  assemblyTag,
  faceX,
  facePoint,
  filetJusquAuSymbole,
  libelleDuSymbole,
  porteeVersLeMur,
  postsOf,
  symboleCompact,
  stackRanks,
  wallFace,
  type Fixture,
  type SymbolStroke,
} from '../geometry/electrical';
import { linkCurve } from '../geometry/ceiling';
import type { Pt, WallSeg } from '../geometry/floorplan';
import { markColor } from '../geometry/schema';
import { SUREPAISSEUR_FACADE } from '../geometry/poche';
import {
  LienQuiSeTisse,
  OndeePose,
  useNaissances,
  VIE_TISSAGE,
} from './Vivant';

interface Mapping {
  scale: number;
  toPx: (p: Pt) => { x: number; y: number };
}

/**
 * LE RAYON D'UN SYMBOLE D'APPAREILLAGE À L'ÉCRAN — de 5,5 à 10 points en
 * zoomant ; sous 60 pixels par mètre, à proportion du plan, jusqu'à 2,5 :
 * au dézoom, le symbole et son « ×2 » rapetissent avec ce qu'ils décrivent.
 */
export function rayonDAppareil(echelle: number): number {
  if (echelle >= 60) return Math.min(10, 5.5 + (echelle - 60) * 0.06);
  return Math.max(2.5, (5.5 * echelle) / 60);
}

/**
 * LE SYMBOLE SE POSE CONTRE SON MUR — comme sur le plan d'architecte : les
 * pointes de l'arc d'une prise touchent la maçonnerie, le rond d'un
 * interrupteur aussi. Rend la distance (m) du nu au centre du symbole :
 * deux centimètres d'air, plus ce que le symbole descend vers son mur.
 */
export function sortieDuSymbole(symbole: SymbolStroke[], echelle: number, bande = 0): number {
  return 0.02 + bande + (porteeVersLeMur(symbole) * rayonDAppareil(echelle)) / 11 / Math.max(echelle, 1e-6);
}

/**
 * La surépaisseur à franchir : posé sur la face EXTÉRIEURE d'une façade
 * (`dehors` : le côté du dehors de chaque mur), le symbole passe d'abord la
 * bande de façade du poché.
 */
export function bandeDeFacade(
  f: Fixture,
  walls: WallSeg[],
  dehors?: Map<string, 1 | -1>,
): number {
  if (!dehors || dehors.get(f.wallId) !== f.side) return 0;
  const w = walls.find((x) => x.id === f.wallId);
  return w && w.epaisseur === undefined ? SUREPAISSEUR_FACADE : 0;
}

/** La même, pour un appareil seul (les liens de commande partent de lui). */
export function sortieDeLAppareil(
  f: Fixture,
  echelle: number,
  walls: WallSeg[] = [],
  dehors?: Map<string, 1 | -1>,
): number {
  return sortieDuSymbole(symboleCompact(postsOf(f.kind), f.kind).symbole, echelle, bandeDeFacade(f, walls, dehors));
}

/**
 * LES UNITÉS DESSINÉES DE L'APPAREILLAGE — une par plaque : deux prises
 * liées à la main (`group`) ne font qu'un symbole, au milieu de l'ensemble,
 * avec tous leurs postes. `rang` : l'échelonnement des unités posées au même
 * point d'un mur (la deuxième se pose plus loin, sur le même filet).
 *
 * Le dessin et la recherche de ce qu'on touche (`FloorplanEditor`) lisent la
 * même liste : un appareil se choisit là où il se voit.
 */
export function unitesDesAppareils(
  fixtures: Fixture[],
  walls: WallSeg[],
  quads: Map<string, { a1: Pt; b1: Pt; a2: Pt; b2: Pt } | undefined>,
) {
  const placed = fixtures
    .map((f) => {
      const w = walls.find((x) => x.id === f.wallId);
      if (!w) return null;
      const face = wallFace(w, quads.get(w.id), f.side);
      return { f, face, x: faceX(face, f.along) };
    })
    .filter((p): p is NonNullable<typeof p> => !!p);
  /**
   * Un ENSEMBLE se dessine une fois, avec tous ses postes.
   *
   * Deux prises liées à la main forment une double prise : sur le
   * mur, c'est une plaque de 153 mm à deux mécanismes. Le plan,
   * lui, dessinait le symbole de chaque appareil à sa propre
   * place — deux socles distants de 71 mm, soit deux pixels à
   * l'échelle d'un logement. On n'en voyait qu'un, et rien ne
   * disait qu'ils étaient liés.
   */
  const lots = new Map<string, typeof placed>();
  for (const it of placed) {
    const cle = it.f.group ? `g:${it.f.group}:${it.f.wallId}:${it.f.side}` : `s:${it.f.id}`;
    const l = lots.get(cle);
    if (l) l.push(it);
    else lots.set(cle, [it]);
  }
  const unites = [...lots.values()].map((membres) => {
    const tri = [...membres].sort((a2, b2) => a2.x - b2.x);
    const xs = tri.map((m) => m.x);
    return {
      f: tri[0].f,
      face: tri[0].face,
      // Le symbole se pose au MILIEU de l'ensemble, comme sa
      // plaque : c'est ce qu'on voit sur le mur.
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      postes: tri.flatMap((m) => postsOf(m.f.kind)),
      membres: tri.map((m) => m.f),
    };
  });
  const ranks = stackRanks(
    unites.map((p) => ({
      id: p.f.id,
      wallId: p.f.wallId,
      side: p.f.side,
      x: p.x,
    })),
  );
  return unites.map((u) => ({ ...u, rang: ranks.get(u.f.id) ?? 0 }));
}

export type UniteDAppareil = ReturnType<typeof unitesDesAppareils>[number];

/** Le centre écran du symbole d'une unité — et son point d'attache au mur. */
export function poseDeLUnite(
  u: UniteDAppareil,
  mapping: Mapping,
  walls: WallSeg[],
  dehors: Map<string, 1 | -1> | undefined,
  lod: number,
) {
  const { symbole } = symboleCompact(u.postes, u.f.kind);
  const out =
    sortieDuSymbole(symbole, mapping.scale, bandeDeFacade(u.f, walls, dehors)) + u.rang * (0.1 + 0.14 * lod);
  return {
    p: mapping.toPx(facePoint(u.face, u.x, out)),
    anchor: mapping.toPx(facePoint(u.face, u.x, 0.02)),
  };
}

export function FixtureLayer({
  fixtures,
  circuitMarks,
  walls,
  quads,
  mapping,
  viewRot,
  elecLod,
  navigating,
  onSelectFixture,
  encre,
  dehors,
  pourquoi,
  c,
}: {
  /**
   * À QUOI SERT CE QU'ON VIENT DE POSER — cap du patron : « l'image guide, pas
   * la notice ». Après « Normes auto », chaque plaque neuve porte son mot (« Lit »,
   * « Plan de travail ») : on comprend la pose d'un regard, sans page de plus.
   */
  pourquoi?: Map<string, string>;
  /** Le côté du dehors de chaque façade : un appareil posé dehors la franchit. */
  dehors?: Map<string, 1 | -1>;
  /**
   * L'ENCRE DU PLAN ÉLECTRIQUE (voir `ui/encreElec`) : toute l'électricité
   * d'un seul rouge, comme sur un plan d'architecte. Absente, chaque
   * appareil garde la couleur de sa famille.
   */
  encre?: string;
  fixtures?: Fixture[];
  circuitMarks?: Map<string, string>;
  walls: WallSeg[];
  quads: Map<string, { a1: Pt; b1: Pt; a2: Pt; b2: Pt } | undefined>;
  mapping: Mapping;
  /** Rotation du plan à l'écran : le symbole regarde SA face. */
  viewRot: number;
  /** Niveau de détail, de 0 (un point) à 1 (le symbole entier). */
  elecLod: number;
  /**
   * LE PLAN GLISSE SOUS LE DOIGT : on allège.
   *
   * Un appareil dessiné en grand, c'est un filet, un disque, quatre tracés
   * de symbole et parfois une étiquette — sept nœuds. Vingt appareils
   * pendant un déplacement, c'est cent quarante nœuds à repeindre à chaque
   * image, pour un dessin qui file. On retombe donc sur ce que la vue fait
   * déjà de loin : un POINT de la couleur de l'appareil — on voit qu'il y
   * a quelque chose et combien — et le symbole revient au relâcher.
   */
  navigating?: boolean;
  /** `e` : le toucher, pour qui veut savoir ce qu'il y a d'autre sous le doigt. */
  onSelectFixture?: (id: string, wallId: string, e?: GestureResponderEvent) => void;
  c: Palette;
}) {
  /*
    LES POSES SE VOIENT NAÎTRE — voir `Vivant`. Une prise posée fait son
    ondée ; un lien noué se TISSE de la commande vers ce qu'il allume, puis
    l'allumage. Rouvrir un dossier ne fait naître personne.
  */
  const nes = useNaissances((fixtures ?? []).map((f) => f.id));
  const liensNes = useNaissances(
    (fixtures ?? []).flatMap((f) =>
      (f.commands ?? []).map((cid) => `${f.id}|${cid}`),
    ),
    VIE_TISSAGE,
  );
  /** La position écran d'un appareil : celle de son symbole. */
  const pxDe = (f: Fixture) => {
    const w = walls.find((x) => x.id === f.wallId);
    if (!w) return null;
    const fa = wallFace(w, quads.get(w.id), f.side);
    const pt = facePoint(fa, faceX(fa, f.along), sortieDeLAppareil(f, mapping.scale, walls, dehors));
    return mapping.toPx({ x: pt.x, z: pt.z });
  };
  const view = { rot: viewRot };
  return (
    <>
      {/*
        LE LIEN D'UNE PRISE COMMANDÉE OU D'UNE APPLIQUE à son interrupteur :
        le même filet tireté qu'un point du plafond vers sa commande. Il se
        dessine SOUS les symboles — c'est une liaison, pas une annotation.
      */}
      {(fixtures ?? []).flatMap((f) =>
        (f.commands ?? []).map((cid) => {
          const cmd = (fixtures ?? []).find((x) => x.id === cid);
          if (!cmd) return null;
          const wf = walls.find((x) => x.id === f.wallId);
          const wc = walls.find((x) => x.id === cmd.wallId);
          if (!wf || !wc) return null;
          const fa = wallFace(wf, quads.get(wf.id), f.side);
          const fc = wallFace(wc, quads.get(wc.id), cmd.side);
          const de = facePoint(fa, faceX(fa, f.along), sortieDeLAppareil(f, mapping.scale, walls, dehors));
          const vers = facePoint(fc, faceX(fc, cmd.along), sortieDeLAppareil(cmd, mapping.scale, walls, dehors));
          const courbe = linkCurve(
            { x: de.x, z: de.z },
            { x: vers.x, z: vers.z },
          ).map((pt) => {
            const g = mapping.toPx(pt);
            return `${g.x},${g.y}`;
          });
          return (
            <G key={`lienmur-${f.id}-${cid}`}>
              <Polyline
                points={courbe.join(' ')}
                fill="none"
                stroke={encre ?? c.inkSoft}
                strokeWidth={1.1}
                strokeDasharray={encre ? '4 3' : '1.5 3.5'}
                strokeLinecap="round"
              />
              {liensNes.has(`${f.id}|${cid}`) && (
                /* Le tissage part de la COMMANDE vers ce qu'elle allume :
                   la courbe est celle du lien définitif, renversée. */
                <LienQuiSeTisse
                  points={[...courbe].reverse().join(' ')}
                  bout={mapping.toPx({ x: de.x, z: de.z })}
                  color={encre ?? c.inkSoft}
                />
              )}
            </G>
          );
        }),
      )}
      {/* Les ondées des poses : par-dessus les liens, sous les symboles. */}
      {(fixtures ?? [])
        .filter((f) => nes.has(f.id))
        .map((f, i) => {
          const g = pxDe(f);
          if (!g) return null;
          return (
            <OndeePose
              key={`nee-${f.id}`}
              id={f.id}
              cx={g.x}
              cy={g.y}
              color={encre ?? FIXTURES[f.kind].color}
              retard={i * 70}
            />
          );
        })}
      {/* L'appareillage se dessine APRÈS les menuiseries : la
          trouée d'une baie est un aplat opaque, et posée
          par-dessus elle effaçait les prises du mur — on croyait
          les avoir perdues en créant l'ouverture. Le symbole se pose
          DANS la pièce, juste devant la face qui porte l'appareil :
          c'est la convention d'un plan d'électricien, et le seul moyen
          de distinguer les deux faces d'une même cloison. */}
      {(() => {
        const unites = unitesDesAppareils(fixtures ?? [], walls, quads);
        /**
         * LA TAILLE DU SYMBOLE SUIT LE ZOOM.
         *
         * Elle était fixe : à l'échelle d'un logement, onze pixels de
         * pastille par appareil couvraient les murs qu'ils sont
         * censés décrire ; en zoomant sur un mur, la même pastille
         * devenait minuscule au milieu du dessin. Elle se cale
         * désormais sur l'échelle, entre deux bornes — assez petite
         * pour laisser voir le plan, assez grande pour se viser.
         */
        /*
          PLUS PETIT, ET MOINS INTRUSIF — relevé du patron : « des icônes
          légèrement plus petites et plus travaillées ». Le symbole se
          resserre (de 7–13 à 5,5–10 points de rayon), son trait s'affine, et
          un ensemble ne s'étale plus : un symbole, et son nombre.
        */
        /*
          ET AU DÉZOOM, IL RAPETISSE AVEC LE PLAN — relevé du patron : les
          points lumineux suivaient le dézoom, les appareils muraux et leur
          « ×2 » non. Sous soixante pixels par mètre, le symbole décroît à
          proportion (cinq et demi à soixante, deux et demi au plus petit).
        */
        const rayon = rayonDAppareil(mapping.scale);
        const taillePolice = Math.max(6.5, Math.min(9, rayon * 0.72));

        /**
         * OÙ poser le sigle : la première place libre.
         *
         * Il était posé en haut à droite, toujours. Deux appareils
         * voisins — une double prise et une RJ45 à vingt centimètres —
         * écrivaient donc leurs sigles au même endroit, l'un sur
         * l'autre. On essaie les quatre coins, puis on renonce : un
         * sigle illisible vaut moins que pas de sigle du tout, le
         * symbole suffit à dire qu'il y a quelque chose.
         */
        const posesTag: { x: number; y: number; w: number; h: number }[] =
          [];
        const placeTag = (
          cx: number,
          cy: number,
          texte: string,
        ): { x: number; y: number } | null => {
          const w2 = texte.length * taillePolice * 0.58;
          const h2 = taillePolice;
          const coins: [number, number][] = [
            [rayon + 3, -rayon + 1],
            [-rayon - 3 - w2, -rayon + 1],
            [-w2 / 2, -rayon - h2 - 1],
            [-w2 / 2, rayon + h2 + 3],
          ];
          for (const [dx, dy] of coins) {
            const b = { x: cx + dx, y: cy + dy - h2, w: w2, h: h2 };
            const libre = posesTag.every(
              (o) =>
                b.x > o.x + o.w + 1 ||
                o.x > b.x + b.w + 1 ||
                b.y > o.y + o.h + 1 ||
                o.y > b.y + b.h + 1,
            );
            if (libre) {
              posesTag.push(b);
              return { x: b.x, y: cy + dy };
            }
          }
          return null;
        };

        return unites.map((u) => {
          const { f, face, postes } = u;
          const spec = FIXTURES[f.kind];
          // L'interrupteur général garde son violet, même à l'encre unique.
          const teinte = spec.teintePropre ?? encre ?? spec.color;
          const { symbole: symbol, fois } = symboleCompact(postes, f.kind);
          // Le mot de l'architecte (« 2 », « RJ45 », « LV »…) remplace le
          // sigle d'appoint, et le « ×2 » quand il dit déjà le nombre.
          const libelle = libelleDuSymbole(postes, f.kind, f.usage);
          const tag = libelle ? null : assemblyTag(postes);
          // Échelonnement : le deuxième appareil du même point se pose
          // plus loin du mur, sur le même filet. Le premier TOUCHE son mur.
          const lod = navigating ? 0 : elecLod;
          const { p, anchor } = poseDeLUnite(u, mapping, walls, dehors, lod);
          // Le symbole regarde SA face : sa tige rejoint le mur. Le
          // plan pouvant être tourné, l'angle se prend à l'écran.
          const dir =
            (Math.atan2(-face.nz, -face.nx) + view.rot) * (180 / Math.PI) - 90;
          /*
            ET SON FILET S'ARRÊTE AVANT LUI — relevé du patron : « le trait
            rouge ne doit pas traverser l'icône mais s'arrêter 1 px avant ».
            Il filait jusqu'au centre et barrait le symbole. Le jeu : la
            demi-épaisseur de la tige (0,7 dans le repère du symbole, à bout
            rond) et le pixel d'air.
          */
          const { bout } = filetJusquAuSymbole(
            anchor,
            p,
            symbol,
            rayon / 11,
            0.7 * (rayon / 11) + 1,
          );
          return (
            <G
              key={f.id}
              // Le symbole ne dit rien à un lecteur d'écran : l'appareil
              // porte son nom, comme ses frères du catalogue.
              accessibilityLabel={spec.label}
              onPress={
                onSelectFixture
                  ? (e: GestureResponderEvent) => onSelectFixture(f.id, f.wallId, e)
                  : undefined
              }>
              {/* Cible tactile élargie : le symbole fait 22 px, le
                  doigt en demande le double. */}
              <RondAViser cx={p.x} cy={p.y} corps={rayon} marge={8} mini={18} />
              {/*
                PENDANT LE GESTE, UN POINT SUFFIT.

                Le plan glisse sous le doigt : on ne lit pas, on vise. Le
                symbole complet — un fond, une tige, trois tracés — coûte à
                chaque image de ce mouvement, et c'est exactement ce qui
                sépare un plan qui glisse d'un plan qui saute. Il revient
                entier dès que le doigt se lève.
              */}
              {navigating && (
                <Circle cx={p.x} cy={p.y} r={3.4} fill={teinte} />
              )}
              {!navigating && (
              <>
              {/*
                LE SYMBOLE TIENT LE PLAN À TOUTE ÉCHELLE.

                Il n'apparaissait qu'au zoom, et de loin on écrivait le
                SIGLE à sa place. Sur un mur qui en porte trois, les mots se
                chevauchaient et donnaient « PC2TAB » — une bouillie que ni
                l'œil ni le zoom ne démêlent. Un symbole, lui, occupe une
                place fixe et se reconnaît à sa forme : c'est petit d'abord,
                et plus on agrandit, plus on lit.
              */}
              <G>
                  {bout && (
                    <Line
                      x1={anchor.x}
                      y1={anchor.y}
                      x2={bout.x}
                      y2={bout.y}
                      stroke={teinte}
                      strokeWidth={0.9}
                      opacity={0.8}
                    />
                  )}
                  {/*
                    LE HALO SUIT LA FORME DU SYMBOLE — relevé du patron :
                    « le bloc blanc rond derrière les icônes élec prend trop
                    de place, fais juste un contour de l'icône en blanc avec
                    un peu d'opacité. Le blanc cache parfois des cotes. »

                    Un disque plein de la taille du symbole, sur un mur qui
                    en porte quatre, fait quatre trous blancs dans le
                    dessin — et les cotes qui passent dessous disparaissent.
                    Or elles sont la raison d'être du plan.

                    Un anneau aurait le même défaut en plus fin : il masque
                    encore une couronne entière. On repasse donc CHAQUE
                    TRACÉ en blanc, plus épais et à demi transparent, avant
                    de le dessiner en couleur. Le symbole se détache de ce
                    qui passe derrière, et le plan reste visible entre ses
                    traits.

                    LE HALO SE PEINT AVANT LE TRAIT, jamais après : peint
                    après, il effacerait le symbole qu'il est censé
                    détacher. C'est la leçon du liseré de l'icône — « le
                    reflet se peint avant le fil ».
                  */}
                  <G
                    transform={
                      `translate(${p.x}, ${p.y}) ` +
                      `rotate(${dir}) scale(${rayon / 11})`
                    }>
                    {/* HALO_BLANC : le contour, sous le symbole. */}
                    {symbol.map((seg, si) => (
                      <Path
                        key={`halo-${si}`}
                        d={seg.d}
                        stroke="#FFFFFF"
                        strokeWidth={3.6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill={seg.fill ? '#FFFFFF' : 'none'}
                        opacity={0.55}
                      />
                    ))}
                    {symbol.map((seg, si) => (
                      <Path
                        key={si}
                        d={seg.d}
                        stroke={teinte}
                        strokeWidth={1.4}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill={seg.fill ? teinte : 'none'}
                      />
                    ))}
                  </G>
                  {libelle &&
                    (() => {
                      /*
                        LE MOT SE LIT DROIT. Son ancre tourne avec le
                        symbole ; lui non. Hors du rond, il s'écarte de
                        la moitié de son encombrement dans la direction
                        de son ancre : « RJ45 » ne mord pas sur l'arc.
                      */
                      const k = rayon / 11;
                      const a = (dir * Math.PI) / 180;
                      const ox = libelle.ou.x * Math.cos(a) - libelle.ou.y * Math.sin(a);
                      const oy = libelle.ou.x * Math.sin(a) + libelle.ou.y * Math.cos(a);
                      // Il dézoome avec son symbole (relevé du patron).
                      const fs = libelle.taille * k * 1.15;
                      const dedans = libelle.ou.x === 0 && libelle.ou.y > 0;
                      const L = Math.hypot(ox, oy) || 1;
                      const larg = libelle.texte.length * fs * 0.6;
                      const haut = fs * 0.8;
                      const demi = dedans
                        ? 0
                        : (Math.abs(ox / L) * larg + Math.abs(oy / L) * haut) / 2;
                      const lx = p.x + (ox / L) * (L * k + demi);
                      const ly = p.y + (oy / L) * (L * k + demi);
                      return (
                        <SvgText
                          x={lx}
                          y={ly + fs * 0.36}
                          fill={teinte}
                          fontSize={fs}
                          fontWeight="700"
                          textAnchor="middle">
                          {libelle.texte}
                        </SvgText>
                      );
                    })()}
                  {/* « ×3 » : le nombre de postes, en petit, contre le symbole. */}
                  {fois && !libelle?.compte ? (
                    <G>
                      {/* À la taille de SON symbole : il dézoome avec lui. */}
                      <Rect
                        x={p.x + rayon * 0.75}
                        y={p.y - rayon * 1.25}
                        width={rayon * (fois > 9 ? 1.9 : 1.45)}
                        height={rayon * 1.05}
                        rx={rayon * 0.52}
                        fill={teinte}
                      />
                      <SvgText
                        x={p.x + rayon * 0.75 + (rayon * (fois > 9 ? 1.9 : 1.45)) / 2}
                        y={p.y - rayon * 1.25 + rayon * 1.05 * 0.76}
                        fill="#FFFFFF"
                        fontSize={rayon * 0.8}
                        fontWeight="800"
                        textAnchor="middle">
                        {`×${fois}`}
                      </SvgText>
                    </G>
                  ) : null}
                  {(() => {
                    // Le mot vient AVEC LE ZOOM : sous 60 % du détail, il
                    // n'y a pas la place de l'écrire sans recouvrir le
                    // voisin.
                    if (!tag || lod < 0.6) return null;
                    const pose = placeTag(p.x, p.y, tag);
                    if (!pose) return null;
                    return (
                      <SvgText
                        x={pose.x}
                        y={pose.y}
                        fill={teinte}
                        fontSize={taillePolice}
                        fontWeight="800">
                        {tag}
                      </SvgText>
                    );
                  })()}
                  {/* Le repère de circuit : c'est LUI qu'on lit sur le
                      chantier pour savoir quoi tirer où. Posé sous
                      l'appareil pour ne pas se mêler à son sigle. */}
                  {circuitMarks?.get(f.id) && (
                    <SvgText
                      x={p.x}
                      y={p.y + 20}
                      // Même teinte que le tracé et que le schéma du
                      // PDF : un seul code couleur pour toute l'app.
                      fill={markColor(circuitMarks.get(f.id)!)}
                      fontSize={8}
                      fontWeight="900"
                      textAnchor="middle">
                      {circuitMarks.get(f.id)}
                    </SvgText>
                  )}
                </G>
              </>
              )}
            </G>
          );
        });
      })()}
      {pourquoi && !navigating && <MotsDeLaPose fixtures={fixtures ?? []} {...{ pourquoi, walls, quads, mapping, dehors, elecLod, encre }} />}
    </>
  );
}

/**
 * LE MOT DE CHAQUE PLAQUE NEUVE, du côté de la pièce, dans l'ordre où l'on en a
 * besoin : là où deux mots se couvriraient, le second attend qu'on zoome.
 */
function MotsDeLaPose({
  fixtures,
  pourquoi,
  walls,
  quads,
  mapping,
  dehors,
  elecLod,
  encre,
}: {
  fixtures: Fixture[];
  pourquoi: Map<string, string>;
  walls: WallSeg[];
  quads: Map<string, { a1: Pt; b1: Pt; a2: Pt; b2: Pt } | undefined>;
  mapping: Mapping;
  dehors?: Map<string, 1 | -1>;
  elecLod: number;
  encre?: string;
}) {
  const rayon = rayonDAppareil(mapping.scale);
  const taille = 9;
  const h = taille + 6;
  const unites = unitesDesAppareils(fixtures, walls, quads).map((u) => ({ u, p: poseDeLUnite(u, mapping, walls, dehors, elecLod).p }));
  const pris = unites.map(({ p }) => ({ x: p.x - rayon, y: p.y - rayon, w: 2 * rayon, h: 2 * rayon }));
  return (
    <G pointerEvents="none">
      {unites.map(({ u, p }) => {
        const mot = u.membres.map((f) => pourquoi.get(f.id)).find((m) => m);
        if (!mot) return null;
        const w = mot.length * taille * 0.56 + 10;
        // Vers l'intérieur de la pièce, à l'écran : le plan peut être tourné.
        const o = mapping.toPx({ x: 0, z: 0 });
        const v = mapping.toPx({ x: u.face.nx, z: u.face.nz });
        const L = Math.hypot(v.x - o.x, v.y - o.y) || 1;
        const [nx, ny] = [(v.x - o.x) / L, (v.y - o.y) / L];
        const place = [0, 1, 2]
          .map((k) => {
            const d = rayon + 3 + Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2) + k * (h + 2) * (Math.abs(nx) > 0.7 ? 0 : 1);
            const cote = Math.abs(nx) > 0.7 ? [0, h + 1, -h - 1][k] : 0;
            return { x: p.x + nx * d - w / 2, y: p.y + ny * d - h / 2 + cote, w, h };
          })
          .find((b) => pris.every((q) => b.x > q.x + q.w || q.x > b.x + b.w || b.y > q.y + q.h || q.y > b.y + b.h));
        if (!place) return null;
        pris.push(place);
        return (
          <G key={`mot-${u.f.id}`}>
            <Rect x={place.x} y={place.y} width={w} height={h} rx={h / 2} fill={encre ?? FIXTURES[u.f.kind].color} opacity={0.94} />
            <SvgText x={place.x + w / 2} y={place.y + h / 2 + taille * 0.35} fill="#FFFFFF" fontSize={taille} fontWeight="700" textAnchor="middle">
              {mot}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
}
