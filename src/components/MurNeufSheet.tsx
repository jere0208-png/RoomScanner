/**
 * LE MUR NEUF, AUX COTES QU'ON A PRISES.
 *
 * Relevé du patron : « l'ajout d'un mur n'est pas opérationnel, on doit le
 * placer au millimètre près nous-même, alors que les épaisseurs des murs
 * comptent ».
 *
 * Le mur neuf naissait à un mètre, et il fallait le tirer au doigt jusqu'à
 * sa cote. On touche maintenant une pose — au bout d'un mur, ou en T sur
 * son flanc — et cette feuille demande ce qu'on a mesuré au mètre ruban :
 * la longueur, la position pour une cloison en T, et l'épaisseur. Tout se
 * mesure d'une face à l'autre, comme sur le chantier ; la conversion vers
 * l'axe du plan est l'affaire de `murNeufCote`.
 *
 * Le petit schéma du haut dit, avant de valider, de quoi chaque nombre est
 * la cote : une valeur juste mesurée du mauvais côté est une valeur fausse.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { SheetShell, useKeyboardInset } from './Sheet';
import { EnTeteFenetre } from './EnTeteFenetre';
import { PLAFOND_TITRE } from './EnTetePage';
import {
  EPAISSEURS,
  coupeParDefaut,
  dimensionsDeCoupe,
  depuisParDefaut,
  type RoomPart,
  type SaisieCoupe,
  positionOuverture,
  segLength,
  type SaisieOuverture,
  epaisseurDe,
  type PoseDeMur,
  type SaisieMurNeuf,
  type WallSeg,
} from '../geometry/floorplan';
import { estRond, modeleDe } from '../geometry/modelesOuvertures';
import { typeDeMenuiserie } from '../geometry/menuiseries';
import { hauteurMaxDe, largeurMaxDe, largeursProposees, motDuMaximum, type LargeurProposee } from '../geometry/placeDesOuvertures';
import { radius, themedStyles, useTheme, type Palette } from '../theme';
import {
  ALLEGES_COURANTES,
  hauteursCourantes,
  largeursCourantes,
  largeursDuModele,
  type Nature,
} from '../ui/cotesCourantes';
import { lireCentimetres } from '../ui/saisieCote';
import { Presse } from './Presse';

/** « 83,5 » → 0.835 m ; rien de lisible → null. */
/*
  DES MÈTRES TAPÉS DANS UN CHAMP EN CENTIMÈTRES — revues « Sophie » et
  « Hugo » : « 0,90 » donnait une porte de 0,9 cm, « 2,00 » une cote de
  2 cm, sans un mot. Un nombre à virgule sous 5 n'est pas une cote en
  centimètres dans un logement : c'est une cote en mètres.
*/
/*
  « 2m15 », « 1m20 » — revue « Bernard » : la lecture s'arrêtait au « m »,
  une porte de 2m15 montait à 20 cm. Une seule lecture, celle du chantier :
  voir `src/ui/saisieCote`.
*/
export const lireCm = (t: string): number | null => lireCentimetres(t);

/** Comme `lireCm`, mais zéro est une cote : « collé au mur ». */
export const lireCote = (t: string): number | null => lireCentimetres(t, { zero: true });

/**
 * 0.835 m → « 83,5 ». Sous 5 cm, au centimètre rond : « 0,1 » se relirait
 * 10 cm (voir au-dessus), et « Appliquer » sans rien changer déplaçait la porte.
 */
export const ecrireCm = (m: number): string =>
  String(m < 0.05 ? Math.round(m * 100) : Math.round(m * 1000) / 10).replace('.', ',');

