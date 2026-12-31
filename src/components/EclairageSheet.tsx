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
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ligneDeSpots, SPOTS_MAXI, SPOTS_MINI } from '../geometry/ligneDeSpots';
import type { StyleDeLuminaire } from '../geometry/luminaires';
import { autresPieces, avecLaPose, lirePieceAEclairer, poseDeLaProposition, poseDuLogement, type PlanAEclairer, type PoseDEclairage } from '../geometry/pieceAEclairer';
import { proposerEclairage, remettreDAplomb, type FamilleDEclairage, type PropositionDEclairage } from '../geometry/propositionsLumiere';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { haptic } from '../ui/haptic';
import { Bouton } from './Bouton';
import { BoutonRond } from './BoutonRond';
import { PieceTournante } from './DecorSheet';
import { EnTeteFenetre } from './EnTeteFenetre';
import { fondDeCarte } from './PetiteFeuille';
import { PlanEclaire } from './PlanEclaire';
import { Presse } from './Presse';
import { SheetShell } from './Sheet';

export const STYLES_DE_LUMIERE: { cle: StyleDeLuminaire; nom: string }[] = [
  { cle: 'epure', nom: 'Épuré' },
  { cle: 'chaleureux', nom: 'Chaleureux' },
  { cle: 'industriel', nom: 'Industriel' },
  { cle: 'naturel', nom: 'Naturel' },
  { cle: 'chic', nom: 'Chic' },
];

const BORD = 18;
const ECART = 10;
const DESSIN = 118;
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
  const [enPlan, setEnPlan] = useState(false);
  /** Les autres pièces aussi. */
  const [partout, setPartout] = useState(false);
  const repos = useRef(0);
  useEffect(() => {
    if (!roomId) return;
    // Le logement a déjà un style : les idées s'y accordent. « Tous les styles » reste à un appui.
    setStyle(lirePieceAEclairer(plan, roomId)?.styleDuLogement);
    setChoisie(null);
    setIdee(null);
    setEnPlan(false);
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
  const poser = () => {
    if (!pose || !id || !prise) return;
    onPoser(partout && autres ? poseDuLogement(plan, id, prise, style) : pose, id);
  };
  const motDuBouton = partout && autres ? 'Éclairer toutes les pièces' : prise?.deplace ? 'Recentrer' : prise?.complete ? 'Ajouter ces lampes' : piece?.deja?.length ? 'Remplacer les lampes' : 'Poser ces lampes';

  const room = plan.rooms.find((r) => r.id === id);
  const large = Math.min(width, 620) - 2 * BORD;
  /** Grand texte : une carte par rang, et sa raison dedans ; le pied laisse sa place au choix. */
  const gros = fontScale > 1.3;
  const carte = gros ? large : (large - ECART) / 2;
  const hautDeLaVue = Math.round(Math.min(290, height * (gros ? 0.24 : 0.31)));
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

  const laCarte = (p: PropositionDEclairage, i: number) => {
    const cette = p.id === prise?.id;
    const compte = p.id === AU_NOMBRE;
    const nom = compte ? `${nombre} spots en ligne` : p.nom;
    return (
      <View key={p.id} style={[s.carte, { width: carte }, cette && s.cartePrise]}>
        <Presse
          accessibilityRole="button"
          accessibilityLabel={i === 0 && !compte ? `${nom}, conseillé` : nom}
          accessibilityHint={p.raison}
          accessibilityState={{ selected: cette }}
          onPress={() => choisir(p.id)}>
          <PlanEclaire piece={piece!} points={surLaCarte(p)} largeur={carte - 4} hauteur={DESSIN} />
          {i === 0 && !compte ? <Text style={s.conseil}>Conseillé</Text> : null}
          <Text style={[s.nom, cette && s.nomPris, compte && s.nomCompte]}>{nom}</Text>
          {gros && cette ? <Text style={[s.raison, s.raisonDeCarte]}>{p.raison}</Text> : null}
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
          Le plafond de cette pièce n’est pas assez connu pour proposer une idée sûre. Posez ses lampes une par une, depuis « Plafond ».
        </Text>
      ) : (
        <>
          <View style={[s.vue, { height: hautDeLaVue }]} onTouchStart={() => (repos.current = Date.now())}>
            {enPlan ? (
              <PlanEclaire piece={piece} points={surLaCarte(prise)} largeur={large} hauteur={hautDeLaVue} marge={16} />
            ) : roomId ? (
              <PieceTournante pieceId={id} repos={repos} essai={essai} />
            ) : null}
            <Presse
              accessibilityRole="button"
              accessibilityLabel={enPlan ? 'Voir en 3D' : 'Voir le plan'}
              hitSlop={8}
              style={s.bascule}
              onPress={() => {
                haptic('leger');
                setEnPlan((v) => !v);
              }}>
              <Text style={s.basculeMot} maxFontSizeMultiplier={PLAFOND_BARRE}>{enPlan ? '3D' : 'Plan'}</Text>
            </Presse>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bande} contentContainerStyle={s.pastilles}>
            {[{ cle: undefined, nom: 'Tous les styles' }, ...STYLES_DE_LUMIERE].map((x) => (
              <Presse
                key={x.nom}
                accessibilityRole="button"
                accessibilityLabel={x.cle ? `Style ${x.nom.toLowerCase()}` : x.nom}
                accessibilityState={{ selected: style === x.cle }}
                style={[s.pastille, style === x.cle && s.pastillePrise]}
                onPress={() => {
                  haptic('leger');
                  setStyle(x.cle);
                  if (choisie === AU_NOMBRE) return;
                  setIdee(choisie ? prise.famille : idee);
                  setChoisie(null);
                }}>
                <Text style={[s.pastilleMot, style === x.cle && s.pastilleMotPris]} maxFontSizeMultiplier={PLAFOND_BARRE}>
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
            {gros ? null : <Text style={s.raison}>{prise.raison}</Text>}
            <Bouton
              label={motDuBouton}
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
    vue: { flexShrink: 0, marginTop: 12, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surfaceSunken },
    bascule: {
      position: 'absolute',
      top: 10,
      right: 10,
      height: 36,
      minWidth: 52,
      paddingHorizontal: 14,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.lineStrong,
    },
    basculeMot: { color: c.ink, fontSize: 14, fontWeight: '700' },
    bande: { flexGrow: 0, flexShrink: 0, marginTop: 12, marginHorizontal: -BORD },
    pastilles: { flexDirection: 'row', gap: 8, paddingHorizontal: BORD },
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
    conseil: { color: c.blue, fontSize: 13, lineHeight: 17, fontWeight: '800', paddingHorizontal: 10 },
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
