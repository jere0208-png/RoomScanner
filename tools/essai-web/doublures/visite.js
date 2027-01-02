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
  passer: (cle, poses, kVers, pivot, duree, repart, fini) => { const v = vues.get(cle); if (v) v.passer(poses, kVers, pivot, duree, repart, fini); else setTimeout(() => fini(false), 0); },
  // Les objets tenus : un nœud chacun, comme `RoomScanVisite.tenir`.
  tenir: (cle, ...a) => quandElleEstLa(cle, 'tenir', a), bouger: (cle, ...a) => quandElleEstLa(cle, 'bouger', a),
  lacher: (cle, ...a) => quandElleEstLa(cle, 'lacher', a), estomper: (cle, ...a) => quandElleEstLa(cle, 'estomper', a),
};
/** `RoomScanVisite.quandElleEstLa` : pris en main avant que la vue soit montée, l'objet l'attend. */
let gestes = null;
function quandElleEstLa(cle, quoi, a) { const vue = vues.get(cle); if (gestes?.cle === cle) gestes.suite.push([quoi, a]); else if (vue) vue[quoi](...a); else gestes = { cle, suite: [[quoi, a]] }; }
function rattraper(cle) { if (gestes?.cle !== cle) return; const { suite } = gestes; gestes = null; for (const [quoi, a] of suite) vues.get(cle)?.[quoi](...a); }
function poser(cle, quoi, v) { const vue = vues.get(cle); if (vue) vue[quoi](v); else attente.set(cle, { ...attente.get(cle), [quoi]: v }); }

export function RoomScanVisite(p) {
  const hote = React.useRef(null); const vue = React.useRef(null);
  React.useEffect(() => {
    const v = (vue.current = creer(hote.current)); if (p.cle) { vues.set(p.cle, v); for (const [q, x] of Object.entries(attente.get(p.cle) || {})) v[q](x); setTimeout(() => rattraper(p.cle), 0); }
    window.essai.vue3d = v; (window.essai.vues3d = window.essai.vues3d || []).push(v);
    return () => { if (p.cle) vues.delete(p.cle); v.fin(); };
  }, []);
  // Comme `rebatir` du Swift : les propriétés d'un même tour ne font qu'un lot, aux dernières valeurs. Bâti à chaque
  // rendu, celui d'avant `hors` effaçait les lampes et les étagères qu'on venait de tenir.
  const dernier = React.useRef(p); dernier.current = p; const prevu = React.useRef(false);
  React.useEffect(() => { if (prevu.current) return; prevu.current = true;
    queueMicrotask(() => { prevu.current = false; const q = dernier.current; if (!vue.current || vue.current.finie) return; vue.current.bati(q); q.onPremiereImage && q.onPremiereImage({ nativeEvent: {} }); }); },
    [p.maillage, p.orientes, p.ecorche, p.legers, p.sols, p.meubles, p.aretes, p.voile, p.fond, p.baies, p.foyers, p.emprises, p.jardin, p.soir]);
  React.useEffect(() => { if (p.orbite && p.orbite.length >= 10) vue.current.orbite(p.orbite); else if (p.camera) vue.current.camera(p.camera); }, [p.orbite, p.camera]);
  const st = [p.style].flat(9).reduce((a, x) => ({ ...a, ...(x || {}) }), {}); // l'app fixe la taille : dans un parent sans hauteur, la vue restait vide
  const taille = typeof st.width === 'number' && typeof st.height === 'number' ? { position: 'relative', width: st.width, height: st.height } : {};
  return React.createElement('div', { ref: hote, 'data-natif': 'RoomScanVisite', style: { position: 'absolute', inset: 0, overflow: 'hidden', ...taille } });
}

/** Le jour de la visite, cuit par le vrai fichier du module (voir jour.js) ; `null` sans compilateur. */
async function jourDe(p) {
  if (!(p.baies || p.soir) || !window.__jourCuit) return null; const T = (x) => Array.from(x || []);
  const j = await window.__jourCuit({ maillage: [p.maillage, p.orientes, p.ecorche, p.legers].flatMap(T), sols: T(p.sols), meubles: T(p.meubles), baies: T(p.baies).slice(1), foyers: T(p.foyers), emprises: T(p.emprises), soir: !!p.soir }); if (!j) return null;
  const o = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); const f = (s) => new Float32Array(o(s).buffer);
  window.essai.jour = j.durees; return { largeur: j.largeur, hauteur: j.hauteur, pixels: o(j.pixels), uvMaillage: f(j.uvMaillage), uvSols: f(j.uvSols), meubles: Array.from(f(j.meubles)), ambres: f(j.ambres), salles: f(j.salles), reflets: j.reflets.map((r) => ({ cadre: r.cadre, lieux: r.lieux, pixels: o(r.pixels) })), baies: T(p.baies).slice(1) };
}

