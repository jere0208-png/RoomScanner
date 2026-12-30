/** Les modules natifs simulés. Rien ne sort du navigateur. */
import React from 'react';
import { scanner } from './scan-simule.js';

const q = new URLSearchParams(location.search);
export const bus = () => {
  const m = new Map();
  return {
    ecouter(n, f) { if (!m.has(n)) m.set(n, new Set()); m.get(n).add(f); return { remove: () => m.get(n).delete(f) }; },
    dire(n, v) { (m.get(n) || []).forEach((f) => f(v)); },
  };
};
const evenements = { __bus: bus() };
/** Ce que l'app a voulu faire sortir du téléphone : lu par l'agent (`window.essai.sorties`). */
const sorties = [];
const garder = (genre) => async (...a) => { sorties.push({ genre, args: a, at: Date.now() }); return true; };
window.essai = { sorties, evenements: evenements.__bus };

export const natifs = {
  RoomScanModule: scanner(evenements.__bus, q),
  RoomScanEvents: evenements,
  RoomScanHaptics: undefined,
};
natifs.RoomScanExport = { apercuPdf: async (b64, o) => (window.__apercuPdf ? window.__apercuPdf(b64, o.largeur, o.maxPages) : null) };
for (const f of ['sharePDF', 'shareText', 'shareFile', 'viewModel']) natifs.RoomScanExport[f] = garder(f);
window.essai.natifs = natifs;

/** LES CONSIGNES DE ROOMPLAN, qu'Apple écrit lui-même par-dessus la caméra, de 40 à 88 points sous la marge (mesuré sur la vidéo du patron, 30/12/2026). */
const PhraseApple = () => React.createElement('div', { 'data-apple': 'la consigne du scan', style: { position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: (innerHeight < 700 ? 20 : 59) + 40, height: 48, padding: '0 20px', display: 'flex', alignItems: 'center', whiteSpace: 'nowrap', color: '#fff', font: '600 20px -apple-system,Inter,sans-serif', pointerEvents: 'none' } }, 'Éloignez-vous');
export function vueNative(nom) {
  return function VueNative({ style, children }) {
    return React.createElement('div', { 'data-natif': nom, style: { position: 'absolute', inset: 0,
      background: 'linear-gradient(160deg,#6d6a63,#a59d90 45%,#7b7468)' } }, nom === 'RoomScanView' ? React.createElement(PhraseApple) : null, children);
  };
}