export function MurNeufSheet({
  pose,
  walls,
  onClose,
  onPoser,
  onApercu,
}: {
  pose: PoseDeMur | null;
  walls: WallSeg[];
  onClose: () => void;
  onPoser: (saisie: SaisieMurNeuf) => void;
  /** Ce que donneraient les cotes tapées, à dessiner sur le plan derrière. */
  onApercu?: (saisie: SaisieMurNeuf | null) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const enT = pose?.genre === 't';
  const agrandi = useWindowDimensions().fontScale > 1.3;
  const hote = pose ? walls.find((w) => w.id === pose.wallId) : undefined;
  const [longueur, setLongueur] = useState('100');
  const [depuis, setDepuis] = useState('');
  const [depuisB, setDepuisB] = useState(false);
  const [epaisseur, setEpaisseur] = useState(0.07);
  const attente = useRef<null | (() => void)>(null);
  /*
    CLAVIER OUVERT, LE FORMULAIRE TIENT AU-DESSUS DE LUI — relevé du patron :
    « le clavier remonte tout le bloc ». Le schéma se resserre et la phrase
    d'aide s'efface le temps de la saisie : les deux champs, l'épaisseur et
    « Poser le mur » restent sous le pouce, sans rien faire défiler.
  */
  const serre = useKeyboardInset() > 0;

  /*
    LES VALEURS DE DÉPART, à chaque pose touchée. Un mur qui prolonge un
    autre en prend l'épaisseur ; une cloison en T part en cloison, sept
    centimètres — c'est presque toujours ce qu'on recoupe dans une pièce.
  */
  useEffect(() => {
    if (!pose) return;
    const e = pose.genre === 't' ? 0.07 : hote ? epaisseurDe(hote) : 0.14;
    setEpaisseur(e);
    setLongueur('100');
    setDepuisB(false);
    setDepuis(pose.genre === 't' ? ecrireCm(depuisParDefaut(walls, pose, e)) : '');
    // Une pose touchée = une saisie neuve ; les murs bougent pendant, pas elle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pose]);

  const L = lireCm(longueur);
  const D = enT ? lireCm(depuis) ?? (depuis.trim() === '0' ? 0 : null) : 0;
  const pret = L !== null && L >= 0.2 && D !== null;

  /*
    L'APERÇU SUR LE PLAN — le mur se dessine derrière la feuille à chaque
    chiffre tapé : on voit tout de suite s'il tombe du bon côté, et depuis
    quel coin se compte la cote.
  */
  useEffect(() => {
    if (!onApercu) return;
    onApercu(
      pose && pret
        ? { longueur: L!, epaisseur, ...(enT ? { depuis: D!, depuisB } : {}) }
        : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pose, L, D, depuisB, epaisseur, pret]);

  const valider = () => {
    if (!pret) return;
    const saisie: SaisieMurNeuf = {
      longueur: L!,
      epaisseur,
      ...(enT ? { depuis: D!, depuisB } : {}),
    };
    attente.current = () => onPoser(saisie);
    onClose();
  };

  const sousTitre = enT
    ? 'Une cloison en T, sur le flanc du mur.'
    : pose?.angle === 0
      ? 'Dans le prolongement du mur.'
      : 'À l’équerre, au bout du mur.';

  return (
    <SheetShell
      visible={!!pose}
      onClose={onClose}
      entete={<EnTeteFenetre titre="Nouveau mur" sousTitre={sousTitre} />}
      onClosed={() => {
        const suite = attente.current;
        attente.current = null;
        suite?.();
      }}>
      <Schema
        c={c}
        enT={enT}
        droit={pose?.angle === 0}
        longueur={longueur}
        depuis={depuis}
        epaisseur={epaisseur}
        echelle={serre ? 0.6 : 1}
      />

      <View style={s.ligne}>
        <Text style={s.etiquette} maxFontSizeMultiplier={PLAFOND_ETIQUETTE}>Longueur</Text>
        <View style={s.champ}>
          <TextInput
            testID="champ-longueur"
            accessibilityLabel="Longueur du mur, en centimètres"
            style={s.saisie}
            value={longueur}
            onChangeText={setLongueur}
            keyboardType="decimal-pad"
            selectTextOnFocus
            autoFocus
            returnKeyType="done"
            onSubmitEditing={valider}
          />
          <Text style={s.unite}>cm</Text>
        </View>
      </View>

      {enT && (
        <View style={[s.ligne, agrandi && s.ligneQuiPasse]}>
          <Text style={s.etiquette} maxFontSizeMultiplier={PLAFOND_ETIQUETTE}>Depuis le coin</Text>
          <View style={[s.champ, agrandi && s.champEntier]}>
            <TextInput
              testID="champ-depuis"
              accessibilityLabel="Distance depuis le coin, en centimètres"
              style={s.saisie}
              value={depuis}
              onChangeText={setDepuis}
              keyboardType="decimal-pad"
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={valider}
            />
            <Text style={s.unite}>cm</Text>
          </View>
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Mesurer depuis l’autre coin"
            hitSlop={6}
            style={s.autreCoin}
            onPress={() => {
              const b = !depuisB;
              setDepuisB(b);
              // La même cloison, vue de l'autre coin : la cote se recalcule
              // au milieu, on ne garde pas un nombre qui parlait de l'autre.
              if (pose) setDepuis(ecrireCm(depuisParDefaut(walls, pose, epaisseur, b)));
            }}>
            <Text style={s.autreCoinTexte}>Autre coin</Text>
          </Presse>
        </View>
      )}

      <Text style={[s.etiquette, s.etiquetteSeule]}>Épaisseur</Text>
      <View style={[s.pastilles, s.epaisseurs]}>
        {EPAISSEURS.map((ep) => {
          const choisie = Math.abs(ep.m - epaisseur) < 1e-6;
          return (
            <Presse
              key={ep.mot}
              accessibilityRole="button"
              accessibilityLabel={`Épaisseur ${ep.mot}`}
              accessibilityState={{ selected: choisie }}
              style={[s.pastille, s.epaisseurCase, choisie && s.pastilleChoisie]}
              onPress={() => setEpaisseur(ep.m)}>
              <Text style={[s.pastilleMot, s.epaisseurMot, choisie && s.pastilleMotChoisi]} maxFontSizeMultiplier={PLAFOND_TITRE}>{ep.mot}</Text>
              <Text style={[s.pastilleCote, choisie && s.pastilleMotChoisi]} maxFontSizeMultiplier={PLAFOND_TITRE}>
                {`${Math.round(ep.m * 100)} cm`}
              </Text>
            </Presse>
          );
        })}
      </View>

      {!serre && (
        <Text style={s.note}>
          Mesurez au mètre, d’une face à l’autre : l’épaisseur des murs est comptée.
        </Text>
      )}

      <View style={s.actions}>
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Poser le mur"
          accessibilityState={{ disabled: !pret }}
          style={[s.principal, s.partFaire, !pret && s.inactif]}
          onPress={valider}>
          <Text style={[s.principalTexte, !pret && s.inactifTexte]}>Poser le mur</Text>
        </Presse>
      </View>
    </SheetShell>
  );
}

const CADRE_SCHEMA = { alignItems: 'center', marginTop: 10 } as const;

/**
 * LE SCHÉMA DES COTES — le mur de départ en gris, le neuf en bleu, et
 * chaque nombre tapé écrit à l'endroit qu'il mesure.
 */
function Schema({
  c,
  enT,
  droit,
  longueur,
  depuis,
  epaisseur,
  echelle = 1,
}: {
  c: Palette;
  enT: boolean;
  droit: boolean;
  longueur: string;
  depuis: string;
  epaisseur: number;
  /** Clavier ouvert, le schéma se resserre : voir `serre`. */
  echelle?: number;
}) {
  const W = 280;
  const H = 118;
  const ep = Math.max(6, Math.min(16, epaisseur * 70));
  const gris = c.inkFaint;
  const bleu = c.blue;
  const cote = (x1: number, y1: number, x2: number, y2: number, mot: string, dx = 0, dy = 0) => (
    <>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.inkSoft} strokeWidth={1} />
      <Line x1={x1 - (y2 - y1 ? 4 : 0)} y1={y1 - (x2 - x1 ? 4 : 0)} x2={x1 + (y2 - y1 ? 4 : 0)} y2={y1 + (x2 - x1 ? 4 : 0)} stroke={c.inkSoft} strokeWidth={1} />
      <Line x1={x2 - (y2 - y1 ? 4 : 0)} y1={y2 - (x2 - x1 ? 4 : 0)} x2={x2 + (y2 - y1 ? 4 : 0)} y2={y2 + (x2 - x1 ? 4 : 0)} stroke={c.inkSoft} strokeWidth={1} />
      <SvgText
        x={(x1 + x2) / 2 + dx}
        y={(y1 + y2) / 2 + dy}
        fill={c.ink}
        fontSize={12}
        fontWeight="700"
        textAnchor="middle">
        {`${mot || '—'} cm`}
      </SvgText>
    </>
  );
  if (droit) {
    // Le mur de départ, puis le neuf dans son prolongement.
    const y = 52;
    return (
      <View style={CADRE_SCHEMA}>
        <Svg width={W * echelle} height={H * echelle} viewBox={`0 0 ${W} ${H}`} testID="schema-mur-neuf">
          <Rect x={10} y={y - 7} width={100} height={14} fill={gris} rx={1} />
          <Rect x={110} y={y - ep / 2} width={150} height={ep} fill={bleu} rx={1} />
          {cote(110, y + 26, 260, y + 26, longueur, 0, 16)}
        </Svg>
      </View>
    );
  }
  // Le mur de départ en haut ; le neuf descend de sa face.
  const yFace = 26;
  const x = enT ? 168 : 40;
  return (
    <View style={CADRE_SCHEMA}>
      <Svg width={W * echelle} height={H * echelle} viewBox={`0 0 ${W} ${H}`} testID="schema-mur-neuf">
        <Rect x={enT ? 10 : 40 - ep / 2} y={yFace - 14} width={enT ? 260 : 230} height={14} fill={gris} rx={1} />
        {enT && <Rect x={10} y={yFace - 14} width={10} height={H - 12} fill={gris} rx={1} />}
        <Rect x={x - ep / 2} y={yFace} width={ep} height={H - yFace - 8} fill={bleu} rx={1} />
        {cote(x + ep / 2 + 16, yFace, x + ep / 2 + 16, H - 8, longueur, 30, 4)}
        {enT && cote(20, yFace + 22, x - ep / 2, yFace + 22, depuis, 0, -6)}
      </Svg>
    </View>
  );
}

/** L'étiquette vit dans 112 points, à gauche du champ : au double, « Largeur » devenait « Largeu / r ». */
const PLAFOND_ETIQUETTE = 1.6;

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    enTete: { marginBottom: 4 },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
    /* Texte grossi : « Mur d’en face » passe sous le champ, qu'il écrasait à
       sept points de large sur un petit iPhone. */
    ligneQuiPasse: { flexWrap: 'wrap' },
    champEntier: { minWidth: 140 },
    etiquette: { color: c.ink, fontSize: 15, fontWeight: '600', width: 112 },
    etiquetteSeule: { width: 'auto', marginTop: 16 },
    champ: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.bg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.lineStrong,
      paddingHorizontal: 14,
    },
    saisie: { flex: 1, color: c.ink, fontSize: 19, fontWeight: '700', paddingVertical: 11 },
    unite: { color: c.inkFaint, fontSize: 14, fontWeight: '600' },
    autreCoin: {
      paddingHorizontal: 12,
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: radius.pill,
      backgroundColor: c.blueSoft,
    },
    autreCoinTexte: { color: c.bleuTexte, fontSize: 13.5, fontWeight: '600' },
    pastilles: { flexDirection: 'row', gap: 8, marginTop: 8 },
    pastille: {
      flex: 1,
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.lineStrong,
    },
    pastilleChoisie: { borderColor: c.blue, backgroundColor: c.blueSoft },
    pastilleMot: { color: c.ink, fontSize: 13.5, fontWeight: '600' },
    /* Trois par rangée : à six de front, « Doublage » touchait le bord de sa
       case et « Mur ancien » passait sur deux lignes, à 10,5 points.
       En gros texte, le plafond : « Doublage » passait sur ses voisines. */
    epaisseurs: { flexWrap: 'wrap' },
    epaisseurCase: { flexGrow: 1, flexShrink: 1, flexBasis: '30%' },
    epaisseurMot: { fontSize: 13, textAlign: 'center' },
    pastilleCote: { color: c.inkFaint, fontSize: 12, marginTop: 1 },
    pastilleMotChoisi: { color: c.bleuTexte },
    dit: { color: c.inkSoft, fontSize: 13, lineHeight: 18, marginTop: 6, marginLeft: 122 },
    note: { color: c.inkFaint, fontSize: 12.5, lineHeight: 17, marginTop: 12 },
    actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
    // Texte grossi : un bouton par ligne, sinon « Garder ainsi » se casse en deux.
    actionsEmpilees: { flexDirection: 'column' },
    // Côte à côte : à part, car un `flex` dans une colonne écrase la hauteur du bouton.
    partGarder: { flex: 1 },
    partFaire: { flex: 1.4 },
    secondaire: {
      borderRadius: radius.pill,
      paddingVertical: 13,
      alignItems: 'center',
      backgroundColor: c.blueSoft,
    },
    secondaireTexte: { color: c.bleuTexte, fontWeight: '600', fontSize: 15 },
    principal: {
      borderRadius: radius.pill,
      paddingVertical: 13,
      alignItems: 'center',
      backgroundColor: c.blue,
    },
    principalTexte: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
    // Les couleurs du bouton éteint commun (`Bouton`) : l'opacité effaçait aussi le mot.
    inactif: { backgroundColor: c.surfaceSunken },
    inactifTexte: { color: c.inkFaint },
    courantes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginLeft: 122 },
    courante: {
      minHeight: 32,
      paddingHorizontal: 11,
      justifyContent: 'center',
      borderRadius: radius.pill,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.lineStrong,
    },
    couranteTexte: { color: c.ink, fontSize: 13, fontWeight: '600' },
    // Elle ne tient pas : pâlie, lisible, et elle dit pourquoi (vote 62).
    courantePale: { backgroundColor: c.surfaceSunken, borderColor: c.surfaceSunken },
    couranteTextePale: { color: c.inkSoft, fontWeight: '500' },
  }),
);

