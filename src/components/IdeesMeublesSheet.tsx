/**
 * LES IDÉES DE MEUBLES D'UNE PIÈCE — vote 49, la sœur des « Idées d'éclairage ».
 *
 * Sa pièce en haut ; dessous, trois façons d'y vivre, et la sienne. On touche
 * une carte, la maquette change, sous le même angle : on compare. Rien ne
 * s'écrit au plan avant le bouton ; la croix ou un appel laissent tout intact.
 *
 * DÉJÀ MEUBLÉE, LA PIÈCE GARDE TOUT. « Garder mes meubles » n'existe que là, et
 * il est allumé ; éteint, la maquette montre le résultat et le bouton le dit.
 *
 * LE CHOIX D'UNE PIÈCE TIENT QUAND ON PASSE À UNE AUTRE. Un débutant choisit sa
 * douche, touche l'onglet du WC, et « Mettre ces meubles » : il attend les deux.
 * L'onglet porte une coche, et le bouton pose tout ce qui a été choisi.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Texte';
import { ideesUneAUne, type IdeeDeMeubles } from '../geometry/ideesDeMeubles';
import { avecCesMeubles, lirePieceAVivre, poseDeLIdee, type PieceLue, type PlanAMeubler, type PoseDeMeubles } from '../geometry/pieceAVivre';
import { accorderALaPiece } from '../geometry/ambiances';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { haptic } from '../ui/haptic';
import { Bouton } from './Bouton';
import { PieceTournante } from './DecorSheet';
import { EnTeteFenetre } from './EnTeteFenetre';
import { fondDeCarte } from './PetiteFeuille';
import { PlanMeuble } from './PlanMeuble';
import { Presse } from './Presse';
import { SheetShell } from './Sheet';

const BORD = 18;
const ECART = 10;
const DESSIN = 104;
/** Trois idées à la fois, et sa pièce : quatre cartes, un regard. */
const PAR_PAGE = 3;
const MA_PIECE = 'ma-piece';
/** Le temps d'un calcul avant de rendre la main à l'écran. */
const SOUFFLE = 12;

/** Ce qu'on a réglé dans une pièce. `pose` : ce qu'on y a choisi, prêt à écrire ; `null` : « Ma pièce ». */
interface Choix { garder: boolean; page: number; choisie: string; pose: PoseDeMeubles | null; enlevent: number }
const RIEN: Choix = { garder: true, page: 0, choisie: MA_PIECE, pose: null, enlevent: 0 };
const AUCUNE: IdeeDeMeubles[] = [];

