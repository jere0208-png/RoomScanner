/**
 * LES CHOIX D'UN MEUBLE — sa taille, son revêtement, son bois, son motif.
 *
 * Demande du patron : « décorer à sa guise avec beaucoup de variété possible,
 * comme si c'était un jeu de décoration ». Une rangée par question, des mots
 * courts à toucher, la pièce en 3D au-dessus qui répond tout de suite. Ce qui se
 * propose vient de `reglagesDuMeuble` : un meuble sans variante n'a rien ici.
 */
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import { Presse, DELAI_EN_LISTE } from './Presse';
import { haptic } from '../ui/haptic';
import { PLAFOND_BARRE, themedStyles, useTheme, type Palette } from '../theme';
import { reglagesDuMeuble, type MeubleARegler, type Reglage } from '../geometry/reglagesDuMeuble';

const enClair = (v: number, unite: string) => `${String(Math.round(v * 10) / 10).replace('.', ',')}${unite ? `\u00A0${unite}` : ''}`;
/** Le cran suivant, sur la grille du pas : 101,6 monte à 110, pas à 111,6. */
const cran = (r: Extract<Reglage, { sorte: 'nombre' }>, sens: 1 | -1) => {
  const k = r.valeur / r.pas;
  const v = (sens > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1) * r.pas;
  return Math.round(Math.min(r.max, Math.max(r.min, v)) * 10) / 10;
};

export function ReglagesMeuble({
  meuble,
  quoi,
  marge,
  reglages: dits,
  onRegler,
}: {
  meuble: MeubleARegler;
  /** Son nom, pour VoiceOver. */
  quoi: string;
  /** La marge de la feuille : les rangées filent jusqu'à ses bords. */
  marge: number;
  /** Ses réglages, quand ce n'est pas le modèle qui les dit : un mur de cadres. */
  reglages?: Reglage[];
  onRegler: (cle: string, valeur: string | number) => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const reglages = dits ?? reglagesDuMeuble(meuble);
  return (
    <>
      {reglages.map((r) =>
        r.sorte === 'nombre' ? (
          <View
            key={r.cle}
            style={s.nombre}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={`${quoi} : ${r.nom}`}
            accessibilityValue={{ text: enClair(r.valeur, r.unite) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => onRegler(r.cle, cran(r, e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
            <Text style={s.nom} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{r.nom}</Text>
            {([-1, 1] as const).map((sens) => {
              const fin = sens > 0 ? r.valeur >= r.max - 1e-6 : r.valeur <= r.min + 1e-6;
              return (
                <React.Fragment key={sens}>
                  {sens > 0 && <Text style={s.valeur} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{enClair(r.valeur, r.unite)}</Text>}
                  <Presse
                    accessibilityLabel={`${r.nom} : ${sens > 0 ? 'plus' : 'moins'}`}
                    disabled={fin}
                    hitSlop={4}
                    style={[s.rond, fin && s.eteint]}
                    onPress={() => {
                      haptic('leger');
                      onRegler(r.cle, cran(r, sens));
                    }}>
                    <Text style={s.signe} maxFontSizeMultiplier={1}>{sens > 0 ? '+' : '−'}</Text>
                  </Presse>
                </React.Fragment>
              );
            })}
          </View>
        ) : (
          <View key={r.cle}>
            <Text style={s.titre} maxFontSizeMultiplier={PLAFOND_BARRE}>{r.nom}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={{ marginHorizontal: -marge }}
              contentContainerStyle={[s.rangee, { paddingHorizontal: marge }]}>
              {r.choix.map((x) => {
                const pris = x.valeur === r.valeur;
                return (
                  <Presse
                    key={x.valeur}
                    unstable_pressDelay={DELAI_EN_LISTE}
                    accessibilityRole="button"
                    accessibilityLabel={`${quoi} : ${r.nom}, ${x.nom}`}
                    accessibilityState={{ selected: pris }}
                    style={[s.puce, !!x.hex && s.puceTeintee, pris && s.prise]}
                    onPress={() => {
                      if (pris) return;
                      haptic('leger');
                      onRegler(r.cle, x.valeur);
                    }}>
                    {x.hex ? <View style={[s.teinte, { backgroundColor: x.hex }]} /> : null}
                    <Text style={[s.mot, pris && s.motPris]} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{x.nom}</Text>
                  </Presse>
                );
              })}
            </ScrollView>
          </View>
        ),
      )}
    </>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    titre: { color: c.inkSoft, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 12, marginBottom: 7 },
    rangee: { flexDirection: 'row', gap: 7 },
    puce: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, borderRadius: 19, paddingHorizontal: 14, backgroundColor: c.surfaceSunken },
    puceTeintee: { paddingLeft: 7 },
    prise: { backgroundColor: c.ink },
    teinte: { alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: c.lineStrong },
    mot: { color: c.ink, fontSize: 14, fontWeight: '600' },
    motPris: { color: c.surface },
    nombre: { flexDirection: 'row', alignItems: 'center', marginTop: 10, minHeight: 40 },
    nom: { flex: 1, color: c.ink, fontSize: 15, fontWeight: '600' },
    valeur: { minWidth: 82, textAlign: 'center', color: c.ink, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
    rond: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceSunken },
    eteint: { opacity: 0.35 },
    signe: { color: c.ink, fontSize: 22, lineHeight: 26, fontWeight: '600' },
  }),
);
