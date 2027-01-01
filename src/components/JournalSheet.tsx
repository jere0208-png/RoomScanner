/**
 * LE JOURNAL DES PANNES, EN CLAIR — la page qu'on ouvre APRÈS le plantage.
 *
 * Relevé du patron : « l'app a quitté plusieurs fois après des clics sur des
 * meubles. Fais en sorte qu'on ait un diagnostic d'erreurs. »
 *
 * Le garde-fou attrape la panne et l'écrit ; ce volet la RELIT. Les deux sont
 * nécessaires et ne servent pas au même moment : l'écran de secours parle à
 * celui qui vient de tomber, ce volet parle à celui qui revient deux jours
 * plus tard avec le téléphone du chantier et cherche à comprendre.
 *
 * IL VIT DANS LE PROFIL, sous « Données et compte ». Ce n'est pas un réglage
 * et ça n'a rien à faire dans un écran de travail : on ne va le chercher que
 * quand quelque chose s'est mal passé, et c'est là qu'on va chercher.
 *
 * LE TEXTE EST SÉLECTIONNABLE, et c'est tout l'objet du volet. Un diagnostic
 * qu'on ne peut pas recopier ne sort pas du téléphone : il faut pouvoir le
 * garder, l'envoyer, le coller dans un message.
 */
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import { SheetShell } from './Sheet';
import { EnTeteFenetre } from './EnTeteFenetre';
import { radius, themedStyles, useTheme, type Palette } from '../theme';
import { datePanne, usePannes } from '../ui/journalPannes';
import { phraseEnergie } from '../ui/energie';
import { phrasesDesOuvertures } from '../ui/ouvertures3d';
import { phraseMaillage } from '../geometry/maillage';
import { phrasesDesMesures } from '../geometry/reliefs';
import { RoomScan } from 'react-native-room-scan';
import { alerte } from '../ui/alerte';
import { signaler } from '../ui/panne';
import {
  fichierDuReleveBrut,
  lesRelevesBruts,
  phraseDuReleveBrut,
  type ReleveBrutResume,
} from '../ui/relevesBruts';
import { Presse } from './Presse';

