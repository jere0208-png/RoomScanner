/** Le rendu ACTUEL de l'iPhone, tel que réglé dans `RoomScanVisite.swift` : maquette à ombres douces, visite sans ombre. */
import * as THREE from 'three';
import { batirLaVisite, lumieresDeLaVisite, matiereDuVerre } from './rendu-visite.js';
const S = THREE.SRGBColorSpace; const pi = Math.PI; const rgb = (r, g, b) => new THREE.Color().setRGB(r, g, b, S);
export const RENDU = { perspective: true,
  cadrer(o, b, ortho, persp, choisir) { const k = b.width / Math.max(1, b.height), d = o[9], recul = o[10] || 0; const plat = recul <= 1; const cam = plat ? ortho : persp; const loin = plat ? 80 : recul;
    if (plat) Object.assign(ortho, { left: -d * k, right: d * k, top: d, bottom: -d, near: 1, far: 160 }); else Object.assign(persp, { fov: (2 * Math.atan(d / recul) * 180) / pi, aspect: k, near: Math.max(0.5, recul - 60), far: recul + 60 });
    cam.updateProjectionMatrix(); cam.up.set(o[6], o[7], o[8]); cam.position.set(o[0] + o[3] * loin, o[1] + o[4] * loin, o[2] + o[5] * loin); cam.lookAt(o[0], o[1], o[2]); choisir(cam); } };
const G = (pos, nor, col, uv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); return g; };
export function triangles(v, clarte = 0) { const pos = [], nor = [], col = []; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); const C = new THREE.Color();
  for (let i = 0; i + 12 <= v.length; i += 12) { for (let k = 0; k < 9; k++) pos.push(v[i + k]); a.set(v[i], v[i + 1], v[i + 2]); b.set(v[i + 3], v[i + 4], v[i + 5]).sub(a); c.set(v[i + 6], v[i + 7], v[i + 8]).sub(a); b.cross(c).normalize();
    const k0 = Math.abs(b.y) < 0.5 ? clarte : 0; C.setRGB(...[9, 10, 11].map((q) => v[i + q] + (1 - v[i + q]) * k0), S); for (let k = 0; k < 3; k++) { nor.push(b.x, b.y, b.z); col.push(C.r, C.g, C.b); } }
  return pos.length ? G(pos, nor, col) : null; }
const images = new Map();
function sol(m, t, r) { const cle = [m, ...t].join(); if (images.has(cle)) return images.get(cle); const c = document.createElement('canvas'); const x = c.getContext('2d'); let g = 7; const h = () => (g = (g * 16807) % 2147483647) / 2147483647; const css = (k, a = 1) => `rgba(${t.map((q) => Math.round(255 * Math.max(0, Math.min(1, q * (1 + k))))).join()},${a})`;
  if (m === 1) { c.width = 1536; c.height = 768; const H = 96; for (let j = 0; j < 8; j++) { const l = [0, 0, 0, 0].map(() => 0.7 + h() * 0.8); const s = l.reduce((a, b) => a + b); let px = -h() * 600; for (const q of l) { const L = (q / s) * 1536, ton = (h() - 0.5) * 0.17, fils = Array.from({ length: 16 }, () => [h() * H, 1 + h() * 5, 90 + h() * 180, h() * 6.28, h() < 0.72, 0.05 + h() * 0.12, 0.5 + h() * 1.6]);
        for (const d of [0, 1536]) { x.save(); x.beginPath(); x.rect(px + d, j * H, L, H); x.clip(); x.fillStyle = css(ton); x.fillRect(px + d, j * H, L, H); for (const [y, a, o, f, n, k, w] of fils) { x.strokeStyle = css(n ? -0.4 : 0.2, k); x.lineWidth = w; x.beginPath(); for (let i = 0; i <= L + 12; i += 12) x.lineTo(px + d + i, j * H + y + Math.sin(i / o + f) * a); x.stroke(); } x.fillStyle = css(-0.6, 0.42); x.fillRect(px + d, j * H, 2, H); x.restore(); } px += L; } x.fillStyle = css(-0.6, 0.36); x.fillRect(0, j * H, 1536, 2); } }
  else { c.width = c.height = 256; x.fillStyle = css(0); x.fillRect(0, 0, 256, 256); x.fillStyle = css(-0.28); x.fillRect(0, 0, 256, 3); x.fillRect(0, 0, 3, 256); }
  const i = new THREE.CanvasTexture(c); i.wrapS = i.wrapT = THREE.RepeatWrapping; i.colorSpace = S; i.anisotropy = 8; const [u, v] = m === 1 ? [2.6, 1.3] : [0.6, 0.6]; i.repeat.set(1 / u, 1 / v); images.set(cle, i); return i; }
