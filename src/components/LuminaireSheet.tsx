/**
 * RÉGLER UN LUMINAIRE — demande du patron (31/12/2026) : « tout doit être
 * personnalisable ». Le modèle, sa finition, sa taille, sa hauteur, son blanc,
 * son intensité ; et, d'un appui, la même chose pour toute la ligne.
 *
 * Chaque appui s'applique aussitôt au plan. On ne montre que ce qui se règle :
 * un spot encastré n'a pas de hauteur, un seul coloris ne se choisit pas.
 */
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Texte';
import {
  bornes,
  luminaireDe,
  modeleDe,
  modelesPour,
  TEINTE_DU_BLANC,
  type Blanc,
  type Contexte,
  type Luminaire,
  type LuminaireComplet,
  type PointDeLumiere,
} from '../geometry/luminaires';
import { pieceDuCote } from '../geometry/electrical';
import { contexteDuPoint } from '../geometry/lumieres';
import { useScanStore } from '../store/scanStore';
import { PLAFOND_BARRE, radius, themedStyles, useTheme, type Palette } from '../theme';
import { haptic } from '../ui/haptic';
import { BoutonRond } from './BoutonRond';
import { EnTeteFenetre } from './EnTeteFenetre';
import { fondDeCarte } from './PetiteFeuille';
import { Presse } from './Presse';
import { SheetShell } from './Sheet';
import { VignetteLuminaire } from './VignetteLuminaire';

/**
 * LE LUMINAIRE DU PLAN, trouvé à son identifiant — au plafond ou au mur. Ses
 * pareils : sa ligne, sinon les mêmes de sa pièce.
 */
export function LuminaireDuPlan({ id, ligne = false, onClose }: { id: string | null; /** Toute la ligne a été touchée. */ ligne?: boolean; onClose: () => void }) {
  const ceiling = useScanStore((x) => x.ceiling);
  const fixtures = useScanStore((x) => x.fixtures);
  const walls = useScanStore((x) => x.walls);
  const rooms = useScanStore((x) => x.rooms);
  const objects = useScanStore((x) => x.objects);
  const vu = useMemo(() => {
    if (!id) return null;
    const cl = ceiling.find((x) => x.id === id);
    if (cl) {
      const siens = new Set(rooms.find((r) => r.id === cl.roomId)?.wallIds ?? []);
      const haut = walls.reduce((m, w) => (siens.has(w.id) ? Math.max(m, w.height) : m), 0);
      const lire = (x: typeof cl): PointARegler => ({ id: x.id, point: x.kind as PointDeLumiere, luminaire: x.luminaire, contexte: contexteDuPoint(x.roomId, haut, rooms, x.at, objects) });
      const cible = lire(cl);
      const sien = luminaireDe(cible.luminaire, cible.point, cible.contexte).modele;
      const enLigne = ceiling.filter((x) => cl.row && x.row === cl.row && x.kind === cl.kind).map(lire);
      const memes = ceiling
        .filter((x) => x.roomId === cl.roomId && x.kind === cl.kind)
        .map(lire)
        .filter((x) => luminaireDe(x.luminaire, x.point, x.contexte).modele === sien);
      const deLaLigne = enLigne.length > 1;
      return { cible, pareils: deLaLigne ? enLigne : memes, mot: deLaLigne ? 'Toute la ligne' : `Les ${memes.length} pareils`, piece: rooms.find((r) => r.id === cl.roomId)?.name ?? '' };
    }
    const f = fixtures.find((x) => x.id === id && x.kind === 'applique');
    if (!f) return null;
    const pieceDe = (x: typeof f) => {
      const w = walls.find((y) => y.id === x.wallId);
      return { piece: w ? pieceDuCote(w, x.side, walls, rooms) : null, haut: w?.height ?? 0 };
    };
    const ici = pieceDe(f).piece;
    const memes = fixtures
      .filter((x) => x.kind === 'applique' && (x.id === f.id || (!!ici && pieceDe(x).piece === ici)))
      .map((x): PointARegler => ({ id: x.id, point: 'mural', luminaire: x.luminaire, contexte: contexteDuPoint(pieceDe(x).piece, pieceDe(x).haut, rooms) }));
    return { cible: memes.find((x) => x.id === f.id)!, pareils: memes, mot: `Les ${memes.length} appliques`, piece: rooms.find((r) => r.id === ici)?.name ?? '' };
  }, [id, ceiling, fixtures, walls, rooms, objects]);
  return (
    <LuminaireSheet
      cible={vu?.cible ?? null}
      pareils={vu?.pareils ?? []}
      motPareils={vu?.mot ?? ''}
      tous={ligne}
      piece={vu?.piece ?? ''}
      onRegler={useScanStore.getState().reglerLuminaires}
      onClose={onClose}
    />
  );
}

