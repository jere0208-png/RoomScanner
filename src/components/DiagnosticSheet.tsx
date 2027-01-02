/**
 * Le bandeau de conformité — ce que le plan a de travers, rangé par pièce.
 *
 * Il vivait dans `ResultScreen`, au milieu de deux mille autres lignes, et
 * listait tout à plat. Deux défauts, un par dimension :
 *
 * - à plat, une installation complète produit trente lignes qu'on relit du
 *   début à chaque passage pour savoir ce qui reste. Or on ne corrige pas un
 *   plan constat par constat : on prend une pièce, on la fait, on passe à la
 *   suivante. Le bandeau suit maintenant ce geste — un volet par pièce,
 *   ouvert d'office s'il porte une alerte, replié s'il ne porte que des
 *   remarques ;
 * - dans l'écran de résultat, personne ne pouvait le lire sans faire défiler
 *   deux mille lignes. Il a désormais son fichier, et ses styles avec lui.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from './Texte';
import Svg, { Circle, Path } from 'react-native-svg';
import { EnTeteTirable, SheetShell } from './Sheet';
import { titreDeFenetre } from './EnTeteFenetre';
import { nomDuNiveau } from '../geometry/floorplan';
import { SOLAIRES } from '../ui/solaires';
import { radius, themedStyles, useTheme, type Palette } from '../theme';
import { haptic } from '../ui/haptic';
import type { ElecFix } from '../geometry/nfc15100';
import type { Reparation } from '../store/reparer';
import { Bouton } from './Bouton';
import { Presse } from './Presse';

/** Un constat du diagnostic, d'où qu'il vienne — géométrie ou électricité. */
export interface Constat {
  key: string;
  message: string;
  hint: string;
  severity: string;
  /** Une alerte qui demande de POSER, pas de corriger (voir `estUnManque`). */
  manque?: boolean;
  wallId?: string;
  roomId?: string;
  /** Le meuble visé, quand le constat parle d'un meuble. */
  objectId?: string;
  /** L'autre, quand deux meubles ou deux murs se gênent. */
  autreId?: string;
  /** La porte ou la fenêtre visée. */
  openingId?: string;
  /** L'appareil visé, quand le constat parle d'un appareil. */
  fixtureId?: string;
  ceilingId?: string;
  /** De quoi on parle, sans lire la phrase : choisit l'icône de la ligne. */
  code?: string;
  /** Le geste qui règle le constat, quand il existe : un bouton le porte. */
  fix?: ElecFix | Reparation;
}

/**
 * L'icône d'un constat : la silhouette Solar de son sujet.
 *
 * La liste était du texte nu — trente lignes grises qu'on relisait du début
 * pour retrouver « le tableau ». L'œil trie par DESSIN avant de lire : une
 * prise, une règle, un plafond, et l'on saute directement à ce qu'on
 * cherche.
 */
const ICONE_DU_CODE: Record<string, string> = {
  socles: SOLAIRES.elec,
  surPlan: SOLAIRES.elec,
  specialises: SOLAIRES.elec,
  chute: SOLAIRES.elec,
  circuits: SOLAIRES.elec,
  cuisson: SOLAIRES.elec,
  rj45: SOLAIRES.appareil,
  hauteur: SOLAIRES.ruler,
  alignement: SOLAIRES.ruler,
  tableau: SOLAIRES.schema,
  eclairage: SOLAIRES.plafond,
  daaf: SOLAIRES.plafond,
  volumes: SOLAIRES.surface,
  pose: SOLAIRES.crayon,
  porte: SOLAIRES.ouvertures,
  meuble: SOLAIRES.meubles,
};

/**
 * LE PLUS GRAVE D'ABORD — peaufinage ÉLECTRICITÉ : les pièces venaient dans
 * l'ordre du plan, et dans une pièce les conseils précédaient parfois un
 * défaut bloquant. Les pièces qui ont le plus à corriger passent en tête ;
 * dans chacune, les alertes avant les conseils, et ce qui se règle d'un
 * appui avant le reste. À égalité, l'ordre du plan est gardé.
 */