/** Le fil du bois : une seule trame de gris pour toutes les teintes, quatre planches de 12,5 cm sur 2 m (voir `filDuBois`, Swift). */
let fil = null;
export function filDuBois() { if (fil) return fil; const L = 1024, H = 128, T = 2 * Math.PI; let g = 0x2f91d46an; const M = (1n << 64n) - 1n; const h = () => { g = (g * 6364136223846793005n + 1442695040888963407n) & M; return Number((g >> 33n) & 0xffffffn) / 0xffffff; };
  fil = new Uint8Array(L * H * 4); const fibre = (n) => { const r = Array.from({ length: n }, h); return (x) => { const q = (x / L) * n, i = Math.floor(q), t = q - i; return r[i % n] + (r[(i + 1) % n] - r[i % n]) * t * t * (3 - 2 * t); }; };
  for (let p = 0; p < 4; p++) { const ton = (h() - 0.5) * 0.10, coeur = 0.2 + 0.6 * h(), [p1, p2, p3, p4] = [h() * T, h() * T, h() * T, h() * T], n = 11 + 5 * h(); const ecart = [], creux = [];
    for (let x = 0; x < L; x++) { const u = (x / L) * T; ecart.push(0.05 * Math.sin(u + p1) + 0.02 * Math.sin(3 * u + p2)); creux.push(0.30 + 0.24 * Math.sin(u + p3) + 0.05 * Math.sin(2 * u + p4)); }
    for (let y = 0; y < H; y++) { const v = y / H, longue = fibre(6), moyenne = fibre(22), courte = fibre(90); const force = 0.5 + 0.5 * h();
      for (let x = 0; x < L; x++) { const e = v - coeur + ecart[x]; const a = (Math.sqrt(e * e + creux[x] * creux[x]) * n + 0.10 * longue(x)) % 1; const cerne = a * a * a * (1 - Math.max(0, (a - 0.92) / 0.08));
        const k = ton + 0.015 - 0.085 * cerne - 0.06 * (longue(x) - 0.5) - 0.06 * (moyenne(x) - 0.5) - 0.08 * force * Math.max(0, courte(x) - 0.62) / 0.38 - (y < 1 ? 0.08 : 0);
        fil[(p * H + y) * L + x] = Math.max(0, Math.min(255, Math.round(160 + k * 400))); } } }
  return fil; }
function bois(t) { const cle = 'bois' + t.join(); if (images.has(cle)) return images.get(cle); const f = filDuBois(); const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); const d = x.createImageData(1024, 512); const sombre = [0.36, 0.22, 0.12];
  for (let i = 0; i < f.length; i++) { const k = (f[i] - 160) / 400; for (let q = 0; q < 3; q++) { const v = k >= 0 ? t[q] * (1 + k) : t[q] * (1 + k * 1.6 * (1 - sombre[q] * 0.8)); d.data[i * 4 + q] = Math.round(255 * Math.max(0, Math.min(1, v))); } d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); const i = new THREE.CanvasTexture(c); i.flipY = false; i.wrapS = i.wrapT = THREE.RepeatWrapping; i.colorSpace = S; i.anisotropy = 8; images.set(cle, i); return i; }