/** Un point du plan, et ce que sa pièce en dit. */
export interface PointARegler {
  id: string;
  point: PointDeLumiere;
  luminaire?: Luminaire;
  contexte: Contexte;
}

const BLANCS: { k: Blanc; nom: string }[] = [
  { k: 2700, nom: 'Chaud' },
  { k: 3000, nom: 'Doux' },
  { k: 4000, nom: 'Neutre' },
];
const FORCES = [0.25, 0.5, 0.75, 1];
const PAS = 0.05;
const auPas = (v: number) => Math.round(v / PAS) * PAS;
const net = (v: number) => Math.round(v * 100) / 100;
const metres = (v: number) => (v < 1 ? `${Math.round(v * 100)} cm` : `${v.toFixed(2).replace('.', ',')} m`);

export function LuminaireSheet({
  cible,
  pareils,
  motPareils,
  tous,
  piece,
  onRegler,
  onClose,
}: {
  /** Le luminaire touché ; `null` : la feuille est fermée. */
  cible: PointARegler | null;
  /** Ceux de sa ligne, ou les mêmes de la pièce, lui compris. */
  pareils: PointARegler[];
  /** « Toute la ligne », « Les 4 pareils ». */
  motPareils: string;
  /** On a touché la ligne entière : elle se règle d'un bloc. */
  tous: boolean;
  piece: string;
  onRegler: (reglages: Record<string, Luminaire>, cle?: string) => void;
  onClose: () => void;
}) {
  const c = useTheme();
  const s = getStyles(c);
  const { height } = useWindowDimensions();
  const [ensemble, setEnsemble] = useState<{ id: string; oui: boolean } | null>(null);
  const [garde, setGarde] = useState(cible);
  const bande = useRef<ScrollView>(null);
  // La feuille descend avec ce qu'elle montrait.
  if (cible && cible !== garde) setGarde(cible);
  const p = cible ?? garde;
  const l = useMemo(() => (p ? luminaireDe(p.luminaire, p.point, p.contexte) : null), [p]);
  if (!p || !l) return null;
  const m = modeleDe(l.modele)!;
  const humide = p.contexte.usage === 'sdb' || p.contexte.usage === 'exterieur';
  const modeles = modelesPour(p.point, humide);
  const b = bornes(m, p.contexte.hauteur, l.taille);
  const groupe = pareils.length > 1;
  const enBloc = groupe && (ensemble?.id === p.id ? ensemble.oui : tous);

  /** `change` : ce qu'on touche. Le reste garde ce que chacun avait. */
  const regler = (change: Partial<Luminaire>, cle?: string, pour = enBloc) => {
    haptic('leger');
    const lot = pour ? pareils : [p];
    onRegler(
      Object.fromEntries(
        lot.map((x) => {
          const sien = luminaireDe(x.luminaire, x.point, x.contexte);
          const suite: Luminaire = { ...sien, ...change };
          const neuf: Luminaire = luminaireDe(suite, x.point, x.contexte);
          // Ni sa forme ni sa couleur : elle suit toujours l'ambiance de la pièce.
          const accord = x.luminaire ? x.luminaire.accord : '';
          return [x.id, accord === undefined || 'modele' in change || 'finition' in change ? neuf : { ...neuf, accord }];
        }),
      ),
      cle,
    );
  };
  const choisirModele = (id: string) => {
    const neuf = modeleDe(id)!;
    // Sa taille et sa hauteur à lui : un globe n'a pas la taille d'une barre.
    regler({ modele: id, taille: undefined, descente: undefined, finition: neuf.finitions.some((f) => f.id === l.finition) ? l.finition : undefined });
  };
  const compteur = (nom: string, valeur: string, v: number, borne: { min: number; max: number }, moins: string, plus: string, ecrire: (v: number) => void, sens = 1) => {
    const aller = (d: number) => {
      const n = net(Math.max(borne.min, Math.min(borne.max, auPas(v + d * PAS * sens))));
      if (n !== net(v)) ecrire(n);
      else haptic('butee');
    };
    return (
      <View style={s.ligne}>
        <Text style={s.mot}>{nom}</Text>
        <BoutonRond accessibilityLabel={moins} onPress={() => aller(-1)}>
          <Text style={s.signe} allowFontScaling={false}>−</Text>
        </BoutonRond>
        <Text style={s.valeur} numberOfLines={1} maxFontSizeMultiplier={PLAFOND_BARRE}>{valeur}</Text>
        <BoutonRond accessibilityLabel={plus} onPress={() => aller(1)}>
          <Text style={s.signe} allowFontScaling={false}>+</Text>
        </BoutonRond>
      </View>
    );
  };
  const h = p.contexte.hauteur ?? 2.5;
  const visibles: LuminaireComplet = { ...l, intensite: 1 };

  return (
    <SheetShell visible={!!cible} onClose={onClose} defile={false} styleFeuille={s.feuille} entete={<EnTeteFenetre titre={m.nom} sousTitre={piece} style={s.tete} />}>
      <View style={s.vue}>
        <VignetteLuminaire luminaire={visibles} largeur={240} hauteur={Math.round(Math.min(190, height * 0.2))} devant />
      </View>
      {groupe ? (
        <View style={s.choix}>
          {[false, true].map((oui) => (
            <Presse
              key={String(oui)}
              accessibilityRole="button"
              accessibilityLabel={oui ? motPareils : 'Celui-ci'}
              accessibilityState={{ selected: enBloc === oui }}
              style={[s.cote, enBloc === oui && s.cotePris]}
              onPress={() => {
                setEnsemble({ id: p.id, oui });
                // « Toute la ligne » : les autres prennent aussitôt les réglages de celui-ci.
                if (oui && !enBloc) {
                  // Chacun garde son sens (`angle`) : une barre suit sa table.
                  const { modele, finition, taille, descente, blanc, intensite } = l;
                  regler({ modele, finition, taille, descente, blanc, intensite }, undefined, true);
                }
                else haptic('leger');
              }}>
              <Text style={[s.coteMot, enBloc === oui && s.coteMotPris]} maxFontSizeMultiplier={PLAFOND_BARRE}>
                {oui ? motPareils : 'Celui-ci'}
              </Text>
            </Presse>
          ))}
        </View>
      ) : null}
      <ScrollView style={s.corps} contentContainerStyle={s.fond}>
        <ScrollView
          // Le modèle en place se voit en ouvrant : la bande commence par lui, un bout du précédent à gauche.
          key={p.id}
          ref={bande}
          onContentSizeChange={() => bande.current?.scrollTo({ x: Math.max(0, modeles.findIndex((x) => x.id === l.modele) * (LARGEUR_MODELE + 10) - 24), animated: false })}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.bande}
          contentContainerStyle={s.modeles}>
          {modeles.map((x) => {
            const pris = x.id === l.modele;
            return (
              <Presse key={x.id} accessibilityRole="button" accessibilityLabel={x.nom} accessibilityState={{ selected: pris }} style={[s.modele, pris && s.modelePris]} onPress={() => !pris && choisirModele(x.id)}>
                <VignetteLuminaire luminaire={luminaireDe({ modele: x.id, ...(pris ? { finition: l.finition } : {}) }, p.point, { hauteur: 2.5 })} largeur={92} hauteur={78} />
                <Text style={[s.modeleNom, pris && s.modeleNomPris]} maxFontSizeMultiplier={1.5}>{x.nom}</Text>
              </Presse>
            );
          })}
        </ScrollView>
        {m.finitions.length > 1 ? (
          <View style={s.finitions}>
            {m.finitions.map((f) => {
              const prise = f.id === l.finition;
              return (
                <Presse key={f.id} accessibilityRole="button" accessibilityLabel={f.nom} accessibilityState={{ selected: prise }} hitSlop={6} style={s.finition} onPress={() => !prise && regler({ finition: f.id })}>
                  <View style={[s.anneau, prise && s.anneauPris]}>
                    <View style={[s.teinte, { backgroundColor: f.teinte }]} />
                  </View>
                  <Text style={[s.finitionNom, prise && s.finitionPrise]} maxFontSizeMultiplier={1.5}>{f.nom}</Text>
                </Presse>
              );
            })}
          </View>
        ) : null}
        {b.taille.max - b.taille.min >= PAS && m.pose !== 'ruban'
          ? compteur('Taille', metres(l.taille), l.taille, b.taille, 'Plus petit', 'Plus grand', (taille) => regler({ taille }, 'taille'))
          : null}
        {b.descente && l.descente !== undefined
          ? compteur('Hauteur du bas', metres(h - l.descente), l.descente, b.descente, 'Plus bas', 'Plus haut', (descente) => regler({ descente }, 'descente'), -1)
          : null}
        {m.long && m.pose !== 'ruban' && m.pose !== 'mural' ? (
          <View style={s.ligne}>
            <Text style={s.mot}>Sens</Text>
            <Presse accessibilityRole="button" accessibilityLabel="Tourner d’un quart de tour" style={[s.cote, s.tourner]} onPress={() => regler({ angle: (l.angle + Math.PI / 2) % Math.PI }, undefined, false)}>
              <Text style={s.coteMot} maxFontSizeMultiplier={PLAFOND_BARRE}>Tourner</Text>
            </Presse>
          </View>
        ) : null}
        <Text style={s.titre}>Lumière</Text>
        <View style={s.choix}>
          {BLANCS.map((x) => (
            <Presse key={x.k} accessibilityRole="button" accessibilityLabel={`Blanc ${x.nom.toLowerCase()}`} accessibilityState={{ selected: l.blanc === x.k }} style={[s.cote, l.blanc === x.k && s.cotePris]} onPress={() => l.blanc !== x.k && regler({ blanc: x.k })}>
              <View style={[s.goutte, { backgroundColor: TEINTE_DU_BLANC[x.k] }]} />
              <Text style={[s.coteMot, l.blanc === x.k && s.coteMotPris]} maxFontSizeMultiplier={PLAFOND_BARRE}>{x.nom}</Text>
            </Presse>
          ))}
        </View>
        <View style={s.choix}>
          {FORCES.map((x) => {
            const prise = Math.abs(l.intensite - x) < 0.125 && FORCES.every((y) => Math.abs(l.intensite - x) <= Math.abs(l.intensite - y));
            return (
              <Presse key={x} accessibilityRole="button" accessibilityLabel={`Intensité ${x * 100} %`} accessibilityState={{ selected: prise }} style={[s.cote, prise && s.cotePris]} onPress={() => regler({ intensite: x })}>
                <Text style={[s.coteMot, prise && s.coteMotPris]} maxFontSizeMultiplier={PLAFOND_BARRE}>{`${x * 100}\u00A0%`}</Text>
              </Presse>
            );
          })}
        </View>
      </ScrollView>
    </SheetShell>
  );
}