export function JournalSheet({
  visible,
  fermer,
}: {
  visible: boolean;
  fermer: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const incidents = usePannes((x) => x.incidents);
  const dernierScan = usePannes((x) => x.dernierScan);
  const vider = usePannes((x) => x.vider);
  const ouvertures = visible ? phrasesDesOuvertures() : [];
  const [releves, setReleves] = React.useState<ReleveBrutResume[]>([]);
  React.useEffect(() => {
    if (!visible) return;
    let vivant = true;
    lesRelevesBruts().then((l) => vivant && setReleves(l));
    return () => {
      vivant = false;
    };
  }, [visible]);

  return (
    <SheetShell defile={false} visible={visible} onClose={fermer} entete={<EnTeteFenetre titre="Diagnostic" />}>
      <>
      <Text style={s.sous}>
        {incidents.length === 0
          ? 'Rien à signaler : l’application ne s’est pas arrêtée toute seule depuis son installation.'
          : `Les ${incidents.length} derniers arrêts inattendus, le plus récent en premier.`}
      </Text>
      {/*
        CE QUE LE DERNIER SCAN A COÛTÉ — relevé du patron : « le scan
        consomme beaucoup de batterie ». Le chiffre vit ici, avec le reste
        du diagnostic : c'est lui qui dira si une version fait mieux.
      */}
      {dernierScan && (
        <View style={s.bloc}>
          <Text style={s.entete}>{`${datePanne(dernierScan.quand)} · dernier scan`}</Text>
          <Text style={s.message}>{phraseEnergie(dernierScan)}</Text>
          {/*
            LE MAILLAGE LIDAR, ET LE MOYEN DE L'ENVOYER. C'est la matière
            sur laquelle la détection des coffres et des épaisseurs se
            bâtit : un scan réel vaut toutes les pièces imaginées.
          */}
          {dernierScan.maillage && (
            <Text style={s.message}>{`Maillage LiDAR : ${phraseMaillage(dernierScan.maillage)}`}</Text>
          )}
          {phrasesDesMesures(dernierScan.mesures, dernierScan.reliefs, dernierScan.attentePlan).map((phrase) => (
            <Text key={phrase} style={s.message}>{phrase}</Text>
          ))}
          {!!dernierScan.maillage?.fichier && (
            <Presse
              accessibilityRole="button"
              accessibilityLabel="Partager le maillage"
              style={s.partager}
              onPress={() => {
                RoomScan.shareFile(dernierScan.maillage!.fichier!).catch(() => {});
              }}>
              <Text style={s.partagerMot}>Partager le maillage</Text>
            </Presse>
          )}
        </View>
      )}
      {ouvertures.length > 0 && (
        <View style={s.bloc}>
          <Text style={s.entete}>OUVERTURES DE LA 3D</Text>
          {ouvertures.map((phrase, i) => (
            <Text key={i} style={s.message}>{phrase}</Text>
          ))}
        </View>
      )}
      {/*
        LES RELEVÉS BRUTS — ce que RoomPlan a rendu, avant toute correction.
        Envoyés avec les cotes prises au mètre, ils servent à régler le
        calcul des plans sur de vraies pièces (voir `ui/relevesBruts`).
      */}
      {releves.length > 0 && (
        <View style={s.bloc}>
          <Text style={s.entete}>RELEVÉS BRUTS</Text>
          <Text style={s.message}>
            Le scan tel que l’iPhone l’a vu. Envoyez-le avec vos mesures prises au mètre pour améliorer la précision des plans.
          </Text>
          {releves.slice(0, 5).map((r) => (
            <Presse
              key={r.cle}
              accessibilityRole="button"
              accessibilityLabel={`Envoyer le relevé brut du ${phraseDuReleveBrut(r)}`}
              style={s.partager}
              onPress={async () => {
                /*
                  UN APPUI QUI NE FAIT RIEN NE DIT RIEN — relevé des exports :
                  relevé disparu ou partage refusé, le bouton restait muet
                  et l'on tapait dessus trois fois. On dit ce qui se passe.
                */
                const f = await fichierDuReleveBrut(r);
                if (!f) {
                  alerte(
                    'Ce relevé n’est plus disponible',
                    'Il n’est plus sur le téléphone. Les dix derniers scans sont gardés : un nouveau scan en ajoutera un.',
                  );
                  return;
                }
                RoomScan.shareText(f.contenu, f.nom).catch((e: unknown) => {
                  const p = signaler('export', e, 'diagnostic');
                  alerte(p.titre, p.message);
                });
              }}>
              <Text style={s.partagerMot}>Envoyer le relevé brut</Text>
              <Text style={s.releve}>{phraseDuReleveBrut(r)}</Text>
            </Presse>
          ))}
        </View>
      )}
      {incidents.length > 0 && (
        <>
          <ScrollView style={s.liste}>
            {incidents.map((p) => (
              <View key={`${p.quand}-${p.message}`} style={s.bloc}>
                <Text style={s.entete}>
                  {`${datePanne(p.quand)} · ${p.ecran}${
                    p.fatale ? ' · arrêt' : ''
                  }`}
                </Text>
                <Text style={s.message} selectable>
                  {p.message}
                </Text>
                {!!p.pile && (
                  <Text style={s.pile} selectable numberOfLines={8}>
                    {p.pile}
                  </Text>
                )}
              </View>
            ))}
          </ScrollView>
          <Presse
            accessibilityRole="button"
            accessibilityLabel="Effacer le diagnostic"
            style={s.vider}
            onPress={vider}>
            <Text style={s.viderMot}>Effacer le diagnostic</Text>
          </Presse>
        </>
      )}
      </>
    </SheetShell>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    sous: {
      color: c.inkSoft,
      fontSize: 13.5,
      lineHeight: 19,
      marginTop: 6,
      marginBottom: 10,
    },
    liste: { maxHeight: 380, marginTop: 4 },
    bloc: {
      backgroundColor: c.surfaceSunken,
      borderRadius: radius.md,
      padding: 12,
      marginBottom: 8,
    },
    entete: {
      color: c.inkFaint,
      fontSize: 11.5,
      fontWeight: '700',
      letterSpacing: 0.3,
    },
    message: { color: c.ink, fontSize: 13.5, lineHeight: 18, marginTop: 4 },
    /* La pile en petit : elle sert à la recopier, pas à la lire. */
    pile: { color: c.inkFaint, fontSize: 10.5, lineHeight: 14, marginTop: 6 },
    partager: { alignSelf: 'flex-start', paddingVertical: 8, marginTop: 6 },
    partagerMot: { color: c.bleuTexte, fontSize: 14.5, fontWeight: '700' },
    releve: { color: c.inkSoft, fontSize: 12, marginTop: 2 },
    vider: { alignSelf: 'center', paddingVertical: 12, marginTop: 4 },
    viderMot: { color: c.dangerTexte, fontSize: 14.5, fontWeight: '700' },
  }),
);