/** Sous le nom de sa pièce, un constat ne le répète pas : « 9 socles, soit 2 circuits ». */
export function sansLaPiece(message: string, piece: string): string {
  const tete = `${piece} : `;
  if (!message.startsWith(tete)) return message;
  const reste = message.slice(tete.length);
  return reste.charAt(0).toUpperCase() + reste.slice(1);
}

/** Une erreur : ni un manque, ni une remarque. */
const estFaux = (l: Constat) => l.severity === 'alerte' && !l.manque;

export function ordonnerLesConstats<G extends { alertes: number; lignes: Constat[] }>(groupes: G[]): G[] {
  const rang = (l: Constat) => (estFaux(l) ? 0 : l.severity === 'alerte' ? 2 : 4) + (l.fix ? 0 : 1);
  const fautes = (g: G) => g.lignes.filter(estFaux).length;
  return groupes
    .map((g, i) => ({ g: { ...g, lignes: g.lignes.map((l, k) => ({ l, k })).sort((a, b) => rang(a.l) - rang(b.l) || a.k - b.k).map((x) => x.l) }, i }))
    .sort((a, b) => fautes(b.g) - fautes(a.g) || b.g.alertes - a.g.alertes || a.i - b.i)
    .map((x) => x.g);
}

/** Y a-t-il quelque chose à aller voir sur le plan ? */
const meneQuelquePart = (i: Constat): boolean => !!(i.wallId || i.objectId || i.openingId || i.fixtureId || i.ceilingId || i.roomId);

export interface DiagnosticSheetProps {
  visible: boolean;
  onClose: () => void;
  /*
    SUR QUOI CE CONTRÔLE PORTE-T-IL ?

    Il ne regarde que le NIVEAU AFFICHÉ — et c'est le bon choix : un constat
    qu'on ne peut pas voir est un constat qu'on ne peut pas corriger. Mais
    rien ne le disait, et l'électricien au rez-de-chaussée lisait « Rien de
    bloquant » avant de livrer un dossier dont l'étage comptait cinq
    manques. Un verdict partiel qui se présente comme un verdict complet est
    pire que pas de verdict : il donne une confiance qu'il ne peut pas
    tenir.
  */
  niveau?: number;
  /** Vrai dès que le dossier a plus d'un niveau : sinon, la précision
   *  serait du bruit. */
  plusieursNiveaux?: boolean;
  issues: Constat[];
  /** Pour nommer les volets : l'identifiant seul ne dit rien à personne. */
  rooms: { id: string; name?: string }[];
  onGoToIssue: (issue: Constat) => void;
  /** Applique le geste que le constat porte : pose, remise à hauteur. */
  onFix?: (issue: Constat) => void;
  /** Ce que le dernier bouton vient de faire, et de quoi le défaire sans quitter la feuille. */
  fait?: string | null;
  onAnnuler?: () => void;
  /** Pose d'un coup tout ce qui manque (vote 60). Absent : rien ne se pose seul, et le bouton ne se montre pas. */
  onToutPoser?: () => void;
}

/** Le même geste, le même nom ici et dans « … ». */
export const TOUT_POSER = 'Tout poser automatiquement';

/*
  LES POINTS À CORRIGER, VERSION LUDIQUE — relevé du patron : « revois de
  façon plus ludique et moderne l'affichage des points à corriger ».

  La liste disait ce qui manquait ; elle ne disait pas qu'on AVANÇAIT. Elle
  le dit maintenant :
    — une JAUGE en tête, qui se remplit à chaque point réglé pendant que la
      feuille est ouverte (« 2 corrigés »), et un bravo quand tout est fait ;
    — des FILTRES : tout, à corriger, à compléter, à vérifier, chacun son compte ;
    — des CARTES : la pièce et la gravité en étiquette, le sujet en dessin,
      la phrase, et le geste qui règle le constat en bouton bleu.
  Ce qui ne change pas : un appui sur la carte emmène voir l'élément sur le
  plan ; le bouton qui corrige ne navigue pas.
*/
type Sorte = 'alerte' | 'manque' | 'info';
type Filtre = 'tout' | Sorte;
const sorteDe = (i: Constat): Sorte => (i.severity !== 'alerte' ? 'info' : i.manque ? 'manque' : 'alerte');
const MOT: Record<Sorte, string> = { alerte: 'À corriger', manque: 'À compléter', info: 'À vérifier' };