/**
 * COUPER UNE PIÈCE, À LA COTE ET À L'ÉPAISSEUR QU'ON DONNE.
 *
 * Relevé du patron : « fais pareil pour la sélection d'une pièce ».
 * « Scinder » posait une cloison au milieu, sans rien demander. On dit
 * maintenant dans quel sens, à combien du mur — au nu, comme au mètre — et
 * de quelle épaisseur ; la cloison se dessine derrière la feuille à chaque
 * chiffre tapé.
 */
export function CoupeSheet({
  part,
  walls,
  onClose,
  onCouper,
  onApercu,
}: {
  part: RoomPart | null;
  /** Les murs du plan entier : la face d'un mur s'y lit (`facesDesMurs`). */
  walls: WallSeg[];
  onClose: () => void;
  onCouper: (saisie: SaisieCoupe) => void;
  onApercu?: (saisie: SaisieCoupe | null) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const [sens, setSens] = useState<SaisieCoupe['sens']>('longueur');
  const [depuis, setDepuis] = useState('');
  const [depuisAutre, setDepuisAutre] = useState(false);
  const [epaisseur, setEpaisseur] = useState(0.07);
  const attente = useRef<null | (() => void)>(null);
  const agrandi = useWindowDimensions().fontScale > 1.3;
  const dims = part ? dimensionsDeCoupe(part, walls) : null;

  // À chaque pièce ouverte : la coupe au milieu de la longueur, en cloison.
  useEffect(() => {
    if (!part) return;
    setSens('longueur');
    setDepuisAutre(false);
    setEpaisseur(0.07);
    setDepuis(ecrireCm(coupeParDefaut(part, 'longueur', 0.07, walls)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part?.roomId]);

  const D = lireCote(depuis);
  const pret = D !== null;
  const saisie: SaisieCoupe | null = pret ? { sens, depuis: D!, epaisseur, depuisAutre } : null;

  useEffect(() => {
    onApercu?.(part ? saisie : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part?.roomId, sens, D, epaisseur, depuisAutre]);

  const choisirSens = (v: SaisieCoupe['sens']) => {
    setSens(v);
    if (part) setDepuis(ecrireCm(coupeParDefaut(part, v, epaisseur, walls)));
  };
  const valider = () => {
    if (!saisie) return;
    const x = saisie;
    attente.current = () => onCouper(x);
    onClose();
  };
  const m = (v?: number) => (v === undefined ? '' : `${String(Math.round(v * 100) / 100).replace('.', ',')} m`);

  return (
    <SheetShell
      visible={!!part}
      onClose={onClose}
      entete={<EnTeteFenetre titre="Couper la pièce" sousTitre="Une cloison d’un mur à l’autre." style={s.enTete} />}
      onClosed={() => {
        const suite = attente.current;
        attente.current = null;
        suite?.();
      }}>
      <View style={s.pastilles}>
        {(['longueur', 'largeur'] as const).map((v) => {
          const choisi = sens === v;
          return (
            <Presse
              key={v}
              accessibilityRole="button"
              accessibilityLabel={v === 'longueur' ? 'Couper la longueur' : 'Couper la largeur'}
              accessibilityState={{ selected: choisi }}
              style={[s.pastille, choisi && s.pastilleChoisie]}
              onPress={() => choisirSens(v)}>
              <Text style={[s.pastilleMot, choisi && s.pastilleMotChoisi]} maxFontSizeMultiplier={PLAFOND_TITRE}>
                {v === 'longueur' ? 'Dans la longueur' : 'Dans la largeur'}
              </Text>
              <Text style={[s.pastilleCote, choisi && s.pastilleMotChoisi]} maxFontSizeMultiplier={PLAFOND_TITRE}>
                {m(v === 'longueur' ? dims?.longueur : dims?.largeur)}
              </Text>
            </Presse>
          );
        })}
      </View>

      <View style={[s.ligne, agrandi && s.ligneQuiPasse]}>
        <Text style={s.etiquette} maxFontSizeMultiplier={PLAFOND_ETIQUETTE}>Depuis le mur</Text>
        <View style={[s.champ, agrandi && s.champEntier]}>
          <TextInput
            testID="champ-coupe"
            accessibilityLabel="Distance depuis le mur, en centimètres"
            style={s.saisie}
            value={depuis}
            onChangeText={setDepuis}
            keyboardType="decimal-pad"
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={valider}
          />
          <Text style={s.unite}>cm</Text>
        </View>
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Mesurer depuis le mur d’en face"
          hitSlop={6}
          style={s.autreCoin}
          onPress={() => setDepuisAutre((x) => !x)}>
          <Text style={s.autreCoinTexte}>Mur d’en face</Text>
        </Presse>
      </View>

      <Text style={[s.etiquette, s.etiquetteSeule]}>Épaisseur de la cloison</Text>
      <View style={[s.pastilles, s.epaisseurs]}>
        {EPAISSEURS.map((ep) => {
          const choisie = Math.abs(ep.m - epaisseur) < 1e-6;
          return (
            <Presse
              key={ep.mot}
              accessibilityRole="button"
              accessibilityLabel={`Épaisseur ${ep.mot}`}
              accessibilityState={{ selected: choisie }}
              style={[s.pastille, s.epaisseurCase, choisie && s.pastilleChoisie]}
              onPress={() => setEpaisseur(ep.m)}>
              <Text style={[s.pastilleMot, s.epaisseurMot, choisie && s.pastilleMotChoisi]} maxFontSizeMultiplier={PLAFOND_TITRE}>{ep.mot}</Text>
              <Text style={[s.pastilleCote, choisie && s.pastilleMotChoisi]} maxFontSizeMultiplier={PLAFOND_TITRE}>
                {`${Math.round(ep.m * 100)} cm`}
              </Text>
            </Presse>
          );
        })}
      </View>

      <View style={s.actions}>
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Couper"
          accessibilityState={{ disabled: !pret }}
          style={[s.principal, s.partFaire, !pret && s.inactif]}
          onPress={valider}>
          <Text style={[s.principalTexte, !pret && s.inactifTexte]}>Couper</Text>
        </Presse>
      </View>
    </SheetShell>
  );
}

/**
 * LES COTES D'UNE PORTE OU D'UNE FENÊTRE, ENSEMBLE — relevé du patron :
 * « fais pareil pour les ouvertures ».
 *
 * Une menuiserie neuve se posait au milieu du mur, aux cotes du catalogue,
 * et il fallait ensuite ouvrir quatre fenêtres de saisie l'une après
 * l'autre. Surtout, la POSITION se comptait depuis l'axe du mur d'angle :
 * sept centimètres de plus que ce que lit le mètre posé contre le refend.
 * Ici tout se tape d'un coup, au nu, depuis le coin qu'on veut — et la
 * menuiserie se dessine sur le plan à chaque chiffre.
 */
export function OuvertureSheet({
  ouverture,
  walls,
  openings = [],
  sol,
  neuve,
  mot: aDire,
  onClose,
  onGardee,
  onAppliquer,
  onApercu,
}: {
  ouverture: WallSeg | null;
  walls: WallSeg[];
  /** Ses voisines : elles bornent sa largeur, comme les murs. */
  openings?: WallSeg[];
  /** Le sol du mur porteur : l'allège se compte depuis lui. */
  sol: number;
  /** Tout juste posée : refermer la garde, « Annuler » mentirait. */
  neuve?: boolean;
  /** Ce que la pose a eu à dire : posée à côté, plus étroite que le catalogue. */
  mot?: string | null;
  onClose: () => void;
  /** La feuille refermée sans rien changer. */
  onGardee?: (id: string) => void;
  onAppliquer: (saisie: SaisieOuverture) => void;
  onApercu?: (saisie: SaisieOuverture | null) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const [largeur, setLargeur] = useState('');
  const [hauteur, setHauteur] = useState('');
  const [allege, setAllege] = useState('');
  const [depuis, setDepuis] = useState('');
  const [depuisB, setDepuisB] = useState(false);
  /** Pourquoi la largeur qu'on vient de toucher ne tient pas ; changer la largeur l'efface. */
  const [pourquoi, setPourquoi] = useState<string | null>(null);
  useEffect(() => setPourquoi(null), [ouverture?.id, largeur]);
  const attente = useRef<null | (() => void)>(null);
  const porte = ouverture?.type === 'door';
  const empiles = useWindowDimensions().fontScale > 1.3;
  const nature: Nature = (ouverture?.type as Nature) ?? 'opening';
  // Les nus du mur se lisent sur les pièces découpées : une fois par ouverture, pas à chaque frappe.
  const pos = useMemo(() => (ouverture ? positionOuverture(ouverture, walls) : null), [ouverture, walls]);

  // Ce que ce mur permet, ici : les pastilles ne proposent que cela.
  const max = useMemo(() => (ouverture ? largeurMaxDe(ouverture, walls, openings) : 0), [ouverture, walls, openings]);
  const hautMax = useMemo(() => (ouverture ? hauteurMaxDe({ ...ouverture, height: 0, yCenter: sol }, walls) : 0), [ouverture, walls, sol]);

  // Les cotes actuelles, depuis le coin LE PLUS PROCHE : c'est de lui
  // qu'on mesure sur place.
  useEffect(() => {
    if (!ouverture) return;
    setLargeur(ecrireCm(segLength(ouverture)));
    setHauteur(ecrireCm(ouverture.height));
    setAllege(ecrireCm(Math.max(0, ouverture.yCenter - ouverture.height / 2 - sol)));
    const b = !!pos && pos.depuisB < pos.depuisA;
    setDepuisB(b);
    setDepuis(pos ? ecrireCm(Math.max(0, b ? pos.depuisB : pos.depuisA)) : '0');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouverture?.id]);

  const l = lireCm(largeur);
  // Un hublot n'a qu'une cote : son diamètre.
  const rond = !!ouverture && estRond(ouverture);
  const modele = ouverture ? modeleDe(ouverture, sol) : null;
  const h = rond ? l : lireCm(hauteur);
  const al = porte ? 0 : lireCote(allege);
  const d = lireCote(depuis);
  const pret = l !== null && h !== null && al !== null && d !== null;
  const saisie: SaisieOuverture | null = pret
    ? { largeur: l!, hauteur: h!, allege: al!, depuis: d!, depuisB }
    : null;

  useEffect(() => {
    onApercu?.(ouverture ? saisie : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouverture?.id, l, h, al, d, depuisB]);

  const centrer = () => {
    if (!pos || l === null) return;
    const nu = segLength(pos.mur) - pos.retraitA - pos.retraitB;
    setDepuisB(false);
    setDepuis(ecrireCm(Math.max(0, (nu - l) / 2)));
  };
  const derniere = useRef<string | null>(null);
  if (ouverture) derniere.current = ouverture.id;
  const valider = () => {
    if (!saisie) return;
    const x = saisie;
    attente.current = () => onAppliquer(x);
    onClose();
  };
  const courantes = modele ? largeursDuModele(modele) : largeursCourantes(nature);
  const largeurs = useMemo(
    () => (ouverture ? largeursProposees(ouverture, walls, openings, courantes) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ouverture, walls, openings, courantes.join()],
  );
  const hauteurs = hauteursCourantes(nature);
  const sousPlafond = hautMax - (al ?? 0);
  // Une phrase quand on touche une largeur qui ne tient pas, ou qu'on tape au-delà.
  const trop = pourquoi ?? (l !== null ? motDuMaximum(l, max) : null);

  const champ = (
    mot: string,
    valeur: string,
    poser: (v: string) => void,
    id: string,
    choix?: LargeurProposee[],
    dit?: string | null,
  ) => (
    <>
      <View style={s.ligne}>
        <Text style={s.etiquette} maxFontSizeMultiplier={PLAFOND_ETIQUETTE}>{mot}</Text>
        <View style={s.champ}>
          <TextInput
            testID={id}
            accessibilityLabel={mot + ', en centimètres'}
            style={s.saisie}
            value={valeur}
            onChangeText={poser}
            keyboardType="decimal-pad"
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={valider}
          />
          <Text style={s.unite}>cm</Text>
        </View>
      </View>
      {choix && choix.length > 0 ? (
        <View style={s.courantes}>
          {choix.map(({ v, max: laPlusGrande, trop: raison }) => {
            const t = ecrireCm(v);
            const ecrit = laPlusGrande ? `${t}, le maximum ici` : t;
            const choisie = t === valeur;
            return (
              <Presse
                key={t}
                accessibilityRole="button"
                accessibilityLabel={`${mot} ${ecrit}`}
                accessibilityHint={raison}
                accessibilityState={{ selected: choisie }}
                style={[s.courante, raison ? s.courantePale : null, choisie && s.pastilleChoisie]}
                onPress={() => (raison ? setPourquoi(raison) : poser(t))}>
                <Text style={[s.couranteTexte, raison ? s.couranteTextePale : null, choisie && s.pastilleMotChoisi]}>{ecrit}</Text>
              </Presse>
            );
          })}
        </View>
      ) : null}
      {dit ? <Text style={s.dit}>{dit}</Text> : null}
    </>
  );

  return (
    <SheetShell
      visible={!!ouverture}
      onClose={onClose}
      entete={
        <EnTeteFenetre
          // Le nom du bandeau et du carnet : une double à galandage perdait son « double » ici.
          titre={ouverture ? typeDeMenuiserie(ouverture, sol) : 'Ses mesures'}
          // Le catalogue vient de dire « réglé à vos mesures » : ici, ce qu'on peut faire.
          sousTitre={neuve ? (aDire && aDire !== trop ? aDire : 'Changez les mesures si besoin.') : 'Ses mesures, au mètre, d’une face à l’autre.'}
        />
      }
      onClosed={() => {
        const suite = attente.current;
        attente.current = null;
        if (suite) suite();
        else if (derniere.current) onGardee?.(derniere.current);
      }}>
      {champ(rond ? 'Diamètre' : 'Largeur', largeur, setLargeur, 'champ-largeur', largeurs, trop)}
      {!rond &&
        champ(
          'Hauteur',
          hauteur,
          setHauteur,
          'champ-hauteur',
          hauteurs.filter((v) => v <= sousPlafond + 1e-6).map((v) => ({ v })),
          h !== null ? motDuMaximum(h, sousPlafond, 'hauteur') : null,
        )}
      {!porte && champ('Bas (allège)', allege, setAllege, 'champ-allege', ALLEGES_COURANTES.map((v) => ({ v })))}

      <View style={s.ligne}>
        <Text style={s.etiquette} maxFontSizeMultiplier={PLAFOND_ETIQUETTE}>Depuis le coin</Text>
        <View style={s.champ}>
          <TextInput
            testID="champ-position"
            accessibilityLabel="Distance depuis le coin, en centimètres"
            style={s.saisie}
            value={depuis}
            onChangeText={setDepuis}
            keyboardType="decimal-pad"
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={valider}
          />
          <Text style={s.unite}>cm</Text>
        </View>
      </View>
      <View style={s.courantes}>
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Mesurer depuis l’autre coin"
          style={s.courante}
          onPress={() => {
            // La MÊME menuiserie, cotée de l'autre côté : la cote change,
            // la menuiserie ne bouge pas.
            const b = !depuisB;
            setDepuisB(b);
            if (pos) setDepuis(ecrireCm(Math.max(0, b ? pos.depuisB : pos.depuisA)));
          }}>
          <Text style={s.couranteTexte}>Autre coin</Text>
        </Presse>
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Centrer sur le mur"
          style={s.courante}
          onPress={centrer}>
          <Text style={s.couranteTexte}>Centrer</Text>
        </Presse>
      </View>

      <View style={[s.actions, empiles && s.actionsEmpilees]}>
        {/* Une menuiserie neuve est déjà posée : fermer la garde, et ce bouton le dit. */}
        {neuve && (
          <Presse accessibilityRole="button" style={[s.secondaire, !empiles && s.partGarder]} onPress={onClose}>
            <Text style={s.secondaireTexte}>Garder ainsi</Text>
          </Presse>
        )}
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Appliquer les mesures"
          accessibilityState={{ disabled: !pret }}
          style={[s.principal, !empiles && s.partFaire, !pret && s.inactif]}
          onPress={valider}>
          <Text style={[s.principalTexte, !pret && s.inactifTexte]}>Appliquer</Text>
        </Presse>
      </View>
    </SheetShell>
  );
}
