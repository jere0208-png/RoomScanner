/**
 * LE TABLEAU QU'ON TROUVE EN ARRIVANT.
 *
 * On l'ouvre, on le reconstruit du doigt, l'application dit ce qui bloque.
 * C'est le premier quart d'heure de tout chantier de rénovation, et il se
 * faisait jusqu'ici sur un carnet — puis se ressaisissait le soir.
 *
 * Relevé du patron : « revois pour une refonte plus ludique et fonctionnelle
 * du relevé du tableau existant ; le tableau placé sur le plan doit
 * correspondre visuellement au tableau existant, et les deux systèmes doivent
 * être liés ; si on a un disjoncteur, alors un seul doit s'afficher sur le
 * tableau, avec les normes qui feront blocage, comme deux rangées minimum ».
 *
 * — ON RECONSTRUIT LE COFFRET, pas une liste (`TableauVivant`) : ses rangées,
 *   ses modules, chaque organe à sa place et à sa largeur. On touche une
 *   place libre, on choisit ce qu'on y voit, il se clipse. Une rangée pleine
 *   passe la main à la suivante, comme l'œil qui lit le tableau.
 * — CE QUI EST PHYSIQUEMENT IMPOSSIBLE EST BLOQUÉ : un différentiel ne se
 *   clipse pas sur une seule place, une rangée qui porte encore des organes
 *   ne se retire pas.
 * — CE QUE LA NORME REFUSE BLOQUE LE CONTRÔLE : la grille coche chaque règle
 *   ou y met son cadenas ; l'organe en faute est cerclé sur le tableau.
 * — LE MÊME TABLEAU EST SUR LE PLAN : celui qu'on reconstruit ici est celui
 *   qui se dessine au mur, en élévation et en 3D, organe pour organe.
 *
 * LA SAISIE PASSE AVANT LA BEAUTÉ, toujours : on est debout, une main sur le
 * téléphone ; chaque organe se pose en un ou deux appuis, les valeurs qu'on
 * rencontre vraiment (2, 10, 16, 20, 32 A) sont des boutons, pas un clavier.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '../../components/Texte';
import Svg, { Path } from 'react-native-svg';
import { radius, useTheme, type Palette } from '../../theme';
import {
  bilanExistant,
  calibreMaxDe,
  calibreMaxSection,
  SECTIONS_MM2,
  chargeEnPosant,
  MAX_CIRCUITS_PAR_DIFF,
  diagnosticExistant,
  grilleDuTableau,
  implanter,
  largeurDe,
  placeAuTableau,
  RANGEES_TOTALES,
  rangeeVideARetirer,
  rattacher,
  RANGEES_MIN,
  type DepartExistant,
  type GraviteConstat,
  type Organe,
  type PlaceAuTableau,
} from '../../geometry/existant';
import type { TableauExistant } from '../../store/scanStore';
import { haptic } from '../../ui/haptic';
import { dureeDuMouvement } from '../../ui/useReduceMotion';
import { annoncer } from '../../ui/annoncer';
import {
  nommerOrgane,
  TableauVivant,
  USAGES_DU_TABLEAU,
  usePulsation,
  type FauteDuModule,
} from '../../components/TableauVivant';
import { SheetShell } from '../../components/Sheet';
import { EnTeteFenetre } from '../../components/EnTeteFenetre';
import { pluriel } from '../../ui/mots';
import { Presse } from '../../components/Presse';

/**
 * Les calibres qu'on rencontre vraiment sur un rail, dans cet ordre — 25 A
 * et 40 A compris (revue « Marc » : sans eux, impossible de noter le
 * classique 25 A sur du 2,5 mm²).
 */
const CALIBRES = [2, 10, 16, 20, 25, 32, 40];

const TEINTE: Record<GraviteConstat, keyof Palette> = {
  danger: 'danger',
  ecart: 'amber',
  vigilance: 'inkFaint',
};

const MOT: Record<GraviteConstat, string> = {
  danger: 'Danger',
  ecart: 'Bloquant',
  vigilance: 'À vérifier',
};

/** Ce qu'on peut clipser, dans l'ordre où on le rencontre en lisant un tableau. */
/*
  LE TYPE AC SE CLIPSE D'EMBLÉE — relevé du patron : « pas de type AC pour le
  différentiel ? ». Il n'existait qu'en réglage, après coup ; or c'est celui
  qu'on trouve le plus souvent dans un tableau d'avant. Les deux se posent
  directement, chacun sous son nom.
*/
const ORGANES: { cle: string; organe: Organe; nom: string; note: string; modele: Omit<DepartExistant, 'id'> }[] = [
  /*
    L'INTERRUPTEUR GÉNÉRAL ET LE RÉPARTITEUR — relevé du patron : « ajoute des
    éléments dans la construction du tableau comme interrupteur général,
    répartiteur ». Ils ouvrent le rail : ce sont eux qu'on lit en premier.
  */
  {
    cle: 'interrupteur',
    organe: 'interrupteur',
    nom: 'Interrupteur général',
    note: '63 A · 2 places',
    modele: { organe: 'interrupteur', calibre: 63 },
  },
  { cle: 'repartiteur', organe: 'repartiteur', nom: 'Répartiteur', note: '4 × 14 départs · 6\u00a0places', modele: { organe: 'repartiteur', calibre: null } },
  {
    cle: 'diff-a',
    organe: 'differentiel',
    nom: 'Différentiel 30 mA',
    note: 'type A · 2 places',
    modele: { organe: 'differentiel', calibre: 40, sensibilite: 30, typeDiff: 'A' },
  },
  {
    cle: 'diff-ac',
    organe: 'differentiel',
    nom: 'Différentiel 30 mA',
    note: 'type AC · 2 places',
    modele: { organe: 'differentiel', calibre: 40, sensibilite: 30, typeDiff: 'AC' },
  },
  { cle: 'fusible', organe: 'fusible', nom: 'Porte-fusible', note: 'ancien tableau', modele: { organe: 'fusible', calibre: 10 } },
  { cle: 'parafoudre', organe: 'parafoudre', nom: 'Parafoudre', note: '2 places', modele: { organe: 'parafoudre', calibre: null } },
  { cle: 'contacteur', organe: 'contacteur', nom: 'Contacteur HC', note: 'chauffe-eau', modele: { organe: 'contacteur', calibre: 20, usage: 'Chauffe-eau' } },
  { cle: 'telerupteur', organe: 'telerupteur', nom: 'Télérupteur', note: 'éclairage', modele: { organe: 'telerupteur', calibre: 16, usage: 'Éclairage' } },
  { cle: 'agcp', organe: 'agcp', nom: 'Disjoncteur d’abonné', note: '2 places', modele: { organe: 'agcp', calibre: 45 } },
];

