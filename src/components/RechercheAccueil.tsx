/**
 * LA PAGE DE RECHERCHE DE L'ACCUEIL — elle s'ouvre de la barre du bas, le
 * clavier prêt. Vide, elle propose les derniers plans et ce que l'app sait
 * faire ; dès la première lettre, elle ne garde que ce qui répond.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { themedStyles, useTheme, type Palette } from '../theme';
import type { SavedScan } from '../store/scanStore';
import { correspond, plansTrouves } from '../ui/recherche';
import { IconeAccueil, type CleIcone } from './IconeAccueil';

export interface Fonction {
  cle: string;
  titre: string;
  /** Les autres mots qu'on taperait pour la trouver. */
  mots: string;
  icone: CleIcone;
  /** Sur quoi elle agit : le nom du plan. */
  detail?: string;
  faire: () => void;
}

export function RechercheAccueil({
  plans,
  fonctions,
  onPlan,
  onClose,
}: {
  plans: SavedScan[];
  fonctions: Fonction[];
  onPlan: (id: string, niveau?: number) => void;
  onClose: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const marges = useSafeAreaInsets();
  const [quete, setQuete] = useState('');
  const trouves = useMemo(() => plansTrouves(plans, quete, quete.trim() ? 30 : 3), [plans, quete]);
  const gestes = quete.trim() ? fonctions.filter((f) => correspond(f, quete)) : fonctions;
  // La page se ferme d'abord : une question posée par le geste paraît sur l'accueil.
  const puis = (faire: () => void) => () => {
    onClose();
    faire();
  };
  return (
    <View style={[s.page, { paddingTop: marges.top + 12 }]} accessibilityViewIsModal onAccessibilityEscape={onClose} testID="recherche-accueil">
      <View style={s.haut}>
        <View style={s.champ}>
          <IconeAccueil quoi="chercher" couleur={c.inkSoft} taille={20} />
          <TextInput
            style={s.saisie}
            value={quete}
            onChangeText={setQuete}
            autoFocus
            autoCorrect={false}
            placeholder="Plan, pièce ou fonction"
            placeholderTextColor={c.inkFaint}
            accessibilityLabel="Rechercher"
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
        </View>
        <Pressable accessibilityRole="button" hitSlop={10} style={s.annuler} onPress={onClose}>
          <Text style={s.annulerMot}>Annuler</Text>
        </Pressable>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: marges.bottom + 24 }}>
        {trouves.length > 0 && <Text style={s.titre} accessibilityRole="header">{quete.trim() ? 'Plans' : 'Plans récents'}</Text>}
        {trouves.map((p) => (
          <Ligne key={p.id} s={s} c={c} icone="plan" titre={p.nom} detail={p.detail} onPress={puis(() => onPlan(p.id, p.niveau))} />
        ))}
        {gestes.length > 0 && <Text style={s.titre} accessibilityRole="header">Que voulez-vous faire ?</Text>}
        {gestes.map((f) => (
          <Ligne key={f.cle} s={s} c={c} icone={f.icone} titre={f.titre} detail={f.detail} onPress={puis(f.faire)} />
        ))}
        {trouves.length + gestes.length === 0 && <Text style={s.rien}>Rien ne correspond à « {quete.trim()} ».</Text>}
      </ScrollView>
    </View>
  );
}

function Ligne({
  s,
  c,
  icone,
  titre,
  detail,
  onPress,
}: {
  s: ReturnType<typeof getStyles>;
  c: Palette;
  icone: CleIcone;
  titre: string;
  detail?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${titre}, ${detail}` : titre}
      style={({ pressed }) => [s.ligne, pressed && s.lignePressee]}
      onPress={onPress}>
      <View style={s.rond}>
        <IconeAccueil quoi={icone} couleur={c.ink} taille={20} />
      </View>
      <View style={s.textes}>
        <Text style={s.nom} numberOfLines={1}>{titre}</Text>
        {!!detail && <Text style={s.detail} numberOfLines={1}>{detail}</Text>}
      </View>
    </Pressable>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    page: { ...StyleSheet.absoluteFill, backgroundColor: c.bg, zIndex: 10 },
    haut: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 8 },
    champ: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      height: 48,
      paddingHorizontal: 16,
      borderRadius: 24,
      backgroundColor: c.surface,
    },
    saisie: { flex: 1, color: c.ink, fontSize: 16, paddingVertical: 0 },
    annuler: { minHeight: 44, justifyContent: 'center' },
    annulerMot: { color: c.blue, fontSize: 16, fontWeight: '500' },
    titre: { color: c.inkSoft, fontSize: 13, fontWeight: '600', marginTop: 18, marginBottom: 4, paddingHorizontal: 20 },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, paddingHorizontal: 20 },
    lignePressee: { backgroundColor: c.surfaceSunken },
    rond: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textes: { flex: 1, minWidth: 0 },
    nom: { color: c.ink, fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
    detail: { color: c.inkSoft, fontSize: 13, marginTop: 1 },
    rien: { color: c.inkSoft, fontSize: 15, textAlign: 'center', marginTop: 48, paddingHorizontal: 32 },
  }),
);
