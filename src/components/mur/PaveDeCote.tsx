/**
 * LE PAVÉ DES CHIFFRES — écrire une distance sans perdre le mur des yeux.
 *
 * Le clavier de l'iPhone couvre la moitié de l'écran, et le mur avec. Celui-ci ne
 * montre que les chiffres. L'objet se place pendant qu'on tape, après une courte
 * pause : sur « 1,80 », il ne passe pas par 1 m (vote 47).
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../Texte';
import { Presse } from '../Presse';
import { annoncer } from '../../ui/annoncer';
import { haptic } from '../../ui/haptic';
import { lireCentimetres } from '../../ui/saisieCote';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../../theme';

/** Le temps de taper le chiffre suivant (ms). */
const PAUSE = 650;

const TOUCHES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];

export function PaveDeCote({
  titre,
  actuelle,
  bas,
  essayer,
  saisie,
  onFini,
}: {
  titre: string;
  /** « 1,50 m » : ce que mesure la distance, avant qu'on tape. */
  actuelle: string;
  bas: number;
  /** Place l'objet, ou le rend à sa place et dit pourquoi : « 2,10 m au plus ». `null` : plus rien d'écrit. */
  essayer: (v: number | null) => string | null;
  /** De quoi placer ce qui vient d'être tapé, quand on sort sans « OK ». */
  saisie: React.MutableRefObject<(() => void) | null>;
  onFini: () => void;
}) {
  const s = getStyles(useTheme());
  const [texte, setTexte] = useState('');
  const [refus, setRefus] = useState<string | null>(null);
  const attente = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arreter = () => {
    if (attente.current) clearTimeout(attente.current);
    attente.current = null;
  };
  useEffect(() => arreter, []);

  /** `fini` : on sort ; « 1, » est alors une distance. Pendant qu'on tape, on attend la suite. */
  const appliquer = (t: string, fini = false): boolean => {
    if (t.endsWith(',') && !fini) return false;
    const v = t === '' ? null : lireCentimetres(t.endsWith(',') ? `${t}0` : t, { zero: true, seuilMetres: 10 });
    const non = essayer(v);
    setRefus(non);
    if (non) {
      haptic('alerte');
      annoncer(non);
    }
    return non === null;
  };
  useEffect(() => {
    saisie.current = () => {
      if (!attente.current) return;
      arreter();
      appliquer(texte, true);
    };
    return () => {
      saisie.current = null;
    };
  });
  const taper = (k: string) => {
    haptic('leger');
    arreter();
    const t = k === '⌫' ? texte.slice(0, -1) : k === ',' ? (texte.includes(',') ? texte : `${texte || '0'},`) : texte.length < 5 ? texte + k : texte;
    setTexte(t);
    setRefus(null);
    attente.current = setTimeout(() => {
      attente.current = null;
      appliquer(t);
    }, PAUSE);
  };
  const unite = texte.includes(',') ? ' m' : ' cm';
  return (
    <View style={[s.pave, { paddingBottom: bas + 10 }]}>
      <View style={s.tete}>
        <View style={s.mots}>
          <Text style={s.titre} numberOfLines={2} maxFontSizeMultiplier={1.4}>{titre}</Text>
          {refus ? <Text style={s.refus} numberOfLines={2} maxFontSizeMultiplier={1.4}>{refus}</Text> : null}
        </View>
        <Text style={[s.valeur, texte === '' && s.valeurPale]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={PLAFOND_BARRE}>
          {texte === '' ? actuelle : texte + unite}
        </Text>
        <Presse
          style={s.ok}
          accessibilityRole="button"
          accessibilityLabel="OK"
          onPress={() => {
            arreter();
            // Le refus déjà lu, OK garde la distance d'avant : l'objet y est revenu.
            if (refus || appliquer(texte, true)) onFini();
          }}>
          <Text style={s.okTexte} maxFontSizeMultiplier={PLAFOND_BARRE}>OK</Text>
        </Presse>
      </View>
      <View style={s.touches}>
        {TOUCHES.map((k) => (
          <Presse key={k} style={s.touche} accessibilityRole="button" accessibilityLabel={k === '⌫' ? 'Effacer' : k === ',' ? 'Virgule' : k} onPress={() => taper(k)}>
            <Text style={s.chiffre} maxFontSizeMultiplier={PLAFOND_BARRE}>{k}</Text>
          </Presse>
        ))}
      </View>
    </View>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    pave: {
      position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.surface, paddingTop: 12, paddingHorizontal: 12,
      borderTopLeftRadius: 24, borderTopRightRadius: 24, shadowColor: '#0B0D12', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: -4 },
    },
    tete: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginBottom: 10, paddingHorizontal: 4 },
    mots: { flex: 1 },
    titre: { color: c.ink, fontSize: 15, fontWeight: '600' },
    refus: { color: c.dangerTexte, fontSize: 14, fontWeight: '600', marginTop: 2 },
    valeur: { color: c.bleuTexte, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
    valeurPale: { color: c.inkSoft },
    ok: { minWidth: 64, height: 44, borderRadius: 22, backgroundColor: c.blue, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    okTexte: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
    touches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
    touche: { width: '32%', height: 46, borderRadius: radius.md, backgroundColor: c.surfaceSunken, alignItems: 'center', justifyContent: 'center' },
    chiffre: { color: c.ink, fontSize: 22, fontWeight: '600' },
  }),
);