function creer(hote) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio)); hote.appendChild(r.domElement);
  const scene = new THREE.Scene(); const groupe = new THREE.Group(); scene.add(groupe);
  const ortho = new THREE.OrthographicCamera(); const persp = new THREE.PerspectiveCamera(60, 1, 0.05, 120);
  let cam = ortho, orb = null, props = null, pose = null, jeton = 0, cuit = null;
  const taille = () => { const b = hote.getBoundingClientRect(); r.setSize(b.width, b.height); return b; };
  const dessiner = () => { cancelAnimationFrame(jeton); jeton = requestAnimationFrame(() => {
    const b = taille(); if (!b.width || !props) return;
    if (orb) RENDU.cadrer(orb, b, ortho, persp, (c) => { cam = c; });
    r.render(scene, cam); }); };
  const tenus = new Map(); let lot = null;
  const eclairer = () => { if (props) lumieres(scene, r, groupe, !!orb, props.fond, !!cuit, !!props.jardin, !!props.soir); };
  return { scene, r,
    bati(p, jour = null) { props = p; cuit = jour; groupe.clear(); const maq = !!(p.orbite && p.orbite.length >= 10); construire(groupe, p, maq, jour);
      // Un lot de meubles NEUF et complet reprend tout (`rendreLesTenus`) ; une teinte de sol, un voile n'y touchent pas.
      if (p.meubles !== lot && !(p.hors && p.hors.length)) tenus.clear(); else for (const n of tenus.values()) groupe.add(n);
      lot = p.meubles;
      if ((!maq || p.soir) && !jour && !window.essai.sansJour) jourDe(p).then((j) => { if (j && props === p) this.bati(p, j); }); if (p.orbite) orb = orb || p.orbite; eclairer(); dessiner(); },
    orbite(o) { if (!o.every(Number.isFinite)) return; const neuf = !orb; orb = o; if (neuf) eclairer(); dessiner(); },
    camera(v) { orb = null; cam = persp; const [x, y, z, l, t, f] = v; const b = hote.getBoundingClientRect(); persp.aspect = b.width / Math.max(1, b.height); persp.fov = f; persp.near = 0.05; persp.far = 120; persp.updateProjectionMatrix();
      persp.up.set(0, 1, 0); persp.position.set(x, y, z); persp.lookAt(x + Math.sin(l) * Math.cos(t), y + Math.sin(t), z + Math.cos(l) * Math.cos(t)); dessiner(); },
    levee({ k, solY }) { k = Math.max(0.001, Math.min(1, k)); groupe.scale.y = k; groupe.position.y = solY * (1 - k); dessiner(); },
    tenir(id, flux, place) { const n = new THREE.Group(); construire(n, { meubles: flux }, true); const avant = tenus.get(id); if (avant) groupe.remove(avant); n.position.set(...place); tenus.set(id, n); groupe.add(n); dessiner(); },
    bouger(id, place) { const n = tenus.get(id); if (n) { n.position.set(...place); window.essai.bouges = (window.essai.bouges || 0) + 1; dessiner(); } },
    lacher(id) { const n = tenus.get(id); if (n) groupe.remove(n); tenus.delete(id); dessiner(); },
    estomper(ids, opacite, duree) { const t0 = performance.now(); const suite = () => { const k = Math.min(1, (performance.now() - t0) / Math.max(1, duree));
      for (const id of ids) tenus.get(id)?.traverse((o) => { if (!o.material) return; const de = (o.userData.de ??= o.userData.op ?? 1); o.userData.op = de + (opacite - de) * k; if (k === 1) delete o.userData.de; o.material.transparent = true; o.material.opacity = o.userData.op; o.visible = o.userData.op > 0.01; });
      dessiner(); if (k < 1) requestAnimationFrame(suite); }; suite(); },
    // La même course que `RoomScanVisite.passer` : une pose par image, depuis ce qui est à l'écran si l'on repart.
    passer(poses, kVers, pivot, duree, repart, fini) { const N = 12, rangs = poses.length / N; const numero = (this.course = (this.course || 0) + 1);
      const kDe = repart ? groupe.scale.y : 1 - kVers; const ecart = poses.slice(1, N).map((x, j) => (repart && orb ? orb[j] - x : 0)); let t0 = null;
      const image = (h) => { if (this.course !== numero) return fini(false); if (t0 === null) t0 = h; const t = duree > 0 ? Math.min(1, (h - t0) / duree) : 1;
        const f = t * (rangs - 1), i = Math.min(Math.max(0, rangs - 2), Math.floor(f)), r = f - i; const v = (j) => { const a = poses[i * N + j]; return a + ((poses[Math.min(rangs - 1, i + 1) * N + j] ?? a) - a) * r; };
        const k = Math.max(0.001, Math.min(1, kDe + (kVers - kDe) * v(0))); groupe.scale.y = k; groupe.position.y = pivot * (1 - k);
        orb = ecart.map((e, j) => v(j + 1) + e * (1 - t) * (1 - t)); dessiner(); if (t < 1) requestAnimationFrame(image); else requestAnimationFrame(() => fini(true)); };
      requestAnimationFrame(image); },
    /** Ce que le lot laisse de côté et que personne ne tient : ces objets ne sont nulle part. Toujours vide. */
    perdus: () => ((props && props.hors) || []).filter((id) => id !== 'mur' && !tenus.has(id)),
    donnees: () => props && { maillage: props.maillage, orientes: props.orientes, ecorche: props.ecorche, legers: props.legers, sols: props.sols, meubles: props.meubles, aretes: props.aretes, baies: props.baies, foyers: props.foyers, fond: props.fond, orbite: orb },
    fin() { this.finie = true; r.dispose(); hote.innerHTML = ''; } };
}