const LARGEUR_MODELE = 112;
const BORD = 18;
const getStyles = themedStyles((c: Palette) =>
  StyleSheet.create({
    feuille: { paddingBottom: 0 },
    tete: { flexShrink: 0 },
    vue: { flexShrink: 0, alignItems: 'center', marginTop: 10, paddingVertical: 8, borderRadius: radius.lg, backgroundColor: fondDeCarte(c) },
    corps: { flexShrink: 1, marginTop: 12, marginHorizontal: -BORD },
    fond: { paddingHorizontal: BORD, paddingBottom: 44 },
    bande: { flexGrow: 0, marginHorizontal: -BORD },
    modeles: { flexDirection: 'row', gap: 10, paddingHorizontal: BORD },
    modele: { width: LARGEUR_MODELE, alignItems: 'center', paddingTop: 8, paddingBottom: 10, paddingHorizontal: 6, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: fondDeCarte(c) },
    modelePris: { borderColor: c.blue },
    modeleNom: { color: c.ink, fontSize: 12.5, lineHeight: 16, fontWeight: '600', textAlign: 'center', marginTop: 6 },
    modeleNomPris: { fontWeight: '800' },
    finitions: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 16 },
    finition: { alignItems: 'center', minWidth: 48 },
    anneau: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
    anneauPris: { borderColor: c.blue },
    teinte: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
    finitionNom: { color: c.inkSoft, fontSize: 12, marginTop: 4 },
    finitionPrise: { color: c.ink, fontWeight: '700' },
    ligne: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginTop: 8 },
    mot: { flex: 1, color: c.ink, fontSize: 15, fontWeight: '600' },
    valeur: { color: c.ink, fontSize: 15, fontWeight: '700', minWidth: 66, textAlign: 'center' },
    signe: { color: c.ink, fontSize: 20, lineHeight: 22, fontWeight: '600' },
    titre: { color: c.ink, fontSize: 15, fontWeight: '600', marginTop: 16 },
    choix: { flexDirection: 'row', gap: 8, marginTop: 10, flexShrink: 0 },
    cote: { flex: 1, minHeight: 44, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceSunken },
    cotePris: { backgroundColor: c.ink },
    coteMot: { color: c.ink, fontSize: 14, fontWeight: '700' },
    coteMotPris: { color: c.surface },
    tourner: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', paddingHorizontal: 20 },
    goutte: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
  }),
);
