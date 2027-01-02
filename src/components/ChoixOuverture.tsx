/**
 * LE CATALOGUE DES PORTES ET DES FENÊTRES — on voit, on choisit, on valide.
 *
 * Relevés du patron : « ça devrait proposer directement si on veut une porte,
 * une fenêtre, etc. avec un beau pop-up imagé », puis « il manque des choix
 * […] comme une baie vitrée double, hublot, etc. » (30/12/2026).
 *
 * TOUCHER N'AJOUTE PAS. La case touchée passe en bleu, sa menuiserie s'ouvre
 * et se referme une fois : on a vu ce qu'on prend. C'est le bouton du bas qui
 * la pose — on peut donc en essayer trois sans percer trois fois le mur.
 *
 * CHANGER, LUI, SE FAIT AU TOUCHER (02/01/2027) : la porte est déjà là, le
 * modèle touché prend sa place et la feuille s'en va ; « Changer pour : … »
 * redemandait ce qu'on venait de dire. « Annuler » rend l'ancienne.
 *
 * La liste, les noms et les cotes viennent de `modelesOuvertures` : ce qu'on
 * lit ici est ce qui sera posé.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Text } from './Texte';
import { SheetShell } from './Sheet';
import { EnTeteFenetre } from './EnTeteFenetre';
import { Bouton } from './Bouton';
import { PLAFOND_TITRE } from './EnTetePage';
import { DELAI_EN_LISTE, Presse } from './Presse';
import { CASE, VignetteOuverture } from './VignetteOuverture';
import {
  CATALOGUE,
  cotesDeLaFiche,
  ficheDe,
  type CleModele,
  type FamilleOuverture,
  type FicheOuverture,
} from '../geometry/modelesOuvertures';
import { haptic } from '../ui/haptic';
import { reduireLesAnimations } from '../ui/useReduceMotion';
import { radius, themedStyles, useTheme, type Palette } from '../theme';

const SECTIONS: { famille: FamilleOuverture; titre: string; puce?: string }[] = [
  { famille: 'portes', titre: 'Portes', puce: 'Portes' },
  { famille: 'fenetres', titre: 'Fenêtres', puce: 'Fenêtres' },
  { famille: 'baies', titre: 'Baies vitrées', puce: 'Baies vitrées' },
  { famille: 'autres', titre: 'Autres' },
];

/** Trois par ligne ; deux dès que le texte est grossi : « Porte double » ne tenait plus (30/12). */
const colonnesPour = (fontScale: number) => (fontScale > 1.1 ? 2 : 3);
const ECART = 10;
/** Les marges de la feuille, de part et d'autre (voir `Sheet`). */
const MARGES = 36;

/** Le mouvement d'une menuiserie : elle s'ouvre, marque un temps, se referme. */
export const DUREE_OUVERTURE = 380;
export const DUREE_FERMETURE = 420;
const PAUSE = 160;

const CaseDuCatalogue = React.memo(function CaseDuCatalogue({
  fiche,
  largeur,
  jeu,
  choisie,
  sansCotes,
  onToucher,
}: {
  fiche: FicheOuverture;
  largeur: number;
  jeu?: Animated.Value;
  choisie: boolean;
  /** On change de modèle : l'ouverture garde ses cotes, celles du catalogue mentiraient. */
  sansCotes: boolean;
  onToucher: (cle: CleModele) => void;
}) {
  const s = getStyles(useTheme());
  const cotes = cotesDeLaFiche(fiche);
  const parle = [fiche.nomLong, fiche.enClair?.toLowerCase(), sansCotes ? null : cotes].filter(Boolean).join(', ');
  return (
    <Presse
      unstable_pressDelay={DELAI_EN_LISTE}
      accessibilityRole="button"
      accessibilityLabel={parle}
      accessibilityState={{ selected: choisie }}
      style={[s.case, { width: largeur }, choisie && s.caseChoisie]}
      onPress={() => onToucher(fiche.cle)}>
      <View style={s.image}>
        <VignetteOuverture modele={fiche.cle} largeur={largeur - 2 * BORD} jeu={jeu} />
      </View>
      <Text style={[s.nom, choisie && s.nomChoisi]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={PLAFOND_TITRE}>
        {fiche.nom}
      </Text>
      {!!fiche.enClair && (
        <Text style={[s.cotes, s.enClair]} maxFontSizeMultiplier={PLAFOND_TITRE}>
          {fiche.enClair}
        </Text>
      )}
      {!sansCotes && (
        <Text style={s.cotes} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_TITRE}>
          {cotes}
        </Text>
      )}
    </Presse>
  );
});

