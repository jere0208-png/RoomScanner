/**
 * LES IDÉES D'ÉCLAIRAGE D'UNE PIÈCE — demande du patron (31/12/2026) : « l'app
 * doit réfléchir et proposer un large choix intelligent ».
 *
 * La pièce en haut, le soir, lampes allumées ; dessous, les idées dessinées sur
 * SON plan. On touche une carte, la pièce change aussitôt ; « Poser » pose
 * tout, et un seul « Annuler » enlève tout. Rien n'est écrit au plan avant.
 *
 * Des lampes déjà choisies ? Les idées qui les gardent passent devant. À la fin
 * de la liste, le même geste peut éclairer les autres pièces, dans le même style.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Texte';
import { ligneDeSpots, SPOTS_MAXI, SPOTS_MINI } from '../geometry/ligneDeSpots';
import type { StyleDeLuminaire } from '../geometry/luminaires';
import { autresPieces, avecLaPose, lirePieceAEclairer, poseDeLaProposition, poseDuLogement, type PlanAEclairer, type PoseDEclairage } from '../geometry/pieceAEclairer';
import { enElectricien, proposerEclairage, remettreDAplomb, type FamilleDEclairage, type PropositionDEclairage } from '../geometry/propositionsLumiere';
import { useModeElec } from '../store/usage';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { bandeFranche, type Bande } from '../ui/bandeFranche';
import { haptic } from '../ui/haptic';
import { Bouton } from './Bouton';
import { BoutonRond } from './BoutonRond';
import { PieceTournante, useMoinsDeMouvement } from './DecorSheet';
import { EnTeteFenetre } from './EnTeteFenetre';
import { fondDeCarte } from './PetiteFeuille';
import { LampesDeLaCarte } from './LampesDeLaCarte';
import { PlanEclaire } from './PlanEclaire';
import { Presse } from './Presse';
import { SheetShell } from './Sheet';

export const STYLES_DE_LUMIERE: { cle: StyleDeLuminaire; nom: string }[] = [
  { cle: 'epure', nom: 'Moderne' },
  { cle: 'chaleureux', nom: 'Chaleureux' },
  { cle: 'industriel', nom: 'Industriel' },
  { cle: 'naturel', nom: 'Naturel' },
  { cle: 'chic', nom: 'Chic' },
];

const TOUS_LES_STYLES = [{ cle: undefined, nom: 'Tous les styles' }, ...STYLES_DE_LUMIERE];

const BORD = 18;
const ECART = 10;
const DESSIN = 118;
/** La colonne des vrais modèles, à droite du petit plan. */
const LAMPES = 66;
const AU_NOMBRE = 'au-nombre';
/** Combien d'idées gardent les lampes en place : le reste du choix est dessous. */
const COMPLEMENTS = 4;

