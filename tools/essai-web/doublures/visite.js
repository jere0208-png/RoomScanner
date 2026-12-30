/**
 * LA 3D DE L'IPHONE, REFAITE EN WEBGL — mêmes tableaux de nombres que `RoomScanVisite.swift`, mêmes matières, mêmes lumières.
 * Le banc ne montrait qu'un dessin de secours : on y jugeait la 3D sans jamais la voir. Un réglage se cherche ici, puis se
 * porte dans le Swift ; le rendu de l'iPhone se vérifie ensuite sur les captures du simulateur.
 */
import React from 'react';
import * as THREE from 'three';
import { RENDU, construire, lumieres } from './rendu3d.js';

const vues = new Map(); const attente = new Map();
export const regie = {
  camera: (cle, v) => poser(cle, 'camera', v), orbite: (cle, v) => poser(cle, 'orbite', v),
  levee: (cle, k, solY) => poser(cle, 'levee', { k, solY }),
  construire: (cle, monte, pivot, duree) => { const v = vues.get(cle); if (v) v.construire(monte, pivot, duree); },
};
function poser(cle, quoi, v) { const vue = vues.get(cle); if (vue) vue[quoi](v); else attente.set(cle, { ...attente.get(cle), [quoi]: v }); }

export function RoomScanVisite(p) {
  const hote = React.useRef(null); const vue = React.useRef(null);
  React.useEffect(() => {
    const v = (vue.current = creer(hote.current)); if (p.cle) { vues.set(p.cle, v); for (const [q, x] of Object.entries(attente.get(p.cle) || {})) v[q](x); }
    window.essai.vue3d = v; (window.essai.vues3d = window.essai.vues3d || []).push(v);
    return () => { if (p.cle) vues.delete(p.cle); v.fin(); };
  }, []);
  React.useEffect(() => { vue.current.bati(p); p.onPremiereImage && p.onPremiereImage({ nativeEvent: {} }); },
    [p.maillage, p.orientes, p.ecorche, p.legers, p.sols, p.meubles, p.aretes, p.voile, p.fond]);
  React.useEffect(() => { if (p.orbite && p.orbite.length >= 10) vue.current.orbite(p.orbite); else if (p.camera) vue.current.camera(p.camera); }, [p.orbite, p.camera]);
  const st = [p.style].flat(9).reduce((a, x) => ({ ...a, ...(x || {}) }), {}); // l'app fixe la taille : dans un parent sans hauteur, la vue restait vide
  const taille = typeof st.width === 'number' && typeof st.height === 'number' ? { position: 'relative', width: st.width, height: st.height } : {};
  return React.createElement('div', { ref: hote, 'data-natif': 'RoomScanVisite', style: { position: 'absolute', inset: 0, overflow: 'hidden', ...taille } });
}

function creer(hote) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); hote.appendChild(r.domElement);
  const scene = new THREE.Scene(); const groupe = new THREE.Group(); scene.add(groupe);
  const ortho = new THREE.OrthographicCamera(); const persp = new THREE.PerspectiveCamera(60, 1, 0.05, 120);
  let cam = ortho, orb = null, props = null, pose = null, jeton = 0;
  const taille = () => { const b = hote.getBoundingClientRect(); r.setSize(b.width, b.height); return b; };
  const dessiner = () => { cancelAnimationFrame(jeton); jeton = requestAnimationFrame(() => {
    const b = taille(); if (!b.width || !props) return;
    if (orb) RENDU.cadrer(orb, b, ortho, persp, (c) => { cam = c; });
    r.render(scene, cam); }); };
  const eclairer = () => { if (props) lumieres(scene, r, groupe, !!orb, props.fond); };
  return { scene, r,
    bati(p) { props = p; groupe.clear(); construire(groupe, p, !!(p.orbite && p.orbite.length >= 10)); if (p.orbite) orb = orb || p.orbite; eclairer(); dessiner(); },
    orbite(o) { if (!o.every(Number.isFinite)) return; const neuf = !orb; orb = o; if (neuf) eclairer(); dessiner(); },
    camera(v) { orb = null; cam = persp; const [x, y, z, l, t, f] = v; const b = hote.getBoundingClientRect(); persp.aspect = b.width / Math.max(1, b.height); persp.fov = f; persp.near = 0.05; persp.far = 120; persp.updateProjectionMatrix();
      persp.up.set(0, 1, 0); persp.position.set(x, y, z); persp.lookAt(x + Math.sin(l) * Math.cos(t), y + Math.sin(t), z + Math.cos(l) * Math.cos(t)); dessiner(); },
    levee({ k, solY }) { k = Math.max(0.001, Math.min(1, k)); groupe.scale.y = k; groupe.position.y = solY * (1 - k); dessiner(); },
    // La même course que `RoomScanVisite.construire` : le haut des murs ne bouge pas.
    construire(monte, pivot, duree) { const t0 = performance.now(); const image = () => { const t = Math.min(1, (performance.now() - t0) / duree); const e = monte ? 1 - Math.pow(1 - t, 3) : t * t; const k = Math.max(0.001, monte ? e : 1 - e);
      groupe.scale.y = k; groupe.position.y = pivot * (1 - k); dessiner(); if (t < 1) requestAnimationFrame(image); }; image(); },
    donnees: () => props && { maillage: props.maillage, orientes: props.orientes, ecorche: props.ecorche, legers: props.legers, sols: props.sols, meubles: props.meubles, aretes: props.aretes, fond: props.fond, orbite: orb },
    fin() { r.dispose(); hote.innerHTML = ''; } };
}
