/**
 * UN COMPTEUR DU SCAN QUI RÉAGIT — le mur, la porte, la fenêtre qu'on vient
 * de trouver, dits à l'œil ET à la main.
 *
 * Relevé du patron : « repense la chose en modernité et ludique ». Les
 * chiffres du haut de l'écran changeaient en silence ; on balaie une pièce
 * les yeux sur le mur, pas sur un compteur. Chaque NOUVELLE trouvaille fait
 * maintenant sauter son chiffre, et vibrer le téléphone d'une touche :
 * légère pour un mur, plus franche pour une ouverture. On sent la pièce se
 * construire sans la regarder se construire. Le « +1 » qui montait au-dessus
 * est parti : la pastille est basse, il en mordait le bord.
 *
 * SEULEMENT CE QUI EST NEUF. RoomPlan recompte deux fois par seconde, et un
 * compte peut redescendre (deux murs réunis) puis remonter : on ne fête que
 * ce qui dépasse le plus haut déjà vu. Et les vibrations s'espacent d'un
 * tiers de seconde au moins — un salon qui se découvre ne doit pas bourdonner.
 */
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Text } from './Texte';
import { haptic } from '../ui/haptic';
import { useReduceMotion } from '../ui/useReduceMotion';

/** La dernière vibration, toutes catégories confondues. */
const derniere = { t: 0 };
const ECART_MIN = 350;
/** Jusqu'où le chiffre grossit : à 1,4, deux chiffres couvraient les deux points qui les séparent de leur mot. */
const SAUT = 1.2;

/** Faut-il fêter cette valeur ? Rend aussi le nouveau record. */
export function trouvaille(
  valeur: number,
  record: number,
): { fete: number; record: number } {
  if (valeur > record) return { fete: valeur - record, record: valeur };
  return { fete: 0, record };
}

export function CompteurVivant({
  valeur,
  libelle,
  ouverture,
  actif,
  vibre = true,
  style,
  styleValeur,
  styleLibelle,
}: {
  valeur: number;
  libelle: string;
  /** Une porte, une fenêtre : la vibration est plus franche. */
  ouverture?: boolean;
  /** Pas de fête en pause, ni pendant l'assemblage. */
  actif: boolean;
  /** Non quand la pièce s'allume : c'est elle qui vibre, à l'instant où l'on voit. */
  vibre?: boolean;
  style?: StyleProp<ViewStyle>;
  styleValeur?: StyleProp<TextStyle>;
  styleLibelle?: StyleProp<TextStyle>;
}) {
  const record = useRef(valeur);
  const saut = useRef(new Animated.Value(1)).current;
  const calme = useReduceMotion();
  useEffect(() => {
    const r = trouvaille(valeur, record.current);
    record.current = r.record;
    if (!actif || r.fete === 0) return;
    saut.setValue(1);
    // « Réduire les animations » : le chiffre change, la main le sent, rien ne saute.
    const fete = Animated.sequence([
      Animated.timing(saut, {
        toValue: SAUT,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(saut, {
        toValue: 1,
        friction: 4,
        tension: 160,
        useNativeDriver: true,
      }),
    ]);
    if (!calme) fete.start();
    if (!vibre) return;
    const maintenant = Date.now();
    if (maintenant - derniere.t >= ECART_MIN) {
      derniere.t = maintenant;
      haptic(ouverture ? 'accroche' : 'leger');
    }
  }, [valeur, actif, vibre, ouverture, saut, calme]);
  return (
    <View style={style} accessible accessibilityLabel={`${valeur} ${libelle}`}>
      {/* Le bandeau tient entre la croix et la torche : agrandi, il les couvrait. */}
      <Animated.Text maxFontSizeMultiplier={1} style={[styleValeur, { transform: [{ scale: saut }] }]}>
        {valeur}
      </Animated.Text>
      <Text maxFontSizeMultiplier={1} style={styleLibelle}>{libelle}</Text>
    </View>
  );
}