export function EclairageSheet({
  roomId,
  plan,
  onPoser,
  onClose,
}: {
  /** La pièce à éclairer ; `null` : la feuille est fermée. */
  roomId: string | null;
  plan: PlanAEclairer;
  onPoser: (pose: PoseDEclairage, roomId: string) => void;
  onClose: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const { width, height, fontScale } = useWindowDimensions();
  // La feuille se vide pendant qu'elle descend : on garde la dernière pièce.
  const derniere = useRef(roomId);
  if (roomId) derniere.current = roomId;
  const id = roomId ?? derniere.current;
  const [style, setStyle] = useState<StyleDeLuminaire | undefined>();
  const [choisie, setChoisie] = useState<string | null>(null);
  /** Le style change : on garde la même idée, dans ses nouveaux luminaires. */
  const [idee, setIdee] = useState<FamilleDEclairage | null>(null);
  const [nombre, setNombre] = useState(4);
  /** Les autres pièces aussi. */
  const [partout, setPartout] = useState(false);
  const repos = useRef(0);
  useEffect(() => {
    if (!roomId) return;
    // Le logement a déjà un style : les idées s'y accordent. « Tous les styles » reste à un appui.
    setStyle(lirePieceAEclairer(plan, roomId)?.styleDuLogement);
    setChoisie(null);
    setIdee(null);
    setPartout(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const piece = useMemo(() => (id ? lirePieceAEclairer(plan, id) : null), [plan, id]);
  /** Celles qui gardent les lampes déjà choisies : les remettre d'aplomb, puis ce qui manque. */
  const gardent = useMemo(() => {
    if (!piece?.deja?.length) return [];
    const aplomb = remettreDAplomb(piece);
    return [...(aplomb ? [aplomb] : []), ...proposerEclairage(piece, { style, completer: true, max: COMPLEMENTS })];
  }, [piece, style]);
  const neuves = useMemo(() => (piece ? proposerEclairage(piece, { style }) : []), [piece, style]);
  const idees = useMemo(() => [...gardent, ...neuves], [gardent, neuves]);
  const ligne = useMemo(() => (piece ? ligneDeSpots(piece, nombre, style) : null), [piece, nombre, style]);
  const toutes = useMemo(() => (ligne ? [...idees, ligne] : idees), [idees, ligne]);
  const prise = toutes.find((p) => p.id === choisie) ?? toutes.find((p) => p.famille === idee) ?? toutes[0];
  const pose = useMemo(() => (id && prise ? poseDeLaProposition(plan, id, prise) : null), [plan, id, prise]);
  const essai = useMemo(() => {
    if (!pose) return null;
    const vu = avecLaPose(plan, pose);
    return {
      ceiling: vu.ceiling.filter((x) => x.roomId === id),
      // Une applique sans interrupteur s'allume quand même ici : on montre la lumière.
      fixtures: vu.fixtures.filter((f) => f.kind === 'applique').map((f) => (f.commands?.length ? f : { ...f, commands: ['essai'] })),
    };
  }, [plan, pose, id]);

  /** Les lampes d'une carte : avec celles qu'on garde. */
  const surLaCarte = (p: PropositionDEclairage) => {
    if (!p.complete) return p.points;
    const partent = new Set(p.deplace?.map((x) => x.id));
    return [...(piece?.deja ?? []).filter((x) => !partent.has(x.id)), ...p.points];
  };
  const autres = useMemo(() => (id ? autresPieces(plan, id).length : 0), [plan, id]);
  /** Ce qui sera vraiment écrit au plan : cette pièce, ou tout le logement. */
  const entiere = useMemo(() => (partout && autres && id && prise ? poseDuLogement(plan, id, prise, style) : pose), [partout, autres, plan, id, prise, style, pose]);
  const poser = () => {
    if (entiere && id) onPoser(entiere, id);
  };
  /*
    LE DERNIER GESTE NE FAIT PAS PEUR — neuf lecteurs neufs. « Remplacer les lampes » faisait croire à un achat ;
    « seront remplacées », à une perte ; « mon plan », à un devis. Le bouton dit ce qu'on fait, toujours pareil ; la
    phrase dit ce qui s'en va, et qu'on peut revenir. (Une lampe recentrée revient : elle ne s'en va pas.)
  */
  // Une commande refaite (double allumage, va-et-vient) part et revient aussi : ce n'est pas une lampe.
  const lampesDuPlan = useMemo(() => new Set([...plan.ceiling, ...plan.fixtures.filter((f) => f.kind === 'applique')].map((x) => x.id)), [plan]);
  const combien = (p: PoseDEclairage | null) => (p ? p.retirer.filter((x) => lampesDuPlan.has(x)).length : 0);
  const partent = combien(entiere) - (prise?.deplace ? combien(pose) : 0);
  const neuvesPosees = entiere ? entiere.ceiling.length + entiere.fixtures.filter((f) => f.kind === 'applique').length : 0;
  const remplace = partent ? `${neuvesPosees > 1 ? 'Elles prennent' : 'Elle prend'} la place de ${partent > 1 ? `vos ${partent} lampes` : 'votre lampe'}. Vous pourrez annuler.` : null;
  const modeElec = useModeElec();
  const dire = (mots: string) => (modeElec ? enElectricien(mots) : mots);

  /*
    LA PIÈCE S'ALLUME — à l'ouverture, et à chaque carte touchée. Trois lecteurs
    neufs sur trois ne savaient pas que toucher une carte change la grande image :
    elle porte donc le nom de la carte, et passe de la pénombre à la lumière.
  */
  const moins = useMoinsDeMouvement();
  const penombre = useRef(new Animated.Value(0)).current;
  const montree = roomId && prise ? `${roomId}/${prise.id}/${prise.id === AU_NOMBRE ? nombre : ''}` : null;
  useEffect(() => {
    if (!montree || moins) return;
    penombre.setValue(0.55);
    const a = Animated.timing(penombre, { toValue: 0, duration: 650, delay: 120, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [montree, moins, penombre]);

  const room = plan.rooms.find((r) => r.id === id);
  const large = Math.min(width, 620) - 2 * BORD;
  /** Grand texte : une carte par rang, et sa raison dedans ; le pied laisse sa place au choix. */
  const gros = fontScale > 1.3;
  const carte = gros ? large : (large - ECART) / 2;
  const hautDeLaVue = Math.round(Math.min(290, height * (gros ? 0.24 : height < 700 ? 0.22 : 0.31)));
  const choisir = (cle: string) => {
    if (cle === prise?.id) return;
    haptic('leger');
    repos.current = Date.now();
    setChoisie(cle);
  };
  const compter = (n: number) => {
    haptic('leger');
    setNombre(Math.max(SPOTS_MINI, Math.min(SPOTS_MAXI, n)));
    setChoisie(AU_NOMBRE);
  };

  /** Les mots se mesurent une fois ; la rangée se règle alors pour être coupée au milieu d'un bouton. */
  const mots = useRef<number[]>([]);
  const [bande, setBande] = useState<Bande>({ ecart: 8, marge: 14 });
  const mesurer = (i: number, l: number) => {
    mots.current[i] = l;
    if (TOUS_LES_STYLES.some((_, k) => !(mots.current[k] > 0))) return;
    const b = bandeFranche(mots.current, Math.min(width, 620), BORD);
    if (b.ecart !== bande.ecart || b.marge !== bande.marge) setBande(b);
  };

  const nomDe = (p: PropositionDEclairage) => (p.id === AU_NOMBRE ? `${nombre} spots en ligne` : dire(p.nom));

  const laCarte = (p: PropositionDEclairage, i: number) => {
    const cette = p.id === prise?.id;
    const compte = p.id === AU_NOMBRE;
    const nom = nomDe(p);
    return (
      <View key={p.id} style={[s.carte, { width: carte }, cette && s.cartePrise]}>
        <Presse
          accessibilityRole="button"
          accessibilityLabel={i === 0 && !compte ? `${nom}, conseillé` : nom}
          accessibilityHint={dire(p.raison)}
          accessibilityState={{ selected: cette }}
          onPress={() => choisir(p.id)}>
          <View style={s.dessin}>
            <PlanEclaire piece={piece!} points={surLaCarte(p)} largeur={carte - 4 - LAMPES} hauteur={DESSIN} />
            <LampesDeLaCarte points={p.points} largeur={LAMPES - 6} hauteur={DESSIN} />
          </View>
          {i === 0 && !compte ? <Text style={s.conseil}>Conseillé</Text> : null}
          <Text style={[s.nom, cette && s.nomPris, compte && s.nomCompte]}>{nom}</Text>
          {gros && cette ? <Text style={[s.raison, s.raisonDeCarte]}>{dire(p.raison)}</Text> : null}
        </Presse>
        {compte ? (
          <View style={s.compteur}>
            <BoutonRond accessibilityLabel="Un spot de moins" onPress={() => compter(nombre - 1)}>
              <Text style={s.signe} allowFontScaling={false}>−</Text>
            </BoutonRond>
            <BoutonRond accessibilityLabel="Un spot de plus" onPress={() => compter(nombre + 1)}>
              <Text style={s.signe} allowFontScaling={false}>+</Text>
            </BoutonRond>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SheetShell
      visible={!!roomId}
      onClose={onClose}
      defile={false}
      styleFeuille={s.feuille}
      entete={<EnTeteFenetre titre="Idées d’éclairage" sousTitre={room?.name || null} style={s.tete} />}>
      {!piece || !prise ? (
        <Text style={s.vide}>
          Pas de place sûre trouvée pour une lampe dans cette pièce. Posez-la vous-même, depuis « Plafond ».
        </Text>
      ) : (
        <>
          <View style={[s.vue, { height: hautDeLaVue }]} onTouchStart={() => (repos.current = Date.now())}>
            {roomId ? (
              <View style={s.piece}>
                <PieceTournante pieceId={id} repos={repos} essai={essai} />
                <Animated.View testID="penombre" pointerEvents="none" style={[s.penombre, { opacity: penombre }]} />
              </View>
            ) : null}
            <View pointerEvents="none" style={[s.etiquette, { maxWidth: large }]} accessible={false}>
              <Text style={s.etiquetteMot} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PLAFOND_BARRE}>{nomDe(prise)}</Text>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bande} contentContainerStyle={[s.pastilles, { gap: bande.ecart }]}>
            {TOUS_LES_STYLES.map((x, i) => (
              <Presse
                key={x.nom}
                accessibilityRole="button"
                accessibilityLabel={x.cle ? `Style ${x.nom.toLowerCase()}` : x.nom}
                accessibilityState={{ selected: style === x.cle }}
                style={[s.pastille, { paddingHorizontal: bande.marge }, style === x.cle && s.pastillePrise]}
                onPress={() => {
                  haptic('leger');
                  setStyle(x.cle);
                  if (choisie === AU_NOMBRE) return;
                  setIdee(choisie ? prise.famille : idee);
                  setChoisie(null);
                }}>
                <Text
                  style={[s.pastilleMot, style === x.cle && s.pastilleMotPris]}
                  maxFontSizeMultiplier={PLAFOND_BARRE}
                  onLayout={(e) => mesurer(i, e.nativeEvent.layout.width)}>
                  {x.nom}
                </Text>
              </Presse>
            ))}
          </ScrollView>

          <ScrollView style={s.liste} contentContainerStyle={s.grille} onTouchStart={() => (repos.current = Date.now())}>
            {gardent.length > 0 ? <Text style={s.titre} accessibilityRole="header">Garder mes lampes</Text> : null}
            {gardent.map(laCarte)}
            {gardent.length > 0 ? <Text style={s.titre} accessibilityRole="header">Tout changer</Text> : null}
            {toutes.slice(gardent.length).map((p, i) => laCarte(p, i + gardent.length))}
            {autres > 0 ? (
              <Presse
                accessibilityRole="switch"
                accessibilityLabel={autres > 1 ? `Éclairer aussi les ${autres} autres pièces` : 'Éclairer aussi l’autre pièce'}
                accessibilityState={{ checked: partout }}
                style={[s.partout, partout && s.cartePrise]}
                onPress={() => {
                  haptic('leger');
                  setPartout((v) => !v);
                }}>
                <View style={[s.coche, partout && s.cochePrise]}>
                  <Text style={s.cocheSigne} allowFontScaling={false}>{partout ? '✓' : ''}</Text>
                </View>
                <View style={s.partoutMots}>
                  <Text style={s.partoutNom}>{autres > 1 ? `Éclairer aussi les ${autres} autres pièces` : 'Éclairer aussi l’autre pièce'}</Text>
                  <Text style={s.partoutAide}>Dans le même style</Text>
                </View>
              </Presse>
            ) : null}
          </ScrollView>

          <View style={s.filet} />
          <View style={s.pied}>
            {!gros || remplace ? (
              <Text style={s.raison}>
                {gros ? null : dire(prise.raison)}
                {remplace ? (gros ? remplace : ` ${remplace}`) : null}
              </Text>
            ) : null}
            <Bouton label="Mettre ces lampes" onPress={poser} />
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
    vue: { flexShrink: 0, marginTop: 10 },
    penombre: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#0E0B08' },
    // Sous le nom, pas derrière : une lampe au fond de la pièce se voit toujours.
    piece: { flex: 1, marginTop: 34, borderRadius: radius.lg, overflow: 'hidden' },
    // Le liseré bleu de la carte choisie, repris sur la grande image : c'est elle qu'on regarde.
    etiquette: { position: 'absolute', left: 0, top: 0, minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 18, backgroundColor: c.surface, borderWidth: 2, borderColor: c.blue },
    etiquetteMot: { color: c.ink, fontSize: 14, lineHeight: 18, fontWeight: '800' },
    bande: { flexGrow: 0, flexShrink: 0, marginTop: 12, marginHorizontal: -BORD },
    pastilles: { flexDirection: 'row', gap: 8, paddingHorizontal: BORD },
    dessin: { flexDirection: 'row' },
    pastille: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, justifyContent: 'center', backgroundColor: c.surfaceSunken },
    pastillePrise: { backgroundColor: c.ink },
    pastilleMot: { color: c.ink, fontSize: 14, fontWeight: '700' },
    pastilleMotPris: { color: c.surface },
    liste: { flexShrink: 1, marginTop: 12, marginHorizontal: -BORD },
    grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART, paddingHorizontal: BORD, paddingBottom: 14 },
    titre: { width: '100%', color: c.ink, fontSize: 16, lineHeight: 21, fontWeight: '800', marginTop: 4 },
    partout: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: fondDeCarte(c) },
    partoutMots: { flex: 1 },
    partoutNom: { color: c.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' },
    partoutAide: { color: c.inkSoft, fontSize: 14, lineHeight: 19 },
    coche: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
    cochePrise: { backgroundColor: c.blue, borderColor: c.blue },
    cocheSigne: { color: '#FFFFFF', fontSize: 15, lineHeight: 18, fontWeight: '800' },
    carte: { borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: fondDeCarte(c), paddingBottom: 10, overflow: 'hidden' },
    cartePrise: { borderColor: c.blue },
    conseil: { color: c.bleuTexte, fontSize: 13, lineHeight: 17, fontWeight: '800', paddingHorizontal: 10 },
    nom: { color: c.ink, fontSize: 14, lineHeight: 18, fontWeight: '600', paddingHorizontal: 10, marginTop: 2 },
    nomPris: { fontWeight: '800' },
    nomCompte: { minHeight: 18 },
    compteur: { flexDirection: 'row', gap: 12, paddingHorizontal: 10, marginTop: 8 },
    signe: { color: c.ink, fontSize: 20, lineHeight: 22, fontWeight: '600' },
    filet: { height: StyleSheet.hairlineWidth, marginHorizontal: -BORD, backgroundColor: c.lineStrong, flexShrink: 0 },
    pied: { flexShrink: 0, paddingTop: 10, paddingBottom: 30, gap: 10 },
    raisonDeCarte: { paddingHorizontal: 10, marginTop: 4 },
    raison: { color: c.inkSoft, fontSize: 14, lineHeight: 19 },
  }),
);
