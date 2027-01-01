/**
 * L'ATELIER DU FILM — des scans simulés et un journal des attentes, pour les
 * essais sur l'iPhone simulé (il n'a pas de LiDAR). `atelier.py` le glisse dans
 * une copie de construction ; il n'est jamais dans l'app livrée.
 *
 *   -journal-passage YES -logement studio|exemple|grand
 */
import { useEffect, useRef } from 'react';
import { NativeModules, Settings } from 'react-native';

const natif = NativeModules.AtelierDuFilm;
export const noter = (quoi) => natif?.noter(quoi, Date.now() / 1000);

/** Ce que coûte un calcul, à chaque appel. */
export const chrono = (nom, f) =>
  function (...a) {
    const t = Date.now();
    try {
      return f.apply(this, a);
    } finally {
      if (Date.now() - t >= 4) noter(`calcul ${nom} ${Date.now() - t}`);
    }
  };

/** Le JavaScript bloqué plus de cinquante millisecondes : un geste s'y arrête. */
let avant = 0;
function tour() {
  const t = Date.now();
  if (avant && t - avant > 50) noter(`js ${t - avant}`);
  avant = t;
  natif.tour(tour);
}
if (natif && Settings.get('journal-passage')) tour();
if (natif && Settings.get('bloquee')) setInterval(() => natif.cibles(), 3000);

let releveDesCibles = null;
function chercherLesCibles(ms) {
  clearTimeout(releveDesCibles);
  releveDesCibles = setTimeout(() => natif?.cibles(), ms);
}

/** L'heure où un état change, puis celle où il est à l'écran, et où toucher ensuite. */
export function useAtelier(etats) {
  const vu = useRef({});
  useEffect(() => {
    for (const cle of Object.keys(etats)) {
      if (vu.current[cle] === etats[cle]) continue;
      vu.current[cle] = etats[cle];
      const quoi = `${cle}=${etats[cle]}`;
      noter(`etat ${quoi}`);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          noter(`vu ${quoi}`);
          chercherLesCibles(0);
          setTimeout(() => chercherLesCibles(0), 450);
        }),
      );
    }
  });
}

/** `-lampes YES` : le mode Électricité, et un plafond déjà équipé — l'exemple a le sien, ailleurs une lampe par pièce. */
function poserDesLampes(nom) {
  const { useScanStore } = require('./store/scanStore');
  const { appartementExemple } = require('./data/exemple');
  require('./store/usage').useUsage.getState().choisir(true);
  const { rooms, walls } = useScanStore.getState();
  const milieu = (r) => {
    const m = walls.filter((w) => r.wallIds.includes(w.id));
    const n = 2 * m.length;
    return { x: m.reduce((t, w) => t + w.a.x + w.b.x, 0) / n, z: m.reduce((t, w) => t + w.a.z + w.b.z, 0) / n };
  };
  const ceiling =
    nom === 'exemple'
      ? appartementExemple().ceiling
      : rooms.map((r, i) => ({ id: `lampe-${i}`, kind: 'dcl', roomId: r.id, at: milieu(r) }));
  useScanStore.setState({ ceiling });
  noter(`lampes ${ceiling.length}`);
}

/** La fin d'un scan : trois secondes d'assemblage, puis le chemin de `stop`, à l'identique. */
export function scanSimule() {
  const nom = Settings.get('logement');
  if (!nom) return false;
  const { useScanStore } = require('./store/scanStore');
  const { ouvrirLaPageDeFin } = require('./native/useRoomScan');
  const releve = nom === 'grand' ? require('./atelierGrand').grandLogement() : require('./atelierScan').releve(nom);
  // Un vrai relevé a son sol à -1,35 m : l'iPhone compte depuis la main.
  if (Settings.get('sol')) for (const e of [...releve.surfaces, ...releve.objects]) delete e.ax, delete e.az, delete e.bx, delete e.bz, e.transform = e.transform.map((v, k) => (k === 13 ? v - 1.35 : v));
  useScanStore.getState().setProcessing(true);
  noter('assemblage');
  setTimeout(() => {
    noter('releve');
    useScanStore.getState().finalize(releve);
    if (Settings.get('lampes')) poserDesLampes(nom);
    ouvrirLaPageDeFin({ genre: 'neuf', avant: null, perdus: {}, aCote: [] });
  }, 3000);
  return true;
}