export function ChoixOuverture({
  visible,
  surUnBout = false,
  onClose,
  onChoisir,
  actuel = null,
  porteNeuve = false,
}: {
  visible: boolean;
  /** Un bout de mur est choisi : elle s'y pose, et non au milieu. */
  surUnBout?: boolean;
  onClose: () => void;
  onChoisir: (modele: CleModele) => void;
  /** Le modèle de l'ouverture qu'on change ; absent quand on en pose une neuve. */
  actuel?: CleModele | null;
  /** La porte qu'une pièce vient de recevoir : rien que des portes, aux mesures du catalogue. */
  porteNeuve?: boolean;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const { width, height, fontScale } = useWindowDimensions();
  const colonnes = colonnesPour(fontScale);
  const [famille, setFamille] = useState<FamilleOuverture | null>(null);
  const [choisi, setChoisi] = useState<CleModele | null>(null);
  const jeu = useRef(new Animated.Value(0)).current;
  /*
    Le choix attend que la feuille soit PARTIE — iOS ne présente qu'une
    fenêtre modale à la fois, et poser l'ouverture ouvre celle de ses cotes.
  */
  const attente = useRef<null | (() => void)>(null);

  // Rouverte, elle repart de zéro — ou du modèle en place.
  useEffect(() => {
    if (!visible) return;
    setChoisi(actuel);
    setFamille(null);
    jeu.setValue(0);
  }, [visible, actuel, jeu]);

  const rappels = useRef({ onClose, onChoisir, actuel });
  rappels.current = { onClose, onChoisir, actuel };
  const toucher = useCallback(
    (cle: CleModele) => {
      haptic('leger');
      setChoisi(cle);
      const { actuel: enPlace, onClose: fermer } = rappels.current;
      if (enPlace !== null) {
        // Un second appui pendant que la feuille descend ne change pas deux fois.
        attente.current = cle === enPlace ? null : () => rappels.current.onChoisir(cle);
        return fermer();
      }
      jeu.stopAnimation();
      jeu.setValue(0);
      if (reduireLesAnimations()) return;
      const vers = (toValue: number, duration: number) =>
        Animated.timing(jeu, { toValue, duration, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
      Animated.sequence([vers(1, DUREE_OUVERTURE), Animated.delay(PAUSE), vers(0, DUREE_FERMETURE)]).start();
    },
    [jeu],
  );

  // Sur tablette, la feuille est une carte de 560 points (voir `SheetShell`).
  const dispo = (width > 620 ? 560 : width) - MARGES;
  const largeur = Math.floor((dispo - ECART * (colonnes - 1)) / colonnes);
  const changer = actuel !== null;
  const fiche = choisi ? ficheDe(choisi) : null;
  const montrees = SECTIONS.filter((x) => (porteNeuve ? x.famille === 'portes' : famille === null || x.famille === famille));

  return (
    <SheetShell
      visible={visible}
      onClose={onClose}
      defile={false}
      entete={
        <EnTeteFenetre
          titre={porteNeuve ? 'Changer la porte' : changer ? 'Changer de modèle' : 'Ajouter sur ce mur'}
          sousTitre={porteNeuve ? 'Elle reste à sa place.' : changer ? 'Largeur gardée.' : surUnBout ? 'Posé sur le bout de mur choisi, puis réglé.' : 'Posé au milieu, puis réglé à vos mesures.'}
          style={s.entete}
        />
      }
      onClosed={() => {
        const suite = attente.current;
        attente.current = null;
        suite?.();
      }}>
      {!porteNeuve && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.puces} contentContainerStyle={s.pucesContenu}>
        {[{ famille: null, puce: 'Tout' }, ...SECTIONS.filter((x) => x.puce)].map((x) => {
          const on = famille === x.famille;
          return (
            <Presse
              unstable_pressDelay={DELAI_EN_LISTE}
              key={x.puce}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              hitSlop={6}
              style={[s.puce, on && s.puceOn]}
              onPress={() => {
                haptic('leger');
                setFamille(x.famille);
              }}>
              <Text style={[s.puceMot, on && s.puceMotOn]}>{x.puce}</Text>
            </Presse>
          );
        })}
      </ScrollView>}
      <ScrollView style={{ maxHeight: height * 0.56 }} contentContainerStyle={s.liste}>
        {montrees.map((x) => (
          <View key={x.famille}>
            {famille === null && !porteNeuve && <Text style={s.section}>{x.titre}</Text>}
            <View style={s.grille}>
              {CATALOGUE.filter((f) => f.famille === x.famille).map((f) => (
                <CaseDuCatalogue
                  key={f.cle}
                  fiche={f}
                  largeur={largeur}
                  choisie={choisi === f.cle}
                  sansCotes={changer && !porteNeuve}
                  jeu={choisi === f.cle ? jeu : undefined}
                  onToucher={toucher}
                />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      {!changer && (
        <View style={s.pied}>
          <Bouton
            label={fiche ? 'Ajouter' : 'Choisissez un modèle'}
            accessibilityLabel={fiche ? `Ajouter : ${fiche.nomLong}` : 'Choisissez un modèle'}
            disabled={!fiche}
            onPress={() => {
              if (!fiche) return;
              attente.current = () => onChoisir(fiche.cle);
              onClose();
            }}
          />
        </View>
      )}
    </SheetShell>
  );
}

/** L'épaisseur du cadre : la même au repos et choisie, rien ne saute. */
const BORD = 2;

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    entete: { marginBottom: 14 },
    puces: { flexGrow: 0, flexShrink: 0, marginHorizontal: -18 },
    pucesContenu: { gap: 8, paddingHorizontal: 18, paddingBottom: 4 },
    puce: { paddingHorizontal: 13, height: 32, borderRadius: 16, justifyContent: 'center', backgroundColor: c.surfaceSunken },
    puceOn: { backgroundColor: c.blue },
    puceMot: { fontSize: 13.5, fontWeight: '600', color: c.ink },
    puceMotOn: { color: '#FFFFFF' },
    liste: { paddingBottom: 14 },
    section: { color: c.inkSoft, fontSize: 13, fontWeight: '700', marginTop: 16, marginBottom: 9 },
    grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ECART, marginTop: 2 },
    case: {
      borderWidth: BORD,
      borderColor: c.surfaceSunken,
      borderRadius: radius.md,
      backgroundColor: c.surfaceSunken,
      overflow: 'hidden',
      paddingBottom: 9,
      alignItems: 'center',
    },
    caseChoisie: { borderColor: c.blue, backgroundColor: c.blueSoft },
    image: { height: undefined, aspectRatio: CASE.l / CASE.h, alignSelf: 'stretch' },
    nom: { color: c.ink, textAlign: 'center', fontSize: 13, fontWeight: '700', marginTop: 8, paddingHorizontal: 4 },
    nomChoisi: { color: c.bleuTexte },
    cotes: { color: c.inkSoft, fontSize: 11.5, fontWeight: '500', marginTop: 1 },
    enClair: { textAlign: 'center', paddingHorizontal: 2 },
    pied: { paddingTop: 12 },
  }),
);