export function DiagnosticSheet({
  visible,
  niveau = 0,
  plusieursNiveaux = false,
  onClose,
  issues,
  rooms,
  onGoToIssue,
  onFix,
  fait: dernier,
  onAnnuler,
  onToutPoser,
}: DiagnosticSheetProps) {
  const c = useTheme();
  const styles = getStyles(c);
  const alertes = useMemo(() => issues.filter((i) => i.severity === 'alerte').length, [issues]);
  const infos = issues.length - alertes;
  const manques = useMemo(() => issues.filter((i) => sorteDe(i) === 'manque').length, [issues]);
  const fautes = alertes - manques;
  const toutPoser = manques > 0 ? onToutPoser : undefined;

  /*
    CE QU'ON A CORRIGÉ DEPUIS L'OUVERTURE. Le compte de départ se prend à
    chaque ouverture ; il ne fait que monter si un nouveau défaut apparaît.
  */
  const depart = useRef(alertes);
  const avecFautes = useRef(fautes > 0);
  const etaitVisible = useRef(false);
  if (visible && !etaitVisible.current) {
    depart.current = alertes;
    avecFautes.current = fautes > 0;
  }
  etaitVisible.current = visible;
  if (alertes > depart.current) depart.current = alertes;
  const corriges = Math.max(0, depart.current - alertes);
  const avance = depart.current > 0 ? corriges / depart.current : 1;
  const bravo = corriges > 0 && alertes === 0;
  useEffect(() => {
    if (bravo) haptic('succes');
  }, [bravo]);

  const [choisi, setFiltre] = useState<Filtre>('tout');
  // Le dernier constat d'une sorte corrigé, son filtre s'en va : on revoit tout.
  const comptes: Record<Sorte, number> = { alerte: fautes, manque: manques, info: infos };
  const sortes = (['alerte', 'manque', 'info'] as Sorte[]).filter((s) => comptes[s] > 0);
  const filtre: Filtre = choisi !== 'tout' && comptes[choisi] === 0 ? 'tout' : choisi;
  const visibles = useMemo(
    () => (filtre === 'tout' ? issues : issues.filter((i) => sorteDe(i) === filtre)),
    [issues, filtre],
  );

  const nomDe = useMemo(() => new Map(rooms.map((r) => [r.id, r.name || 'Pièce'])), [rooms]);
  const groupes = useMemo(() => {
    const ordre: string[] = [];
    const par = new Map<string, Constat[]>();
    for (const i of visibles) {
      const cle = i.roomId ?? '—';
      if (!par.has(cle)) {
        par.set(cle, []);
        ordre.push(cle);
      }
      par.get(cle)!.push(i);
    }
    return ordonnerLesConstats(
      ordre.map((cle) => {
        const lignes = par.get(cle)!;
        return {
          cle,
          // Les constats qui ne visent aucune pièce parlent du plan lui-même.
          titre: cle === '—' ? 'Plan' : nomDe.get(cle) ?? 'Pièce',
          lignes,
          alertes: lignes.filter((l) => l.severity === 'alerte').length,
          fautes: lignes.filter(estFaux).length,
        };
      }),
    );
  }, [visibles, nomDe]);

  /** Volets refermés à la main : le reste suit la règle par défaut. */
  const [replies, setReplies] = useState<Record<string, boolean>>({});
  const ouvert = (g: { cle: string; alertes: number }) =>
    replies[g.cle] === undefined ? g.alertes > 0 || filtre === 'info' : !replies[g.cle];

  const teinteJauge = fautes > 0 ? c.danger : manques > 0 ? c.blue : c.green;
  // « Corrigé » supposerait une faute : ce qui manquait se complète.
  const fait = avecFautes.current ? 'corrigé' : 'complété';
  const R = 26;
  const TOUR = 2 * Math.PI * R;

  const titre =
    issues.length === 0 || bravo
      ? 'Tout est bon !'
      : fautes > 0
        ? `${fautes} à corriger`
        : manques > 0
          ? `${manques} à compléter`
        : 'Rien de bloquant';
  const sousTitre =
    issues.length === 0
      ? 'Le plan ne présente aucune anomalie détectable.'
      : bravo
        ? `Bravo : ${corriges} point${corriges > 1 ? 's' : ''} ${fait}${corriges > 1 ? 's' : ''}, plus rien ne bloque.`
        : corriges > 0
          ? `${corriges} ${fait}${corriges > 1 ? 's' : ''} · encore ${alertes}, vous y êtes presque.`
          : alertes > 0
            ? issues.some((i) => i.fix)
              ? 'La baguette règle un point d’un appui ; une carte vous emmène le voir.'
              : 'Touchez une carte pour aller voir l’élément sur le plan.'
            : // « RIEN D'OBLIGATOIRE » TROP AFFIRMATIF — relevé « electricien » :
              // une remarque est ce que le plan ne sait pas trancher (les
              // volumes d'une salle d'eau, un plan de travail non relevé) ;
              // c'est sur place qu'on le décide, pas ici.
              `${infos} point${infos > 1 ? 's' : ''} à vérifier sur place.`;

  return (
    <SheetShell defile={false} visible={visible} onClose={onClose} styleFeuille={styles.feuille}>
      <EnTeteTirable style={styles.head}>
        {/* La jauge : ce qui est fait, sur ce qu'il y avait à faire. */}
        <View style={styles.jauge} testID="jauge-controle">
          <Svg width={64} height={64} viewBox="0 0 64 64">
            <Circle cx={32} cy={32} r={R} stroke={c.line} strokeWidth={7} fill="none" />
            <Circle
              cx={32}
              cy={32}
              r={R}
              stroke={teinteJauge}
              strokeWidth={7}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${TOUR} ${TOUR}`}
              strokeDashoffset={TOUR * (1 - (alertes > 0 ? Math.max(0.04, avance) : 1))}
              transform="rotate(-90 32 32)"
            />
          </Svg>
          <View style={styles.jaugeCoeur} pointerEvents="none">
            {alertes > 0 ? (
              <Text style={[styles.jaugeChiffre, { color: fautes > 0 ? c.dangerTexte : c.bleuTexte }]}>{fautes || manques}</Text>
            ) : (
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Path d={SOLAIRES.coche} fill="none" stroke={c.green} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            )}
          </View>
        </View>
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>{titre}</Text>
          <Text style={styles.sub}>{sousTitre}</Text>
          {plusieursNiveaux && (
            <Text style={styles.portee}>
              {`Ce contrôle porte sur le niveau affiché — ${nomDuNiveau(
                niveau,
              )}. Changez de niveau pour vérifier les autres.`}
            </Text>
          )}
        </View>
      </EnTeteTirable>

      {/*
        LA CARTE S'EN VA AVEC SON DÉFAUT : sans cette ligne, rien ne disait ce
        qui venait de changer, ni comment le reprendre — iOS n'affiche pas un
        message par-dessus une feuille.
      */}
      {!!dernier && onAnnuler && (
        <View style={styles.fait} accessibilityLiveRegion="polite">
          <Text style={styles.faitMot}>{dernier}</Text>
          <Presse accessibilityRole="button" accessibilityLabel="Annuler" hitSlop={10} onPress={onAnnuler}>
            <Text style={styles.faitAnnuler}>Annuler</Text>
          </Presse>
        </View>
      )}

      {/* LE GESTE QUI FAIT TOUT, EN TÊTE — vote 60 : il dormait dans « … » pendant qu'on posait huit appareils un par un. */}
      {toutPoser && <Bouton label={TOUT_POSER} style={styles.toutPoser} onPress={toutPoser} />}

      {/* Les filtres : on regarde d'abord ce qui bloque. D'une seule sorte, il n'y a rien à trier. */}
      {sortes.length > 1 && (
        <View style={styles.filtres}>
          {(
            [
              ['tout', 'Tout', issues.length],
              ...sortes.map((s) => [s, MOT[s], comptes[s]]),
            ] as [Filtre, string, number][]
          ).map(([cle, mot, n]) => {
            const pris = filtre === cle;
            const libelle = `${mot} · ${n}`;
            const plein = cle === 'alerte' ? c.danger : cle === 'manque' ? c.blue : null;
            return (
              <Presse
                key={cle}
                accessibilityRole="button"
                accessibilityLabel={libelle}
                accessibilityState={{ selected: pris }}
                style={[styles.filtre, pris && styles.filtrePris]}
                onPress={() => {
                  haptic('leger');
                  setFiltre(cle);
                }}>
                <Text style={[styles.filtreMot, pris && styles.filtreMotPris]}>{mot}</Text>
                <View
                  style={[
                    styles.filtreCompte,
                    pris && styles.filtreComptePris,
                    !pris && plein && { backgroundColor: plein },
                  ]}>
                  <Text
                    style={[
                      styles.filtreCompteTexte,
                      // Sur du blanc, en sombre aussi : `bleuTexte`, clair, n'y tenait que 2,2.
                      (pris || plein) && { color: pris ? c.blue : '#FFFFFF' },
                    ]}>
                    {n}
                  </Text>
                </View>
              </Presse>
            );
          })}
        </View>
      )}

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollFond}>
        {issues.length === 0 || (bravo && infos === 0) ? (
          <View style={styles.fete}>
            <View style={styles.feteRond}>
              <Svg width={44} height={44} viewBox="0 0 24 24">
                <Path d={SOLAIRES.coche} fill="none" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
            {/* Quelques éclats autour du rond : la fête, sans confettis. */}
            {[
              [-58, -26, c.blue],
              [56, -30, c.amber],
              [-46, 30, c.green],
              [52, 24, c.danger],
            ].map(([x, y, teinte], k) => (
              <View
                key={k}
                pointerEvents="none"
                style={[styles.eclat, { backgroundColor: teinte as string, transform: [{ translateX: x as number }, { translateY: y as number }] }]}
              />
            ))}
            <Text style={styles.feteMot}>Plan au propre</Text>
          </View>
        ) : null}
        {groupes.map((g) => {
          const deplie = ouvert(g);
          return (
            <View key={g.cle}>
              <Presse
                style={styles.groupe}
                // « Séjour 3 › » ne disait ni ce qu'on compte, ni que ça se déplie.
                accessibilityLabel={`${g.titre}, ${g.lignes.length} point${g.lignes.length > 1 ? 's' : ''}`}
                accessibilityState={{ expanded: deplie }}
                onPress={() => {
                  haptic('leger');
                  setReplies((r) => ({ ...r, [g.cle]: deplie }));
                }}>
                <View style={[styles.groupePoint, { backgroundColor: g.fautes > 0 ? c.danger : g.alertes > 0 ? c.blue : c.amber }]} />
                <Text style={styles.groupeNom}>{g.titre}</Text>
                {/* Le rouge ne compte que les erreurs ; le reste de la pièce a sa puce. */}
                {g.fautes > 0 && (
                  <View style={[styles.puce, styles.puceKo]}>
                    <Text style={[styles.puceText, styles.puceTextKo]}>{g.fautes}</Text>
                  </View>
                )}
                {g.lignes.length > g.fautes && (
                  <View style={[styles.puce, g.alertes > g.fautes && styles.puceManque]}>
                    <Text style={[styles.puceText, g.alertes > g.fautes && styles.puceTextKo]}>{g.lignes.length - g.fautes}</Text>
                  </View>
                )}
                <Text style={[styles.chevronGroupe, deplie && styles.chevronOuvert]}>›</Text>
              </Presse>
              {deplie &&
                g.lignes.map((issue) => {
                  const sorte = sorteDe(issue);
                  const teinte = sorte === 'alerte' ? c.danger : sorte === 'manque' ? c.blue : c.amber;
                  return (
                    <Presse
                      key={issue.key}
                      accessibilityLabel={`${MOT[sorte]} : ${issue.message}`}
                      accessibilityHint={issue.hint}
                      /* Un bouton dans un bouton : VoiceOver n'atteint pas celui du dedans.
                         « Corriger » se propose donc au balayage vertical, comme dans Mail. */
                      accessibilityActions={issue.fix && onFix ? [{ name: 'corriger', label: issue.fix.label }] : undefined}
                      onAccessibilityAction={(e) => {
                        if (e.nativeEvent.actionName === 'corriger') onFix?.(issue);
                      }}
                      style={styles.carte}
                      // Un constat qui ne vise rien (« aucun tableau ») fermait la feuille sur un plan muet.
                      disabled={!meneQuelquePart(issue)}
                      onPress={() => onGoToIssue(issue)}>
                      <View style={[styles.tuile, { backgroundColor: `${teinte}1F` }]}>
                        <Svg width={18} height={18} viewBox="0 0 24 24">
                          <Path d={ICONE_DU_CODE[issue.code ?? ''] ?? SOLAIRES.murs} fill={teinte} fillRule="evenodd" />
                        </Svg>
                      </View>
                      <View style={styles.texts}>
                        <View style={[styles.etiquette, { backgroundColor: `${teinte}14` /* À 1F, le mot tombait à 4,3:1 en sombre. */ }]}>
                          <Text style={[styles.etiquetteMot, { color: sorte === 'alerte' ? c.dangerTexte : sorte === 'manque' ? c.bleuTexte : c.ink }]}>
                            {MOT[sorte]}
                          </Text>
                        </View>
                        <Text style={styles.message}>{sansLaPiece(issue.message, g.titre)}</Text>
                        <Text style={styles.hint}>
                          {issue.hint}
                        </Text>
                        {/*
                          LE GESTE QUI RÈGLE LE CONSTAT, sur la carte même. Un
                          appui, la carte s'en va, et la jauge avance.
                        */}
                        {issue.fix && onFix && (
                          <Presse
                            accessibilityLabel={issue.fix.label}
                            // Un seul bouton plein par feuille : celui du haut.
                            style={[styles.corriger, toutPoser && { backgroundColor: c.blueSoft }]}
                            onPress={() => {
                              haptic('succes');
                              onFix(issue);
                            }}>
                            <Svg width={14} height={14} viewBox="0 0 24 24">
                              <Path d={SOLAIRES.baguette} fill={toutPoser ? c.bleuTexte : '#FFFFFF'} fillRule="evenodd" />
                            </Svg>
                            <Text style={[styles.corrigerTexte, toutPoser && { color: c.bleuTexte }]}>{issue.fix.label}</Text>
                          </Presse>
                        )}
                      </View>
                      {meneQuelquePart(issue) && (
                        <View style={styles.voir}>
                          <Text style={styles.chevron}>›</Text>
                        </View>
                      )}
                    </Presse>
                  );
                })}
            </View>
          );
        })}
      </ScrollView>
    </SheetShell>
  );
}

const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 48 },
    // L'anneau, dessiné à deux points du bord de son carré, s'aligne sur la marge.
    jauge: { width: 64, height: 64, marginLeft: -2, alignItems: 'center', justifyContent: 'center' },
    jaugeCoeur: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
    jaugeChiffre: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
    /* Le titre à la hauteur de la croix, comme dans toutes les fenêtres. */
    titles: { flex: 1, alignSelf: 'flex-start' },
    // La réserve de la croix est sur la rangée (`head`).
    title: { ...titreDeFenetre(c), paddingRight: 0 },
    /* La portée : dite en plus petit que le reste, mais dite. */
    portee: { color: c.bleuTexte, fontSize: 11.5, lineHeight: 16, marginTop: 4 },
    sub: { color: c.inkSoft, fontSize: 12.5, lineHeight: 17, marginTop: 3 },
    // Erreurs, manques et remarques ensemble : quatre filtres, sur deux lignes.
    filtres: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    filtre: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 34,
      paddingLeft: 12,
      paddingRight: 6,
      borderRadius: radius.pill,
      backgroundColor: c.surfaceSunken,
    },
    filtrePris: { backgroundColor: c.blue },
    filtreMot: { color: c.ink, fontSize: 13, fontWeight: '700' },
    filtreMotPris: { color: '#FFFFFF' },
    filtreCompte: {
      minWidth: 22,
      height: 22,
      paddingHorizontal: 6,
      borderRadius: 11,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filtreComptePris: { backgroundColor: '#FFFFFF' },
    filtreCompteTexte: { color: c.inkSoft, fontSize: 12, fontWeight: '800' },
    toutPoser: { marginTop: 14 },
    fait: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginTop: 14,
      paddingHorizontal: 14,
      minHeight: 44,
      borderRadius: 14,
      backgroundColor: c.surfaceSunken,
    },
    faitMot: { flex: 1, color: c.ink, fontSize: 13.5, fontWeight: '600' },
    faitAnnuler: { color: c.bleuTexte, fontSize: 14, fontWeight: '700' },
    scroll: { maxHeight: 434, marginTop: 6 },
    /* La marge du bas est dans ce qui défile : rien ne s'arrête net avant le bord. */
    feuille: { paddingBottom: 0 },
    scrollFond: { paddingBottom: 34 },
    fete: { alignItems: 'center', justifyContent: 'center', paddingVertical: 26 },
    feteRond: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: c.green,
      alignItems: 'center',
      justifyContent: 'center',
    },
    eclat: { position: 'absolute', top: 60, width: 9, height: 9, borderRadius: 4.5 },
    feteMot: { color: c.inkSoft, fontSize: 13, fontWeight: '700', marginTop: 12 },
    // Le volet d'une pièce : un point de couleur, son nom, son compte.
    groupe: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 16,
      paddingBottom: 4,
      paddingHorizontal: 2,
    },
    groupePoint: { width: 8, height: 8, borderRadius: 4 },
    groupeNom: { flex: 1, color: c.ink, fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
    puce: {
      minWidth: 22,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: radius.pill,
      backgroundColor: c.surfaceSunken,
      alignItems: 'center',
    },
    puceKo: { backgroundColor: c.danger },
    puceManque: { backgroundColor: c.blue },
    puceText: { color: c.inkSoft, fontSize: 11, fontWeight: '700' },
    puceTextKo: { color: '#FFFFFF' },
    chevronGroupe: { color: c.inkFaint, fontSize: 19, fontWeight: '700', minWidth: 14, textAlign: 'center' },
    chevronOuvert: { transform: [{ rotate: '90deg' }] },
    carte: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.line,
      padding: 12,
      marginTop: 8,
      shadowColor: '#000000',
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
    },
    /* Le sujet du constat, en dessin : l'œil trie avant de lire. */
    tuile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    etiquette: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, marginBottom: 4 },
    etiquetteMot: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
    /* Le bouton qui règle le constat : bleu franc, baguette, sur la carte. */
    corriger: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      marginTop: 10,
      height: 32,
      paddingHorizontal: 13,
      borderRadius: radius.pill,
      backgroundColor: c.blue,
    },
    corrigerTexte: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
    texts: { flex: 1 },
    message: { color: c.ink, fontSize: 14.5, fontWeight: '700', lineHeight: 19 },
    hint: { color: c.inkFaint, fontSize: 12, lineHeight: 16, marginTop: 3 },
    voir: { alignSelf: 'center' },
    chevron: { color: c.inkFaint, fontSize: 22, fontWeight: '600', marginTop: -3 },
  }),
);
