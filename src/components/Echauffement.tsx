/**
 * LA CARTE GRAPHIQUE APPREND NOS MATIÈRES AVANT LE PREMIER PLAN.
 *
 * Demande du patron (31/12/2026) : « après un scan […] que tout soit préchargé et
 * fluide ». Mesuré sur l'iPhone simulé : le plus long, à la première 3D, n'est pas
 * le logement, c'est la carte graphique qui compile chaque matière (bois, verre,
 * murs voilés, jour cuit). Elle ne le fait qu'une fois par lancement, et pour
 * n'importe quel logement : l'appartement d'exemple, minuscule et invisible, suffit.
 *
 * QUAND : à l'accueil ou dans « Mes plans », au repos. Jamais pendant qu'on scanne,
 * ni sur un plan, ni pendant l'assemblage du scan : essayé, elle n'y finissait pas
 * et retardait de quatre secondes la vraie maquette, qui apprend les mêmes matières.
 * Trop chaud, le natif patiente ; mémoire courte, on renonce.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { RoomScanVisite, RoomScanVisitePorte } from 'react-native-room-scan';
import { appartementExemple } from '../data/exemple';
import { groupesDesAppareils, habillerLesTableaux } from '../geometry/appareils3d';
import { RAIL_VIDE } from '../geometry/existant';
import { baiesDuJour } from '../geometry/jourvisite';
import { foyersDeLaScene, foyersEnNombres } from '../geometry/lumieres';
import { maquetteParEtapes } from '../geometry/maquette3d';
import { meublesParEtapes } from '../geometry/modeles3d';
import type { ParEtapes } from '../geometry/parEtapes';
import { buildScene, sceneFraming } from '../geometry/scene3d';
import { visiteParEtapes } from '../geometry/visite3d';
import { floorsOf, useScanStore } from '../store/scanStore';
import { useCalculDavance } from '../ui/calculDavance';
import { MAQUETTE, matieresDesSols, plinthesDesPieces } from '../ui/maquette';

/** L'accueil a fini d'entrer en scène, et l'on ne touche encore à rien. */
export const REPOS_AVANT_ECHAUFFEMENT = 2500;

/** Une fois par lancement : la carte graphique garde ce qu'elle a compilé. */
let faite = false;
/** Bancs d'essai. */
export const refroidir = () => {
  faite = false;
};

function* logementTemoin(): ParEtapes<{ dessus: object; dedans: object }> {
  const { walls, openings, objects, rooms, fixtures, ceiling } = appartementExemple();
  yield;
  const commun = {
    palette: { ...MAQUETTE, door: '#E8A33D', window: '#7FB2E5', passage: '#3478F6' },
    colorOpenings: false,
    showSurfaces: true,
    showSol: true,
    showTextures: false,
    floors: floorsOf(rooms),
    rooms,
    fixtures,
    ceiling,
    matieres: matieresDesSols(rooms),
    plinthes: plinthesDesPieces(rooms),
  };
  const meubler = (scene: ReturnType<typeof buildScene>, visite: boolean) =>
    meublesParEtapes(
      scene.meubles ?? [],
      [...groupesDesAppareils(habillerLesTableaux(scene.appareils ?? [], RAIL_VIDE), visite), ...(scene.ouvrages ?? [])],
      visite,
    );
  const haut = buildScene(walls, openings, objects, commun);
  yield;
  const { center: c, radius3d: r } = sceneFraming(haut.faces);
  const dessus = {
    ...(yield* maquetteParEtapes(haut.faces, { sansMeubles: true })),
    meubles: yield* meubler(haut, false),
    // De trois quarts, tout le logement devant l'œil, à plat comme sous le plan.
    orbite: [c.x, c.y, c.z, 0.5, Math.SQRT1_2, 0.5, -0.5, Math.SQRT1_2, -0.5, r * 1.3, r * 4],
    levee: 0.001,
    solY: haut.floorY,
    voile: true,
  };
  const ici = buildScene(walls, openings, objects, { ...commun, plafonds: true });
  yield;
  const dedans = {
    ...(yield* visiteParEtapes(ici.faces, { sansMeubles: true })),
    meubles: yield* meubler(ici, true),
    baies: baiesDuJour(walls, openings, rooms),
    foyers: foyersEnNombres(foyersDeLaScene(ici.appareils ?? [])),
    camera: [c.x, 1.6, c.z, 0, 0, 60],
  };
  return { dessus, dedans };
}

export function Echauffement() {
  const auRepos = useScanStore((s) =>
    (s.screen === 'home' || s.screen === 'library') && !s.scanning && !s.processing,
  );
  const possible = !!RoomScanVisite && !!RoomScanVisitePorte;
  const [renonce, setRenonce] = useState(false);
  const [vue, setVue] = useState<'attend' | 'dessus' | 'dedans' | 'finie'>('attend');
  useEffect(() => {
    if (!possible || faite || renonce || !auRepos) {
      setVue('attend');
      return;
    }
    const h = setTimeout(() => setVue((v) => (v === 'attend' ? 'dessus' : v)), REPOS_AVANT_ECHAUFFEMENT);
    return () => clearTimeout(h);
  }, [possible, renonce, auRepos]);
  useEffect(() => {
    const ecoute = AppState.addEventListener('memoryWarning', () => setRenonce(true));
    return () => ecoute.remove();
  }, []);
  const actif = possible && !renonce && auRepos && (vue === 'dessus' || vue === 'dedans');
  const logement = useCalculDavance('exemple', logementTemoin, actif ? 'repos' : 'non');
  const cle = useMemo(() => `temoin-${Date.now().toString(36)}`, []);
  if (!actif || !logement || !RoomScanVisite) return null;
  const dessus = vue === 'dessus';
  const Vue = RoomScanVisite as unknown as React.ComponentType<Record<string, unknown>>;
  return (
    <View
      testID="echauffement"
      style={styles.cachette}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Vue
        key={vue}
        style={StyleSheet.absoluteFill}
        {...(dessus ? logement.dessus : logement.dedans)}
        cle={`${cle}-${vue}`}
        fond="#F4F1EA"
        enReserve
        onPremiereImage={() => {
          if (!dessus) faite = true;
          setVue(dessus ? 'dedans' : 'finie');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Sous tout le reste ; pas à zéro, la carte graphique n'y dessinerait rien.
  cachette: { position: 'absolute', left: 0, top: 0, width: 64, height: 64, opacity: 0.01 },
});