export function IdeesMeublesSheet({
  roomId,
  plan,
  pieces = [],
  onPiece,
  onPoser,
  onUnParUn,
  onClose,
}: {
  /** La pièce à meubler ; `null` : la feuille est fermée. */
  roomId: string | null;
  plan: PlanAMeubler;
  /** Ouverte sans pièce choisie : celles qu'on peut prendre. */
  pieces?: { id: string; name: string }[];
  onPiece?: (id: string) => void;
  onPoser: (pose: PoseDeMeubles) => void;
  /** Le catalogue, pour qui préfère choisir lui-même. */
  onUnParUn?: () => void;
  onClose: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const { width, height, fontScale } = useWindowDimensions();
  // La feuille se vide pendant qu'elle descend : on garde la dernière pièce.
  const derniere = useRef(roomId);
  if (roomId) derniere.current = roomId;
  const id = roomId ?? derniere.current;
  const [choix, setChoix] = useState<Record<string, Choix>>({});
  /** Les idées trouvées pour CETTE lecture : celles de la pièce d'avant ne passent jamais pour les siennes. */
  const [trouvees, setTrouvees] = useState<{ de: PieceLue | null; idees: IdeeDeMeubles[]; fini: boolean }>({ de: null, idees: AUCUNE, fini: false });
  const memoire = useRef(new Map<PieceLue, IdeeDeMeubles[]>());
  const lectures = useRef(new Map<string, { plan: PlanAMeubler; lues: Map<boolean, PieceLue | null> }>());
  const repos = useRef(0);
  const bande = useRef<ScrollView>(null);
  const places = useRef(new Map<string, number>());
  /** Moins de cartes, et la feuille rapetissait : la maquette sautait sous le doigt. */
  const [plancher, setPlancher] = useState(0);
  // Rouverte, ou le plan a changé dessous : on repart de rien. Pendant le rendu, avant qu'un vieux choix ne se voie.
  const [lie, setLie] = useState<PlanAMeubler | null>(null);
  const aLier = roomId ? plan : null;
  if (aLier !== lie) {
    setLie(aLier);
    if (aLier) {
      setChoix({});
      memoire.current.clear();
      lectures.current.clear();
      places.current.clear();
    }
  }
  const { garder, page, choisie, pose: retenue } = (id && choix[id]) || RIEN;
  const regler = (o: Partial<Choix>) => id && setChoix((c0) => ({ ...c0, [id]: { ...(c0[id] ?? RIEN), ...o } }));
  useEffect(() => setPlancher(0), [width, height, fontScale]);

  /*
    LA PIÈCE SE LIT AVEC CE QU'ON A DÉJÀ CHOISI AILLEURS : le lave-linge pris dans
    la salle d'eau ne se propose plus à la buanderie. Lue une fois, elle le reste :
    en y revenant, on retrouve les mêmes idées et la sienne.
  */
  let lecture = id && roomId ? lectures.current.get(id) : undefined;
  if (id && roomId && !lecture) {
    const ailleurs = Object.entries(choix).flatMap(([p, x]) => (p !== id && x.pose ? [x.pose] : []));
    lecture = { plan: ailleurs.length ? { ...plan, objects: ailleurs.reduce(avecCesMeubles, plan.objects) } : plan, lues: new Map() };
    lectures.current.set(id, lecture);
  }
  // Refermée, la feuille descend avec ce qu'elle montrait.
  const derniereLecture = useRef(lecture);
  if (lecture) derniereLecture.current = lecture;
  const vu = derniereLecture.current?.plan ?? plan;
  const lues = derniereLecture.current?.lues;
  if (id && lues && !lues.has(garder)) lues.set(garder, lirePieceAVivre(vu, id, garder));
  const lue = lues?.get(garder) ?? null;
  /*
    ELLE RÉFLÉCHIT SANS FIGER L'ÉCRAN : quelques millisecondes à la fois, et
    chaque idée paraît dès qu'elle est prête.
  */
  useEffect(() => {
    if (!roomId || !lue) return;
    const deja = memoire.current.get(lue);
    setTrouvees({ de: lue, idees: deja ?? AUCUNE, fini: !!deja });
    if (deja) return;
    const suite = ideesUneAUne(lue.piece);
    const toutes: IdeeDeMeubles[] = [];
    let t: ReturnType<typeof setTimeout>;
    const avancer = () => {
      const depart = Date.now();
      const avant = toutes.length;
      let fini = false;
      do {
        const pas = suite.next();
        fini = !!pas.done;
        if (!pas.done && pas.value) toutes.push(pas.value);
      } while (!fini && Date.now() - depart < SOUFFLE);
      if (fini) memoire.current.set(lue, toutes);
      if (fini || toutes.length > avant) setTrouvees({ de: lue, idees: [...toutes], fini });
      if (!fini) t = setTimeout(avancer, 0);
    };
    t = setTimeout(avancer, 0);
    return () => clearTimeout(t);
  }, [roomId, lue]);
  const siennes = trouvees.de === lue;
  const idees = siennes ? trouvees.idees : AUCUNE;
  const cherche = !!lue && !(siennes && trouvees.fini);

  const poses = useMemo(
    () =>
      new Map(
        idees.map((i) => {
          const pose = poseDeLIdee(vu, lue!, id!, i, i.id);
          // À l'image, les teintes qu'ils auront en arrivant.
          return [i.id, { ...pose, ajouter: pose.ajouter.map((o) => accorderALaPiece(o, vu.rooms)) }] as const;
        }),
      ),
    // `idees` suit `lue` : une idée d'avant ne se pose jamais sur la pièce d'après.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [idees],
  );
  const pages = Math.max(1, Math.ceil(idees.length / PAR_PAGE));
  const vues = idees.slice((page % pages) * PAR_PAGE, (page % pages) * PAR_PAGE + PAR_PAGE);
  const prise = vues.find((i) => i.id === choisie) ?? null;
  // Revenu sur une pièce avant la fin d'une recherche : son choix est déjà là.
  const pose = prise ? poses.get(prise.id)! : retenue;
  const cle = pose ? choisie : MA_PIECE;
  const siens = lue?.siens ?? 0;
  useEffect(() => {
    if (roomId && prise) regler({ pose: poses.get(prise.id)!, enlevent: garder ? 0 : siens });
    // `prise` et `poses` disent tout de ce qu'on retient.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prise, poses]);
  const meubles = useMemo(() => plan.objects.filter((o) => o.roomId === id), [plan, id]);
  const essai = useMemo(() => (pose ? avecCesMeubles(vu.objects, pose) : vu === plan ? null : vu.objects), [vu, plan, pose]);

  /** Tout ce qui a été choisi, ici et ailleurs. */
  const ailleurs = Object.entries(choix).filter(([p, x]) => p !== id && x.pose).map(([, x]) => x);
  const ensemble = [...(pose ? [pose] : []), ...ailleurs.map((x) => x.pose!)];
  const enlevent = ailleurs.reduce((n, x) => n + x.enlevent, pose && !garder ? siens : 0);
  const poser = () =>
    ensemble.length && id
      ? onPoser({ roomId: id, retirer: ensemble.flatMap((p) => p.retirer), ajouter: ensemble.flatMap((p) => p.ajouter) })
      : onClose();

  const room = plan.rooms.find((r) => r.id === id);
  const large = Math.min(width, 620) - 2 * BORD;
  const gros = fontScale > 1.3;
  const carte = gros ? large : (large - ECART) / 2;
  const hautDeLaVue = Math.round(Math.min(300, height * (gros ? 0.24 : height < 700 ? 0.25 : 0.31)));
  const aucune = !!lue && !cherche && idees.length === 0;

  const choisir = (neuve: string) => {
    if (neuve === cle) return;
    haptic('leger');
    repos.current = Date.now();
    regler({ choisie: neuve, ...(neuve === MA_PIECE ? { pose: null, enlevent: 0 } : null) });
  };

  const laCarte = (sienne: string, nom: string, detail: string, dessin: React.ReactNode) => {
    const cette = sienne === cle;
    return (
      <Presse
        key={sienne}
        accessibilityRole="button"
        accessibilityLabel={detail ? `${nom}, ${detail}` : nom}
        accessibilityState={{ selected: cette }}
        style={[s.carte, { width: carte }, cette && s.cartePrise]}
        onPress={() => choisir(sienne)}>
        {dessin}
        <Text style={[s.nom, cette && s.nomPris]}>{nom}</Text>
        {detail ? <Text style={s.detail}>{detail}</Text> : null}
      </Presse>
    );
  };
  const dessine = (objets: readonly (typeof plan.objects)[number][], neufs?: readonly (typeof plan.objects)[number][]) => (
    <PlanMeuble piece={lue!.piece} meubles={objets} neufs={garder && siens > 0 ? neufs : undefined} largeur={carte - 4} hauteur={DESSIN} />
  );

  return (
    <SheetShell
      visible={!!roomId}
      onClose={onClose}
      defile={false}
      styleFeuille={s.feuille}
      entete={<EnTeteFenetre titre="Idées de meubles" sousTitre={pieces.length > 1 ? null : room?.name || null} style={s.tete} />}>
      {pieces.length > 1 ? (
        <ScrollView ref={bande} horizontal showsHorizontalScrollIndicator={false} style={s.bande} contentContainerStyle={s.pastilles}>
          {pieces.map((p) => {
            const a = p.id === id ? !!pose : !!choix[p.id]?.pose;
            return (
              <Presse
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={a ? `${p.name}, idée choisie` : p.name}
                accessibilityState={{ selected: p.id === id }}
                style={[s.pastille, p.id === id && s.pastillePrise]}
                // Ouverte sur une pièce du bout de la rangée, son onglet se voit.
                onLayout={(e) => {
                  const { x } = e.nativeEvent.layout;
                  if (p.id === id && !places.current.has(p.id)) bande.current?.scrollTo({ x: Math.max(0, x - 3 * BORD), animated: false });
                  places.current.set(p.id, x);
                }}
                onPress={() => {
                  haptic('leger');
                  onPiece?.(p.id);
                }}>
                {a ? (
                  <View style={s.faite}>
                    <Text style={s.faiteSigne} allowFontScaling={false}>✓</Text>
                  </View>
                ) : null}
                <Text style={[s.pastilleMot, p.id === id && s.pastilleMotPris]} maxFontSizeMultiplier={PLAFOND_BARRE}>{p.name}</Text>
              </Presse>
            );
          })}
        </ScrollView>
      ) : null}
      {!lue ? (
        <Text style={s.vide}>Les murs de cette pièce ne se rejoignent pas encore. Fermez-la sur le plan, et les idées viendront.</Text>
      ) : (
        <>
          <View style={[s.vue, { height: hautDeLaVue }]} onTouchStart={() => (repos.current = Date.now())}>
            {roomId ? <PieceTournante key={id} pieceId={id} repos={repos} fixe meubles={essai} /> : null}
          </View>

          <ScrollView
            style={s.liste}
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              setPlancher((p) => (h > p + 0.5 ? h : p));
            }}
            contentContainerStyle={[s.grille, { minHeight: plancher }]}>
            {siens > 0 ? (
              <Presse
                accessibilityRole="switch"
                accessibilityLabel="Garder mes meubles"
                accessibilityState={{ checked: garder }}
                style={s.garder}
                onPress={() => {
                  haptic('leger');
                  regler({ garder: !garder, pose: null, enlevent: 0 });
                }}>
                <View style={[s.coche, garder && s.cochePrise]}>
                  <Text style={s.cocheSigne} allowFontScaling={false}>{garder ? '✓' : ''}</Text>
                </View>
                <Text style={s.garderNom}>Garder mes meubles</Text>
              </Presse>
            ) : null}
            {aucune ? (
              <Text style={s.rien}>
                {siens > 0 && garder
                  ? 'Plus de place pour une idée autour de vos meubles.'
                  : 'Aucune idée ne tient bien dans cette pièce.'}
              </Text>
            ) : null}
            {vues.map((i) => laCarte(i.id, i.nom, i.detail, dessine(avecCesMeubles(meubles, poses.get(i.id)!), poses.get(i.id)!.ajouter)))}
            {cherche
              ? Array.from({ length: PAR_PAGE - vues.length }, (_, i) => (
                  <View key={`attente-${i}`} accessible={false} style={[s.carte, s.attente, { width: carte }]}>{dessine([])}</View>
                ))
              : null}
            {laCarte(MA_PIECE, 'Ma pièce', 'Comme aujourd’hui', dessine(meubles))}
            {idees.length > PAR_PAGE ? (
              <Presse
                accessibilityRole="button"
                accessibilityLabel="D’autres idées"
                style={s.autres}
                onPress={() => {
                  haptic('leger');
                  const suivante = (page + 1) % pages;
                  // On comparait une idée : la maquette passe à la première des nouvelles.
                  regler({ page: suivante, ...(prise ? { choisie: idees[suivante * PAR_PAGE].id } : null) });
                }}>
                <Text style={s.autresMot}>D’autres idées</Text>
              </Presse>
            ) : null}
            {onUnParUn ? (
              <Presse accessibilityRole="button" accessibilityLabel="Choisir un par un" style={s.unParUn} onPress={onUnParUn}>
                <Text style={s.unParUnMot}>Choisir un par un</Text>
              </Presse>
            ) : null}
          </ScrollView>

          <View style={s.filet} />
          <View style={s.pied}>
            <Bouton
              label={!ensemble.length ? 'Garder ma pièce' : enlevent > 1 ? `Remplacer mes ${enlevent} meubles` : enlevent ? 'Remplacer mon meuble' : 'Mettre ces meubles'}
              onPress={poser}
            />
          </View>
        </>
      )}
    </SheetShell>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    feuille: { paddingBottom: 0 },
    tete: { flexShrink: 0 },
    vide: { color: c.inkSoft, fontSize: 15, lineHeight: 21, marginTop: 14, marginBottom: 34 },
    // Dix points sous la croix : à douze, la pastille de droite passait à quatre d'elle.
    bande: { flexGrow: 0, flexShrink: 0, marginTop: 18, marginHorizontal: -BORD },
    pastilles: { flexDirection: 'row', gap: 8, paddingHorizontal: BORD },
    pastille: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: c.surfaceSunken },
    pastillePrise: { backgroundColor: c.ink },
    pastilleMot: { color: c.ink, fontSize: 14, fontWeight: '700' },
    pastilleMotPris: { color: c.surface },
    faite: { width: 18, height: 18, borderRadius: 9, marginLeft: -4, backgroundColor: c.blue, alignItems: 'center', justifyContent: 'center' },
    faiteSigne: { color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontWeight: '800' },
    vue: { flexShrink: 0, marginTop: 6, overflow: 'hidden' },
    liste: { flexShrink: 1, marginTop: 8, marginHorizontal: -BORD },
    grille: { flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', gap: ECART, paddingHorizontal: BORD, paddingBottom: 14 },
    garder: { width: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
    garderNom: { flexShrink: 1, color: c.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' },
    coche: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
    cochePrise: { backgroundColor: c.blue, borderColor: c.blue },
    cocheSigne: { color: '#FFFFFF', fontSize: 15, lineHeight: 18, fontWeight: '800' },
    rien: { width: '100%', color: c.inkSoft, fontSize: 15, lineHeight: 21, marginVertical: 4 },
    carte: { borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: fondDeCarte(c), paddingBottom: 10, overflow: 'hidden' },
    cartePrise: { borderColor: c.blue },
    attente: { minHeight: DESSIN + 48, opacity: 0.45 },
    nom: { color: c.ink, fontSize: 15, lineHeight: 19, fontWeight: '700', paddingHorizontal: 10 },
    nomPris: { fontWeight: '800' },
    detail: { color: c.inkSoft, fontSize: 13, lineHeight: 17, paddingHorizontal: 10, marginTop: 1 },
    autres: { width: '100%', minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23, backgroundColor: c.surfaceSunken },
    autresMot: { color: c.ink, fontSize: 15, fontWeight: '700' },
    unParUn: { width: '100%', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    unParUnMot: { color: c.bleuTexte, fontSize: 15, fontWeight: '700' },
    filet: { height: StyleSheet.hairlineWidth, marginHorizontal: -BORD, backgroundColor: c.lineStrong, flexShrink: 0 },
    pied: { flexShrink: 0, paddingTop: 10, paddingBottom: 30 },
  }),
);
