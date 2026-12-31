/**
 * LES IDÉES D'ÉCLAIRAGE D'UNE PIÈCE — demande du patron (31/12/2026) : « l'app
 * doit réfléchir et proposer un large choix intelligent ».
 *
 * La pièce en haut, le soir, lampes allumées ; dessous, les idées dessinées sur
 * SON plan. On touche une carte, la pièce change aussitôt ; « Poser » pose
 * tout, et un seul « Annuler » enlève tout. Rien n'est écrit au plan avant.
 * La dernière carte est la ligne de spots au nombre voulu.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ligneDeSpots, SPOTS_MAXI, SPOTS_MINI } from '../geometry/ligneDeSpots';
import type { StyleDeLuminaire } from '../geometry/luminaires';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition, type PlanAEclairer, type PoseDEclairage } from '../geometry/pieceAEclairer';
import { proposerEclairage, type FamilleDEclairage, type PropositionDEclairage } from '../geometry/propositionsLumiere';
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
  const { width, height } = useWindowDimensions();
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
  const repos = useRef(0);
  useEffect(() => {
    if (!roomId) return;
    setStyle(undefined);
    setChoisie(null);
    setIdee(null);
    setEnPlan(false);
  }, [roomId]);

  const piece = useMemo(() => (id ? lirePieceAEclairer(plan, id) : null), [plan, id]);
  const idees = useMemo(() => (piece ? proposerEclairage(piece, { style }) : []), [piece, style]);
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

  const room = plan.rooms.find((r) => r.id === id);
  const large = Math.min(width, 620) - 2 * BORD;
  const carte = (large - ECART) / 2;
  const hautDeLaVue = Math.round(Math.min(290, height * 0.31));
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
          <PlanEclaire piece={piece!} points={p.points} largeur={carte - 4} hauteur={DESSIN} />
          {i === 0 && !compte ? (
            <View style={s.conseil} pointerEvents="none">
              <Text style={s.conseilMot} maxFontSizeMultiplier={PLAFOND_BARRE}>
                Conseillé
              </Text>
            </View>
          ) : null}
          <Text style={[s.nom, cette && s.nomPris, compte && s.nomCompte]}>{nom}</Text>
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
              <PlanEclaire piece={piece} points={prise.points} largeur={large} hauteur={hautDeLaVue} marge={16} />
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
            {toutes.map(laCarte)}
          </ScrollView>

          <View style={s.filet} />
          <View style={s.pied}>
            <Text style={s.raison}>{prise.raison}</Text>
            <Bouton
              label={pose && pose.retirer.length > 0 ? 'Remplacer l’éclairage' : 'Poser cet éclairage'}
              onPress={() => pose && id && onPoser(pose, id)}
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
      backgroundColor: c.surfaceVoile,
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
    carte: { borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: fondDeCarte(c), paddingBottom: 10, overflow: 'hidden' },
    cartePrise: { borderColor: c.blue },
    conseil: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: c.blue },
    conseilMot: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
    nom: { color: c.ink, fontSize: 14, lineHeight: 18, fontWeight: '600', paddingHorizontal: 10, marginTop: 2 },
    nomPris: { fontWeight: '800' },
    nomCompte: { minHeight: 18 },
    compteur: { flexDirection: 'row', gap: 12, paddingHorizontal: 10, marginTop: 8 },
    signe: { color: c.ink, fontSize: 20, lineHeight: 22, fontWeight: '600' },
    filet: { height: StyleSheet.hairlineWidth, marginHorizontal: -BORD, backgroundColor: c.lineStrong, flexShrink: 0 },
    pied: { flexShrink: 0, paddingTop: 10, paddingBottom: 30, gap: 10 },
    raison: { color: c.inkSoft, fontSize: 14, lineHeight: 19 },
  }),
);