const CHECK = 'M9.5 16.2 5.8 12.5l-1.4 1.4 5.1 5.1 10.6-10.6-1.4-1.4z';
const CADENAS =
  'M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z';

/** Ce qu'un organe de plus demande au coffret : une rangée, ou des rangées plus larges. */
type Coffret = { rangees?: number; parRangee?: number };

export function ExistantSheet({
  visible,
  existant,
  onClose,
  onAjouter,
  onModifier,
  onRetirer,
  onDecrire,
  onDeplacer,
  surLePlan,
  onPlacer,
  onVoir,
  pieces,
  onVoirFini,
  onVider,
  onConfirmerReleve,
  onRetirerRangee,
  onLargeur,
  onAnnuler,
}: {
  visible: boolean;
  existant: TableauExistant | null;
  onClose: () => void;
  onAjouter: (d: Omit<DepartExistant, 'id'>, coffret?: Coffret) => string;
  onModifier: (id: string, champs: Partial<DepartExistant>) => void;
  onRetirer: (id: string) => void;
  onDecrire: (t: { rangees?: number; parRangee?: number }) => void;
  onDeplacer?: (id: string, vers: { pas?: -1 | 1; rangee?: number }, coffret?: Coffret) => void;
  /** Le coffret passe à cette largeur, ce qui n'y tient plus à la rangée suivante. Rend combien ont changé de rangée, ou `null`. */
  onLargeur?: (parRangee: number) => number | null;
  /** Défait le dernier geste : ce que l'app a ajouté d'elle-même se reprend d'un appui. */
  onAnnuler?: () => void;
  /** Le tableau posé sur le plan : la pièce où il est, ou `null` s'il n'y est pas. */
  surLePlan?: { piece?: string } | null;
  onPlacer?: () => void;
  onVoir?: () => void;
  /** Les pièces du plan : un départ s'y rattache, et son étiquette le dit. */
  pieces?: string[];
  /** Ouvre le rendu réaliste du tableau fini. */
  onVoirFini?: () => void;
  /** Retire tous les organes : on repart d'un coffret vide. */
  onVider?: () => void;
  /** Le tableau déduit du plan a été vérifié : il devient un relevé. */
  onConfirmerReleve?: () => void;
  /** Retire la rangée `k`, vide, où qu'elle soit : celles du dessous remontent. */
  onRetirerRangee?: (k: number) => void;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  /** Vider se confirme d'un second geste, dans la feuille même. */
  const [aVider, setAVider] = useState(false);
  useEffect(() => {
    if (!visible) setAVider(false);
  }, [visible]);
  // Le tableau absent donne une liste vide — mais TOUJOURS la même : un
  // `?? []` écrit dans le corps fabriquerait un tableau neuf à chaque
  // rendu, et le diagnostic se recalculerait sans fin.
  const departsBruts = useMemo(() => existant?.departs ?? [], [existant?.departs]);
  const impl = useMemo(
    () => implanter({ departs: departsBruts, rangees: existant?.rangees, parRangee: existant?.parRangee }),
    [departsBruts, existant?.rangees, existant?.parRangee],
  );
  /* Ce qu'on juge, c'est ce que le tableau MONTRE : chaque départ sous le
     différentiel qui le précède sur le rail. */
  const departs = useMemo(() => rattacher(departsBruts, impl), [departsBruts, impl]);
  const constats = useMemo(
    () =>
      diagnosticExistant(
        departs,
        impl.decrit ? { rangees: impl.rangees, parRangee: impl.parRangee } : undefined,
      ),
    [departs, impl],
  );
  const bilan = bilanExistant(constats);
  const grille = useMemo(() => grilleDuTableau(departs, constats, impl.decrit), [departs, constats, impl.decrit]);
  const jugees = grille.filter((g) => g.ok !== null);
  const tenues = jugees.filter((g) => g.ok).length;
  const fautes = useMemo(() => {
    const m = new Map<string, FauteDuModule>();
    for (const k of constats) {
      if (!k.bloquant) continue;
      for (const id of k.cibles) {
        if (k.gravite === 'danger' || !m.has(id)) m.set(id, k.gravite === 'danger' ? 'danger' : 'ecart');
      }
    }
    return m;
  }, [constats]);

  /** L'organe touché : on montre ses réglages, et lui seul. */
  const [choisi, setChoisi] = useState<string | null>(null);
  /** La rangée où se clipse le prochain organe. */
  const [montree, setVisee] = useState<number | null>(0);
  /* Le tableau vidé, une rangée annulée : on vise ce qui existe. Aucune place nulle part : `null`, le prochain organe ouvre une rangée. */
  const premiereLibre = impl.libres.findIndex((l) => l > 0);
  const visee = montree !== null && montree < impl.rangees ? montree : premiereLibre >= 0 ? premiereLibre : null;
  /** Ce que le dernier geste refusé avait à dire. */
  const [refus, setRefusSeul] = useState<string | null>(null);
  /** Ce que l'app vient d'adapter d'elle-même : dit d'un mot, avec de quoi le défaire. */
  const [adapte, setAdapte] = useState<string | null>(null);
  const setRefus = (mot: string | null) => {
    setRefusSeul(mot);
    setAdapte(null);
  };
  // Le refus se DIT : `accessibilityLiveRegion` est muet sur iOS.
  useEffect(() => {
    annoncer(refus ?? adapte);
  }, [refus, adapte]);
  useEffect(() => {
    if (!visible) setAdapte(null);
  }, [visible]);
  const choix = departs.find((d) => d.id === choisi) ?? null;
  const choixImpl = impl.modules.find((m) => m.depart.id === choisi) ?? null;

  /* LE VERDICT QUI BASCULE AU VERT SE FÊTE — une fois par passage. */
  const auVert = departs.length > 0 && bilan.bloquants === 0;
  const etaitAuVert = useRef(auVert);
  useEffect(() => {
    if (auVert && !etaitAuVert.current) haptic('succes');
    etaitAuVert.current = auVert;
  }, [auVert]);
  const pulse = usePulsation(`${bilan.bloquants}-${tenues}`);
  const jauge = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(jauge, {
      toValue: jugees.length > 0 ? tenues / jugees.length : 0,
      duration: dureeDuMouvement(380),
      useNativeDriver: false,
    }).start();
  }, [jauge, tenues, jugees.length]);

  const refuser = (pourquoi: string) => {
    setRefus(pourquoi);
    haptic('butee');
  };

  /** Ce que la place trouvée change au coffret ; rien tant qu'on n'a pas relevé sa taille : il s'agrandit tout seul. */
  const coffretPour = (place: PlaceAuTableau): Coffret | undefined =>
    place.parRangee !== impl.parRangee || (impl.decrit && place.rangees !== impl.rangees)
      ? { ...(impl.decrit ? { rangees: place.rangees } : {}), parRangee: place.parRangee }
      : undefined;
  const PLEIN = `Deux coffrets pleins\u00a0: retirez un organe pour clipser celui-ci.`;

  const poser = (modele: Omit<DepartExistant, 'id'>) => {
    const place = placeAuTableau(impl, largeurDe(modele), visee);
    if (!place) {
      refuser(PLEIN);
      return;
    }
    const r = place.rangee;
    /*
      HUIT CIRCUITS AU PLUS SOUS UN DIFFÉRENTIEL — un relevé NOTE le défaut,
      il ne l'interdit pas (revue « Marc », décision du patron). Le neuvième
      se clipse, et la feuille dit l'écart en le posant ; le contrôle le
      compte (voir `chargeEnPosant`).
    */
    const charge = chargeEnPosant(departsBruts, { rangees: place.rangees, parRangee: place.parRangee }, { ...modele, rangee: r });
    const ecart =
      charge && charge.circuits > MAX_CIRCUITS_PAR_DIFF
        ? `Le différentiel ${numeroDuDiff(impl, charge.differentiel)} protège maintenant ${charge.circuits} circuits, ` +
          `au-delà des ${MAX_CIRCUITS_PAR_DIFF} admis : l’écart est noté dans le contrôle.`
        : null;
    onAjouter({ ...modele, rangee: r }, coffretPour(place));
    setRefus(ecart);
    if (!ecart) setAdapte(place.mot);
    haptic(ecart ? 'alerte' : 'accroche');
    // Une rangée pleine passe la main à la suivante, comme l'œil qui lit ; toutes pleines, le prochain en ouvrira une.
    const libres = Array.from({ length: place.rangees }, (_, k) => (impl.libres[k] ?? impl.parRangee) + place.parRangee - impl.parRangee - (k === r ? largeurDe(modele) : 0));
    const suivante = libres[r] > 0 ? r : libres.findIndex((l, k) => k > r && l > 0);
    setVisee(suivante >= 0 ? suivante : null);
  };

  const changerRangees = (n: number) => {
    if (n < 1) return refuser('Un tableau a au moins une rangée.');
    if (n > RANGEES_TOTALES) return refuser(`${RANGEES_TOTALES} rangées, c’est déjà deux coffrets.`);
    /*
      N'IMPORTE QUELLE RANGÉE VIDE SE RETIRE — relevé du patron : « j'ai vidé
      le premier rail et je ne pouvais pas passer à deux rangées, car c'est le
      troisième qu'il fallait vider ». Une de moins retire la rangée vide la
      plus basse ; celles du dessous remontent d'un cran.
    */
    const vide = n < impl.rangees ? rangeeVideARetirer(impl) : null;
    if (n < impl.rangees && vide === null) {
      refuser('Chaque rangée porte encore des organes : videz-en une, n’importe laquelle, pour la retirer.');
      return;
    }
    if (vide !== null && vide < impl.rangees - 1 && onRetirerRangee) {
      onRetirerRangee(vide);
      setRefus(n < RANGEES_MIN ? 'Une seule rangée : la norme en demande deux — c’est un point bloquant.' : null);
      if (visee !== null) setVisee(Math.min(visee > vide ? visee - 1 : visee, n - 1));
      haptic(n < RANGEES_MIN ? 'alerte' : 'leger');
      return;
    }
    const essai = implanter({ departs: departsBruts, rangees: n, parRangee: impl.parRangee });
    if (essai.horsRail.length > 0) {
      refuser(`La rangée ${impl.rangees} porte encore des organes : retirez-les ou déplacez-les d’abord.`);
      return;
    }
    onDecrire({ rangees: n, parRangee: impl.parRangee });
    setRefus(n < RANGEES_MIN ? 'Une seule rangée : la norme en demande deux — c’est un point bloquant.' : null);
    if (visee !== null && visee >= n) setVisee(n - 1);
    haptic(n < RANGEES_MIN ? 'alerte' : 'leger');
  };

  const changerLargeur = (p: number) => {
    if (p === impl.parRangee) return;
    const essai = implanter({ departs: departsBruts, rangees: impl.rangees, parRangee: p });
    if (essai.horsRail.length > 0) {
      const passes = onLargeur?.(p) ?? null;
      if (passes === null) {
        refuser(`Trop d’organes pour des rangées de ${p} modules.`);
        return;
      }
      setRefus(null);
      setAdapte(`${passes > 1 ? `${passes} organes passés` : 'Un organe passé'} à la rangée suivante, faute de place.`);
      haptic('leger');
      return;
    }
    onDecrire({ rangees: impl.rangees, parRangee: p });
    setRefus(null);
    haptic('leger');
  };

  const fautesDuChoix = choix ? constats.filter((k) => k.bloquant && k.cibles.includes(choix.id)) : [];

  /*
    CE QUI OUVRE UN AUTRE ÉCRAN ATTEND QUE LA FEUILLE SOIT PARTIE. Le mur
    et le tableau fini s'ouvrent dans une autre fenêtre : demandée pendant
    que celle-ci descend, iOS la refuse. On part d'abord, on agit ensuite, au
    signal de la coquille (`onClosed`) et non à un délai deviné.
  */
  const ensuite = useRef<null | (() => void)>(null);
  const lancerEnsuite = useCallback(() => {
    const f = ensuite.current;
    ensuite.current = null;
    f?.();
  }, []);
  const quitterPuis = (f: () => void) => {
    ensuite.current = f;
    onClose();
  };
  useEffect(() => {
    // Rouverte pendant la descente : la suite d'avant n'a plus lieu d'être.
    if (visible) ensuite.current = null;
  }, [visible]);

  return (
    /*
      LE DÉFILEMENT NE SE DISPUTE PAS — relevé du patron : « dans le menu du
      tableau existant, le scroll est bug ». La feuille ne défile pas
      elle-même (`defile`) : le verdict reste en vue pendant qu'on clipse, et
      seul le coffret défile. Son fond est celui de la page : les cases
      blanches s'y détachent.
    */
    <SheetShell
      visible={visible}
      onClose={onClose}
      onClosed={lancerEnsuite}
      defile={false}
      styleFeuille={styles.carte}
      entete={
        <EnTeteFenetre
          titre="Tableau existant"
          sousTitre={
            departs.length === 0
              ? 'Touchez une place, dites ce que vous y voyez.'
              : `${pluriel(departs.length, 'organe')} · ${pluriel(impl.occupees, 'module')} sur ${impl.places}`
          }
        />
      }>
      {/* Le rendu réaliste du tableau, tel qu'il sera fini. */}
      {onVoirFini && departs.length > 0 ? (
        <Presse
          accessibilityRole="button"
          accessibilityLabel="Voir le tableau fini"
          style={[styles.lienBouton, styles.voirFini]}
          onPress={() => {
            haptic('leger');
            quitterPuis(onVoirFini);
          }}>
          <Text style={styles.lienBoutonTexte}>Voir le tableau fini</Text>
        </Presse>
      ) : null}
      {/*
        DÉDUIT DU PLAN, PAS RELEVÉ — revue « Marc » : on pouvait remettre
        au client un tableau fictif déclaré conforme. Le bandeau le dit
        tant qu'on n'a pas confirmé l'avoir vérifié.
      */}
      {existant?.projete ? (
        <View style={styles.projete} testID="tableau-projete">
          <Text style={styles.projeteTitre}>Tableau projeté, pas relevé</Text>
          <Text style={styles.projeteTexte}>
            L’app l’a déduit du plan. Ajustez-le organe par organe, ou repartez d’un coffret vide.
          </Text>
          <View style={styles.projeteBoutons}>
            {onVider ? (
              <Presse
                accessibilityRole="button"
                accessibilityLabel="Partir d’un coffret vide"
                onPress={() => {
                  haptic('leger');
                  onVider();
                }}>
                <Text style={styles.projeteLien}>Partir d’un coffret vide</Text>
              </Presse>
            ) : null}
            {onConfirmerReleve ? (
              <Presse
                accessibilityRole="button"
                accessibilityLabel="C’est bien le tableau en place"
                onPress={() => {
                  haptic('succes');
                  onConfirmerReleve();
                }}>
                <Text style={styles.projeteLien}>C’est bien le tableau en place</Text>
              </Presse>
            ) : null}
          </View>
        </View>
      ) : null}
      {/*
        REPARTIR DE ZÉRO — ouvert sur un tableau jamais constitué, la
        feuille se remplit de celui que le plan appelle. Qui relève un
        tableau ancien, différent, le vide d'abord ; un second geste le
        confirme, et « Annuler » du plan le rend.
      */}
      {onVider && departs.length > 0 ? (
        <View style={styles.viderLigne}>
          <Presse
            accessibilityRole="button"
            accessibilityLabel={aVider ? 'Confirmer : retirer tous les organes' : 'Vider le tableau'}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => {
              if (!aVider) {
                haptic('leger');
                setAVider(true);
                return;
              }
              haptic('alerte');
              setAVider(false);
              onVider();
            }}>
            <Text style={[styles.viderTexte, aVider && { color: c.dangerTexte }]}>
              {aVider ? departs.length > 1 ? `Retirer les ${departs.length} organes ?` : 'Retirer l’organe ?' : 'Vider le tableau'}
            </Text>
          </Presse>
          {aVider ? (
            <Presse accessibilityRole="button" accessibilityLabel="Garder le tableau" onPress={() => setAVider(false)}>
              <Text style={styles.viderTexte}>Garder</Text>
            </Presse>
          ) : null}
        </View>
      ) : null}

      {/*
        LE VERDICT, EN HAUT ET TOUT DE SUITE — et il bat quand il change.
        On voit le tableau se juger à mesure qu'on le reconstruit ; la
        jauge des règles tenues se remplit, et passe au vert.
      */}
      {departs.length > 0 && (
        <Animated.View
          testID="verdict-du-tableau"
          style={[
            styles.verdict,
            { backgroundColor: auVert ? c.green : bilan.dangers > 0 ? c.danger : c.amber, transform: [{ scale: pulse }] },
          ]}>
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path d={auVert ? CHECK : CADENAS} fill="#FFFFFF" />
          </Svg>
          <Text style={styles.verdictTexte}>
            {auVert
              ? 'Conforme à ce qui se voit'
              : `${bilan.bloquants} point${bilan.bloquants > 1 ? 's' : ''} bloquant${bilan.bloquants > 1 ? 's' : ''}`}
          </Text>
          <Text style={styles.verdictRegles}>
            {tenues}/{jugees.length} règles
          </Text>
        </Animated.View>
      )}
      {departs.length > 0 && (
        <View style={styles.jauge}>
          <Animated.View
            style={[
              styles.jaugePleine,
              {
                backgroundColor: auVert ? c.green : c.blue,
                width: jauge.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              },
            ]}
          />
        </View>
      )}

      <ScrollView style={styles.corps} contentContainerStyle={styles.corpsFond} keyboardShouldPersistTaps="handled">
        {/* ------------------------------------------- le coffret */}
        <View style={styles.coffretReglages}>
          <View style={styles.pas}>
            <Text style={styles.pasMot}>Rangées</Text>
            <Presse
              accessibilityLabel="Une rangée de moins"
              style={styles.pasBouton}
              onPress={() => changerRangees(impl.rangees - 1)}>
              <Text style={styles.pasSigne}>−</Text>
            </Presse>
            <Text style={[styles.pasValeur, impl.rangees < RANGEES_MIN && { color: c.dangerTexte }]}>{impl.rangees}</Text>
            <Presse
              accessibilityLabel="Une rangée de plus"
              style={styles.pasBouton}
              onPress={() => changerRangees(impl.rangees + 1)}>
              <Text style={styles.pasSigne}>+</Text>
            </Presse>
          </View>
          <View style={styles.segment}>
            {[13, 18].map((m) => (
              <Presse
                key={m}
                accessibilityLabel={`${m} modules par rangée`}
                accessibilityState={{ selected: impl.parRangee === m }}
                style={[styles.segmentCase, impl.parRangee === m && { backgroundColor: c.blue }]}
                onPress={() => changerLargeur(m)}>
                <Text style={[styles.segmentTexte, impl.parRangee === m && { color: '#FFFFFF' }]}>{m}</Text>
              </Presse>
            ))}
          </View>
        </View>
        {!impl.decrit && (
          <Text style={styles.aide}>
            Taille supposée : réglez celle du vôtre.
          </Text>
        )}

        <TableauVivant
          impl={impl}
          fautes={fautes}
          choisi={choisi}
          rangeeVisee={choisi ? null : visee}
          onPlace={(r) => {
            setChoisi(null);
            setVisee(r);
            setRefus(null);
            haptic('leger');
          }}
          onModule={(id) => {
            setChoisi(choisi === id ? null : id);
            setRefus(null);
            haptic('leger');
          }}
        />

        {refus && (
          <View style={styles.refus} accessibilityLiveRegion="polite">
            <Svg width={14} height={14} viewBox="0 0 24 24">
              <Path d={CADENAS} fill={c.danger} />
            </Svg>
            <Text style={styles.refusTexte}>{refus}</Text>
          </View>
        )}

        {adapte && !refus && (
          <View style={[styles.refus, styles.adapte]} testID="adapte-du-tableau">
            <Text style={styles.refusTexte}>{adapte}</Text>
            {onAnnuler && (
              <Presse
                accessibilityRole="button"
                accessibilityLabel="Annuler"
                hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                onPress={() => {
                  haptic('leger');
                  setAdapte(null);
                  onAnnuler();
                }}>
                <Text style={styles.projeteLien}>Annuler</Text>
              </Presse>
            )}
          </View>
        )}

        {/* ------------------------------ ce qu'on clipse, ou ce qu'on règle */}
        {!choix && (
          <View style={styles.palette} testID="palette-du-tableau">
            <Text style={styles.section}>
              {visee === null
                ? 'Tableau plein'
                : `Rangée ${visee + 1} · ${impl.libres[visee] ?? 0} place${(impl.libres[visee] ?? 0) > 1 ? 's' : ''} libre${(impl.libres[visee] ?? 0) > 1 ? 's' : ''}`}
            </Text>
            <Text style={styles.aide}>Disjoncteur — le calibre lu sur la manette :</Text>
            <View style={styles.rangeeBoutons}>
              {CALIBRES.map((a) => (
                <Presse
                  key={a}
                  style={styles.calibre}
                  accessibilityLabel={`Disjoncteur ${a} ampères`}
                  onPress={() => poser({ organe: 'disjoncteur', calibre: a })}>
                  <Text style={styles.calibreTexte}>{a} A</Text>
                </Presse>
              ))}
            </View>
            <View style={[styles.rangeeBoutons, { marginTop: 10 }]}>
              {ORGANES.map((o) => {
                return (
                  <Presse
                    key={o.cle}
                    accessibilityLabel={`Clipser : ${o.nom}${o.modele.typeDiff ? ` type ${o.modele.typeDiff}` : ''}`}
                    style={[
                      styles.tuile,
                      o.organe === 'differentiel' && { backgroundColor: c.blue },
                    ]}
                    onPress={() => poser(o.modele)}>
                    <Text style={[styles.tuileNom, o.organe === 'differentiel' && { color: '#FFFFFF' }]}>{o.nom}</Text>
                    <Text style={[styles.tuileNote, o.organe === 'differentiel' && { color: '#FFFFFF' }]}>
                      {o.note}
                    </Text>
                  </Presse>
                );
              })}
            </View>
            {departs.length > 0 && <Text style={styles.aide}>Touchez un organe du tableau pour noter ce qu’il commande.</Text>}
          </View>
        )}

        {choix && choixImpl && (
          <View style={styles.reglage} testID="reglage-organe">
            <View style={styles.reglageTete}>
              <Text style={styles.reglageNom}>{nommerOrgane(choix)}</Text>
              <Text style={styles.reglageOu}>
                Rangée {choixImpl.rangee + 1}
                {choix.sousDifferentiel
                  ? ` · sous le différentiel ${numeroDuDiff(impl, choix.sousDifferentiel)}`
                  : choix.organe === 'disjoncteur' || choix.organe === 'fusible'
                    ? ' · sans différentiel en amont'
                    : ''}
              </Text>
            </View>
            {fautesDuChoix.map((k) => (
              <Text key={k.id} style={[styles.fauteLigne, { color: c[TEINTE[k.gravite]] as string }]}>
                {k.titre} — {k.remede}
              </Text>
            ))}
            {choix.organe === 'differentiel' ? (
              <>
                <Text style={styles.aide}>Type</Text>
                <Puces
                  valeurs={['A', 'AC', 'F'] as const}
                  actuelle={choix.typeDiff}
                  mot={(t) => t}
                  onChoix={(t) => onModifier(choix.id, { typeDiff: t })}
                />
                <Text style={styles.aide}>Sensibilité</Text>
                <Puces
                  valeurs={[30, 300]}
                  actuelle={choix.sensibilite}
                  mot={(s) => `${s} mA`}
                  onChoix={(s) => onModifier(choix.id, { sensibilite: s })}
                />
              </>
            ) : choix.organe === 'parafoudre' ||
              choix.organe === 'agcp' ||
              choix.organe === 'interrupteur' ||
              choix.organe === 'repartiteur' ? null : (
              <>
                <Text style={styles.aide}>Ce qu’il commande</Text>
                <View style={styles.rangeeBoutons}>
                  {USAGES_DU_TABLEAU.map((u) => {
                    const pris = choix.usage === u.nom;
                    const max = calibreMaxDe(u.nom);
                    const tropFort = !!(max && choix.calibre && choix.calibre > max && choix.organe === 'disjoncteur');
                    return (
                      <Presse
                        key={u.nom}
                        accessibilityLabel={u.nom}
                        accessibilityState={{ selected: pris }}
                        style={[styles.choix, pris && { backgroundColor: u.teinte }]}
                        onPress={() => {
                          onModifier(choix.id, { usage: u.nom });
                          haptic(tropFort ? 'alerte' : 'leger');
                        }}>
                        <View style={[styles.pastilleUsage, { backgroundColor: pris ? '#FFFFFF' : u.teinte }]} />
                        <Text style={[styles.choixTexte, pris && { color: '#FFFFFF' }]}>{u.nom}</Text>
                      </Presse>
                    );
                  })}
                </View>
                {choix.organe !== 'telerupteur' && choix.organe !== 'contacteur' && (
                  <>
                    <Text style={styles.aide}>Calibre</Text>
                    <Puces
                      valeurs={CALIBRES}
                      actuelle={choix.calibre ?? undefined}
                      mot={(a) => `${a} A`}
                      alerte={(a) => {
                        const max = calibreMaxDe(choix.usage);
                        const parFil = calibreMaxSection(choix.section);
                        return (
                          choix.organe === 'disjoncteur' &&
                          ((!!max && a > max) || (!!parFil && a > parFil))
                        );
                      }}
                      onChoix={(a) => onModifier(choix.id, { calibre: a })}
                    />
                  </>
                )}
                {/*
                  LA SECTION DU FIL — revue « Marc ». Le disjoncteur
                  protège le fil : sans sa section, le contrôle ne peut
                  pas dire qu'un 25 A sur du 2,5 mm² le laisse chauffer.
                */}
                {choix.organe === 'disjoncteur' && (
                  <>
                    <Text style={styles.aide}>Section du fil</Text>
                    <Puces
                      valeurs={SECTIONS_MM2}
                      actuelle={choix.section}
                      mot={(s) => `${String(s).replace('.', ',')} mm²`}
                      alerte={(s) => {
                        const max = calibreMaxSection(s);
                        return !!max && !!choix.calibre && choix.calibre > max;
                      }}
                      onChoix={(s) => onModifier(choix.id, { section: s })}
                    />
                  </>
                )}
                {/*
                  LA PIÈCE QU'IL DESSERT — elle s'écrit sous le disjoncteur
                  dans le rendu du tableau fini (relevé du patron : « avec
                  leur pièce si possible »).
                */}
                {pieces && pieces.length > 0 && (
                  <>
                    <Text style={styles.aide}>Pièce</Text>
                    <View style={styles.rangeeBoutons}>
                      {pieces.map((p) => {
                        const prise = choix.piece === p;
                        return (
                          <Presse
                            key={p}
                            accessibilityLabel={`Pièce : ${p}`}
                            accessibilityState={{ selected: prise }}
                            style={[styles.choix, prise && { backgroundColor: c.blue }]}
                            onPress={() => {
                              haptic('leger');
                              onModifier(choix.id, { piece: prise ? undefined : p });
                            }}>
                            <Text style={[styles.choixTexte, prise && { color: '#FFFFFF' }]}>{p}</Text>
                          </Presse>
                        );
                      })}
                    </View>
                  </>
                )}
              </>
            )}
            {onDeplacer && (
              <View style={styles.deplacer}>
                <Fleche mot="◀" label="Une place à gauche" onPress={() => onDeplacer(choix.id, { pas: -1 })} />
                <Fleche mot="▶" label="Une place à droite" onPress={() => onDeplacer(choix.id, { pas: 1 })} />
                <Fleche
                  mot="▲"
                  label="Rangée du dessus"
                  onPress={() =>
                    choixImpl.rangee > 0
                      ? deplacerVers(choixImpl.rangee - 1, 'haut')
                      : refuser('C’est déjà la rangée du haut.')
                  }
                />
                <Fleche
                  mot="▼"
                  label="Rangée du dessous"
                  onPress={() => deplacerVers(choixImpl.rangee + 1, 'bas')}
                />
              </View>
            )}
            <Presse
              style={styles.retirer}
              onPress={() => {
                onRetirer(choix.id);
                setChoisi(null);
                haptic('leger');
              }}>
              <Text style={styles.retirerTexte}>Retirer cet organe</Text>
            </Presse>
          </View>
        )}

        {impl.horsRail.length > 0 && (
          <View style={styles.horsRail}>
            <Text style={styles.section}>Hors du rail</Text>
            {impl.horsRail.map((d) => (
              <Text key={d.id} style={styles.aide}>
                {nommerOrgane(d)} : plus de place pour lui — ajoutez une rangée.
              </Text>
            ))}
          </View>
        )}

        {/* --------------------------------------- la grille du contrôle */}
        {departs.length > 0 && (
          <>
            <Text style={styles.section}>Le contrôle</Text>
            <View style={styles.grille}>
              {grille.map((g) => (
                <View key={g.id} style={styles.regle} accessible accessibilityLabel={`${g.titre} : ${g.ok === null ? 'à relever' : g.ok ? 'respectée' : 'bloquante'}`}>
                  <View
                    style={[
                      styles.regleRond,
                      { backgroundColor: g.ok === null ? c.surfaceSunken : g.ok ? c.green : c.danger },
                    ]}>
                    {g.ok !== null && (
                      <Svg width={11} height={11} viewBox="0 0 24 24">
                        <Path d={g.ok ? CHECK : CADENAS} fill="#FFFFFF" />
                      </Svg>
                    )}
                  </View>
                  <Text style={[styles.regleTexte, g.ok === null && { color: c.inkFaint }]}>
                    {g.titre}
                    {g.ok === null ? ' — à relever' : ''}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* --------------------------------------------- ce qu'il faut reprendre */}
        {departs.length > 0 && constats.length > 0 && (
          <>
            <Text style={styles.section}>Ce qu’il faut reprendre</Text>
            {constats.map((k) => (
              <View key={k.id} style={styles.constat}>
                <View style={[styles.etiquette, { backgroundColor: c[TEINTE[k.gravite]] as string }]}>
                  <Text style={styles.etiquetteTexte}>{MOT[k.gravite]}</Text>
                </View>
                <Text style={styles.constatTitre}>{k.titre}</Text>
                <Text style={styles.constatDetail}>{k.detail}</Text>
                <Text style={styles.constatRemede}>→ {k.remede}</Text>
              </View>
            ))}
          </>
        )}

        {/* ------------------------------------------- le même, sur le plan */}
        {(onPlacer || onVoir) && (
          <View style={styles.lien} testID="lien-plan-tableau">
            <Text style={styles.lienTitre}>{surLePlan ? 'Sur le plan' : 'Pas encore sur le plan'}</Text>
            <Text style={styles.lienTexte}>
              {surLePlan
                ? `Posé${surLePlan.piece ? ` — ${surLePlan.piece}` : ''} : il s’y dessine tel qu’ici, organe pour organe, au mur comme en 3D.`
                : 'Posez-le au mur : il s’y dessinera tel qu’ici, organe pour organe.'}
            </Text>
            {surLePlan && onVoir ? (
              <Presse style={styles.lienBouton} onPress={() => quitterPuis(onVoir)}>
                <Text style={styles.lienBoutonTexte}>Voir sur le mur</Text>
              </Presse>
            ) : !surLePlan && onPlacer ? (
              <Presse style={styles.lienBouton} onPress={() => quitterPuis(onPlacer)}>
                <Text style={styles.lienBoutonTexte}>Le poser sur le plan</Text>
              </Presse>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SheetShell>
  );

  /** Une rangée pleine se passe ; tout en bas, il en ouvre une. */
  function deplacerVers(r: number, sens: 'bas' | 'haut') {
    if (!choix || !onDeplacer) return;
    const place = placeAuTableau(impl, largeurDe(choix), r, sens);
    if (!place) {
      refuser(sens === 'haut' ? 'Les rangées du dessus sont pleines.' : PLEIN);
      return;
    }
    onDeplacer(choix.id, { rangee: place.rangee }, coffretPour(place));
    setRefus(null);
    setAdapte(place.mot);
    haptic('accroche');
  }
}

/** Le rang d'un différentiel sur le tableau, en le lisant : D1, D2… Tiré du plan, il garde son repère. */
function numeroDuDiff(impl: ReturnType<typeof implanter>, id: string): string {
  const duPlan = impl.modules.find((m) => m.depart.id === id)?.depart.repere;
  if (duPlan) return duPlan;
  const ordre = [...impl.modules]
    .sort((a, b) => a.rangee - b.rangee || a.debut - b.debut)
    .filter((m) => m.depart.organe === 'differentiel')
    .map((m) => m.depart.id);
  const k = ordre.indexOf(id);
  return k >= 0 ? `D${k + 1}` : '';
}

function Puces<T extends string | number>({
  valeurs,
  actuelle,
  mot,
  onChoix,
  alerte,
}: {
  valeurs: readonly T[];
  actuelle: T | undefined;
  mot: (v: T) => string;
  onChoix: (v: T) => void;
  alerte?: (v: T) => boolean;
}) {
  const c = useTheme();
  const styles = getStyles(c);
  return (
    <View style={styles.rangeeBoutons}>
      {valeurs.map((v) => {
        const pris = actuelle === v;
        const faux = alerte?.(v) ?? false;
        return (
          <Presse
            key={String(v)}
            accessibilityLabel={mot(v)}
            accessibilityState={{ selected: pris }}
            style={[styles.choix, pris && { backgroundColor: faux ? c.amber : c.blue }]}
            onPress={() => {
              onChoix(v);
              haptic(faux ? 'alerte' : 'leger');
            }}>
            <Text style={[styles.choixTexte, pris && { color: '#FFFFFF' }, !pris && faux && { color: c.ambreTexte }]}>{mot(v)}</Text>
          </Presse>
        );
      })}
    </View>
  );
}

function Fleche({ mot, label, onPress }: { mot: string; label: string; onPress: () => void }) {
  const styles = getStyles(useTheme());
  return (
    <Presse accessibilityLabel={label} style={styles.fleche} onPress={onPress}>
      <Text style={styles.flecheTexte}>{mot}</Text>
    </Presse>
  );
}

const getStyles = (c: Palette) =>
  StyleSheet.create({
    carte: { backgroundColor: c.bg },
    verdict: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 12,
      borderRadius: radius.pill,
      paddingHorizontal: 14,
      paddingVertical: 9,
    },
    verdictTexte: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700', flex: 1 },
    verdictRegles: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, fontWeight: '600' },
    jauge: { height: 5, borderRadius: 3, backgroundColor: c.surfaceSunken, marginTop: 8, overflow: 'hidden' },
    jaugePleine: { height: 5, borderRadius: 3 },
    // La feuille est bornée en hauteur : c'est le coffret qui cède la place.
    corps: { marginTop: 10, flexGrow: 0, flexShrink: 1 },
    corpsFond: { paddingBottom: 4, gap: 4 },
    coffretReglages: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
    pas: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    pasMot: { color: c.inkSoft, fontSize: 13.5, fontWeight: '600' },
    pasBouton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pasSigne: { color: c.ink, fontSize: 19, fontWeight: '600' },
    pasValeur: { color: c.ink, fontSize: 17, fontWeight: '700', minWidth: 16, textAlign: 'center' },
    segment: { flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.pill, padding: 3 },
    segmentCase: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
    segmentTexte: { color: c.ink, fontSize: 13.5, fontWeight: '700' },
    refus: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: c.surface,
      borderRadius: radius.md,
      padding: 10,
      marginTop: 8,
      borderWidth: 1,
      borderColor: c.danger,
    },
    adapte: { borderColor: c.blue },
    refusTexte: { color: c.ink, fontSize: 13, flex: 1, lineHeight: 18 },
    palette: { marginTop: 6 },
    section: {
      color: c.ink,
      fontSize: 13,
      fontWeight: '600',
      marginTop: 16,
      marginBottom: 6,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    aide: { color: c.inkFaint, fontSize: 12.5, marginTop: 8, marginBottom: 6, lineHeight: 17 },
    rangeeBoutons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    calibre: {
      backgroundColor: c.surface,
      borderRadius: radius.md,
      paddingVertical: 12,
      paddingHorizontal: 16,
      minWidth: 62,
      alignItems: 'center',
    },
    calibreTexte: { color: c.ink, fontSize: 15, fontWeight: '600' },
    tuile: {
      flexGrow: 1,
      flexBasis: '46%',
      borderRadius: radius.md,
      paddingVertical: 11,
      paddingHorizontal: 13,
      backgroundColor: c.surface,
    },
    tuileNom: { color: c.ink, fontSize: 14, fontWeight: '600' },
    tuileNote: { color: c.inkFaint, fontSize: 12, marginTop: 1 },
    reglage: {
      backgroundColor: c.surface,
      borderRadius: radius.md,
      padding: 13,
      marginTop: 10,
      borderWidth: 1.5,
      borderColor: c.blue,
    },
    reglageTete: { gap: 2 },
    reglageNom: { color: c.ink, fontSize: 16, fontWeight: '700' },
    reglageOu: { color: c.inkFaint, fontSize: 12.5 },
    fauteLigne: { fontSize: 12.5, fontWeight: '600', marginTop: 8, lineHeight: 17 },
    choix: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: c.surfaceSunken,
      borderRadius: radius.pill,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },
    choixTexte: { color: c.ink, fontSize: 13, fontWeight: '700' },
    pastilleUsage: { width: 8, height: 8, borderRadius: 4 },
    deplacer: { flexDirection: 'row', gap: 8, marginTop: 14 },
    fleche: {
      width: 44,
      height: 38,
      borderRadius: 12,
      backgroundColor: c.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flecheTexte: { color: c.ink, fontSize: 14, fontWeight: '700' },
    retirer: { marginTop: 14, alignItems: 'center' },
    retirerTexte: { color: c.dangerTexte, fontSize: 13.5, fontWeight: '700' },
    horsRail: { marginTop: 4 },
    grille: { backgroundColor: c.surface, borderRadius: radius.md, padding: 12, gap: 9 },
    regle: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    regleRond: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    regleTexte: { color: c.ink, fontSize: 13.5, flex: 1 },
    constat: {
      backgroundColor: c.surface,
      borderRadius: radius.md,
      padding: 12,
      marginBottom: 8,
    },
    etiquette: {
      alignSelf: 'flex-start',
      borderRadius: radius.pill,
      paddingHorizontal: 9,
      paddingVertical: 3,
      marginBottom: 7,
    },
    etiquetteTexte: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
    constatTitre: { color: c.ink, fontSize: 14.5, fontWeight: '700' },
    constatDetail: { color: c.inkSoft, fontSize: 13, marginTop: 3, lineHeight: 18 },
    constatRemede: { color: c.bleuTexte, fontSize: 13, marginTop: 6, fontWeight: '600' },
    lien: {
      marginTop: 14,
      backgroundColor: c.blueSoft,
      borderRadius: radius.md,
      padding: 13,
      gap: 4,
    },
    lienTitre: { color: c.ink, fontSize: 14.5, fontWeight: '700' },
    lienTexte: { color: c.inkSoft, fontSize: 13, lineHeight: 18 },
    lienBouton: {
      alignSelf: 'flex-start',
      marginTop: 8,
      backgroundColor: c.blue,
      borderRadius: radius.pill,
      paddingHorizontal: 16,
      paddingVertical: 9,
    },
    lienBoutonTexte: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
    voirFini: { marginTop: 10, marginBottom: 4 },
    viderLigne: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 8 },
    projete: {
      marginTop: 10,
      padding: 12,
      borderRadius: 12,
      backgroundColor: c.surfaceSunken,
      borderWidth: 1,
      borderColor: c.amber,
    },
    projeteTitre: { color: c.ink, fontSize: 14, fontWeight: '800' },
    projeteTexte: { color: c.inkSoft, fontSize: 12.5, lineHeight: 17, marginTop: 3 },
    projeteBoutons: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8 },
    projeteLien: { color: c.bleuTexte, fontSize: 13.5, fontWeight: '700' },
    viderTexte: { fontSize: 13, fontWeight: '600', color: c.inkSoft },
  });
