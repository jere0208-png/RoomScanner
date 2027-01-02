/* global atob */
import * as THREE from 'three';
import { construire, lumieres } from 'ICI_DOUBLURES/rendu3d.js';
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); document.body.appendChild(r.domElement);
const o8 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); const f32 = (s) => new Float32Array(o8(s).buffer);
const jourDe = (j, baies) => j && { largeur: j.largeur, hauteur: j.hauteur, pixels: o8(j.pixels), uvMaillage: f32(j.uvMaillage), uvSols: f32(j.uvSols), meubles: Array.from(f32(j.meubles)), ambres: f32(j.ambres), salles: f32(j.salles), reflets: (j.reflets || []).map((r) => ({ cadre: r.cadre, lieux: r.lieux, pixels: o8(r.pixels) })), baies: Array.from(baies).slice(1) };
let scene, g;
window.poser = (p, j, maquette = false) => { scene = new THREE.Scene(); g = new THREE.Group(); scene.add(g); const c = jourDe(j, p.baies || []); construire(g, p, maquette, c); lumieres(scene, r, g, maquette, p.fond, !!c, !!p.jardin, !!p.soir); };
window.voir = ([ox, oy, oz], [vx, vy, vz], fov, w, h) => { r.setPixelRatio(1); r.setSize(w, h); const c = new THREE.PerspectiveCamera(fov, w / h, 0.05, 120); c.position.set(ox, oy, oz); c.lookAt(vx, vy, vz); r.render(scene, c); return r.domElement.toDataURL('image/jpeg', 0.92); };
window.pret = true;