const uvBois = (x, y, z, fil) => (fil > 8 ? [y / 2, (x + z) / 0.5] : [(x * Math.cos(fil) + z * Math.sin(fil)) / 2, (z * Math.cos(fil) - x * Math.sin(fil) + y) / 0.5]);
/** L'écorché de l'iPhone : le même voile, au même angle (`reglerLeVoileIci` et `nuanceurVoile`, RoomScanVisite.swift). */
function enVoile(m, p) {
  if (!p.voile) return m;
  const force = { value: 0 }; m.transparent = true;
  if (m.uniforms?.force) m.uniforms.force = force; else m.onBeforeCompile = (s) => { s.uniforms.force = force; s.fragmentShader = 'uniform float force;\n' + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a *= 1.0 - 0.85 * force * smoothstep(0.08, 0.5, normalize(vNormal).z);'); };
  m.userData.avant = (camera) => { const haut = -camera.getWorldDirection(new THREE.Vector3()).y; const t = p.facadesOuvertes ? 1 : Math.max(0, Math.min(1, (0.616 - haut) / (0.616 - 0.375))); force.value = t * t * (3 - 2 * t); m.depthWrite = force.value === 0; };
  return m;
}
export function construire(g, p, maquette, jour = null) {
  // Le soir, la maquette se cuit comme la visite (voir `noeudDuSoir`, Swift) : façades, haut des murs et pièces légères avec elle.
  if (!maquette || (p.soir && jour)) { batirLaVisite(g, p, jour, { G, sol, bois, uvBois, enVoile }); return; }
  const pose = (geom, mat, ombre = true, ordre = 0) => { if (!geom) return; const m = new THREE.Mesh(geom, mat); m.castShadow = ombre && maquette; m.receiveShadow = maquette; m.renderOrder = ordre; if (mat.userData.avant) m.onBeforeRender = (r, s, c) => mat.userData.avant(c); g.add(m); };
  const mur = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); const cl = maquette ? 0.12 : 0.05;
  pose(p.maillage && triangles(p.maillage, cl), mur({ side: THREE.DoubleSide })); pose(p.orientes && triangles(p.orientes, cl), mur({ shadowSide: THREE.DoubleSide }));
  pose(p.ecorche && triangles(p.ecorche, cl), enVoile(mur({ shadowSide: THREE.DoubleSide }), p), true, p.voile ? 6 : 0);
  pose(p.legers && triangles(p.legers, cl), mur({ side: THREE.DoubleSide }), false);
  const d = p.sols || []; for (let i = 0; i < d.length;) { const [m, sens, R, V, B, n] = d.slice(i, i + 6); i += 6; const pos = [], uv = [], nor = []; for (let k = 0; k < n * 3; k++) { const x = d[i + k * 3], y = d[i + k * 3 + 1], z = d[i + k * 3 + 2]; pos.push(x, y, z); nor.push(0, 1, 0); uv.push(sens === 0 ? x : z, sens === 0 ? z : x); } i += n * 9;
    pose(G(pos, nor, null, uv), new THREE.MeshLambertMaterial(m ? { map: sol(m, [R, V, B]), side: THREE.DoubleSide } : { color: rgb(R, V, B), side: THREE.DoubleSide }), false); }
  const q = p.meubles || []; for (let k = 0; k + 8 <= q.length;) { const [brut, R, V, B, ru, me, nS, nI] = q.slice(k, k + 8); k += 8; const c = brut % 100; const pos = [], nor = [], uv = [], col = []; for (let i = 0; i < nS; i++) { const o = k + i * 8; pos.push(q[o], q[o + 1], q[o + 2]); nor.push(q[o + 3], q[o + 4], q[o + 5]); uv.push(...(c === 1 ? uvBois(q[o], q[o + 1], q[o + 2], q[o + 7]) : [q[o + 6], q[o + 7]])); const j = c === 9 ? 1 : Math.max(0, Math.min(3, q[o + 6])); col.push(j, j, j); } k += nS * 8; const idx = q.slice(k, k + nI); k += nI; const geom = G(pos, nor, col, uv, idx);
    if (c === 9) { if (!maquette) pose(geom, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.16, depthWrite: false }), false, 5); continue; }
    if (c === 3) { pose(geom, matiereDuVerre(R, V, B), false, 6); continue; }
    if (c === 6) { pose(geom, new THREE.MeshLambertMaterial({ color: rgb(R, V, B), transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }), false, 7); continue; }
    pose(geom, new THREE.MeshStandardMaterial({ ...(c === 1 ? { map: bois([R, V, B]) } : { color: rgb(R, V, B) }), vertexColors: true, roughness: Math.max(0.35, ru), metalness: me * 0.4, side: c === 4 ? THREE.DoubleSide : THREE.FrontSide })); }
}
export function lumieres(scene, r, groupe, maquette, fond, cuit = false, jardin = false, soir = false) {
  scene.children.filter((x) => x.isLight || x.userData.pose || x.userData.cible).forEach((x) => { if (x.shadow && x.shadow.map) x.shadow.map.dispose(); scene.remove(x); });
  r.shadowMap.enabled = maquette; r.shadowMap.type = THREE.PCFShadowMap; if (fond) scene.background = new THREE.Color(fond);
  if (!maquette || (soir && cuit)) { lumieresDeLaVisite(scene, fond, cuit, jardin, soir); if (maquette) { scene.background = fond ? new THREE.Color(fond) : null; r.shadowMap.enabled = false; } return; }
  // Debout, même si la maquette est encore à plat sous le plan : comme `placerLesJours`.
  const [ky, py] = [groupe.scale.y, groupe.position.y]; groupe.scale.y = 1; groupe.position.y = 0; groupe.updateMatrixWorld(true);
  const B = new THREE.Box3().setFromObject(groupe); groupe.scale.y = ky; groupe.position.y = py; groupe.updateMatrixWorld(true); if (B.isEmpty()) return; const ctr = B.getCenter(new THREE.Vector3()), ray = B.getSize(new THREE.Vector3()).length() / 2;
  const jour = (az, el, I, flou, taille, teinte) => { const l = new THREE.DirectionalLight(teinte, I * pi); const a = (az * pi) / 180, e = (el * pi) / 180; l.position.set(ctr.x + Math.sin(a) * Math.cos(e) * 30, ctr.y + Math.sin(e) * 30, ctr.z + Math.cos(a) * Math.cos(e) * 30); l.target.position.copy(ctr); l.target.userData.cible = true; l.castShadow = true; Object.assign(l.shadow, { radius: flou, bias: -0.0004, normalBias: 0.015 }); l.shadow.mapSize.set(taille, taille); Object.assign(l.shadow.camera, { left: -ray, right: ray, top: ray, bottom: -ray, near: 5, far: 60 }); scene.add(l, l.target); };
  scene.add(new THREE.AmbientLight(rgb(1, 0.98, 0.95), 0.48 * pi)); jour(-125, 55, 0.42, 3, 2048, rgb(1, 0.968, 0.92)); for (let k = 0; k < 4; k++) jour(-85 + k * 90, 46, 0.118, 8, 1024, rgb(1, 0.992, 0.97));
  // L'ombre peinte autour de la maison.
  const M = 3, w = B.max.x - B.min.x + 2 * M, h = B.max.z - B.min.z + 2 * M, k = 512 / Math.max(w, h); const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); for (const [f, a] of [[0.12, 0.34], [0.6, 0.22]]) { x.filter = `blur(${f * k}px)`; x.fillStyle = `rgba(30,26,20,${a})`; x.fillRect(M * k, M * k, c.width - 2 * M * k, c.height - 2 * M * k); }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); p.rotation.x = -pi / 2; p.position.set(ctr.x, B.min.y - 0.03, ctr.z); p.renderOrder = -1; p.userData.pose = true; scene.add(p);
}
