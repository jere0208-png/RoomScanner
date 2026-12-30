/** Le rendu ACTUEL de l'iPhone, tel que réglé dans `RoomScanVisite.swift` : maquette à ombres douces, visite sans ombre. */
import * as THREE from 'three';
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
export function construire(g, p, maquette) {
  const pose = (geom, mat, ombre = true, ordre = 0) => { if (!geom) return; const m = new THREE.Mesh(geom, mat); m.castShadow = ombre && maquette; m.receiveShadow = maquette; m.renderOrder = ordre; g.add(m); };
  const mur = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); const cl = maquette ? 0.12 : 0.05;
  pose(p.maillage && triangles(p.maillage, cl), mur({ side: THREE.DoubleSide })); pose(p.orientes && triangles(p.orientes, cl), mur({ shadowSide: THREE.DoubleSide }));
  pose(p.ecorche && triangles(p.ecorche, cl), mur({ shadowSide: THREE.DoubleSide, ...(p.facadesOuvertes ? { transparent: true, opacity: 0.18, depthWrite: false } : {}) }), true, p.facadesOuvertes ? 6 : 0);
  const d = p.sols || []; for (let i = 0; i < d.length;) { const [m, sens, R, V, B, n] = d.slice(i, i + 6); i += 6; const pos = [], uv = [], nor = []; for (let k = 0; k < n * 3; k++) { const x = d[i + k * 3], y = d[i + k * 3 + 1], z = d[i + k * 3 + 2]; pos.push(x, y, z); nor.push(0, 1, 0); uv.push(sens === 0 ? x : z, sens === 0 ? z : x); } i += n * 9;
    pose(G(pos, nor, null, uv), new THREE.MeshLambertMaterial(m ? { map: sol(m, [R, V, B]), side: THREE.DoubleSide } : { color: rgb(R, V, B), side: THREE.DoubleSide }), false); }
  const q = p.meubles || []; for (let k = 0; k + 8 <= q.length;) { const [brut, R, V, B, ru, me, nS, nI] = q.slice(k, k + 8); k += 8; const c = brut % 100; const pos = [], nor = [], uv = [], col = []; for (let i = 0; i < nS; i++) { const o = k + i * 8; pos.push(q[o], q[o + 1], q[o + 2]); nor.push(q[o + 3], q[o + 4], q[o + 5]); uv.push(q[o + 6], q[o + 7]); const j = c === 9 ? 1 : Math.max(0, Math.min(3, q[o + 6])); col.push(j, j, j); } k += nS * 8; const idx = q.slice(k, k + nI); k += nI; const geom = G(pos, nor, col, uv, idx);
    if (c === 9) { if (!maquette) pose(geom, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.16, depthWrite: false }), false, 5); continue; }
    if (c === 3 || c === 6) { pose(geom, new THREE.MeshLambertMaterial({ color: rgb(R, V, B), transparent: true, opacity: c === 6 ? 0.25 : 0.5, side: THREE.DoubleSide, depthWrite: false }), false, 7); continue; }
    pose(geom, new THREE.MeshStandardMaterial({ color: rgb(R, V, B), vertexColors: true, roughness: Math.max(0.35, ru), metalness: me * 0.4, side: c === 4 ? THREE.DoubleSide : THREE.FrontSide })); }
}
export function lumieres(scene, r, groupe, maquette, fond) {
  scene.children.filter((x) => x.isLight || x.userData.pose || x.userData.cible).forEach((x) => { if (x.shadow && x.shadow.map) x.shadow.map.dispose(); scene.remove(x); });
  r.shadowMap.enabled = maquette; r.shadowMap.type = THREE.PCFShadowMap; if (fond) scene.background = new THREE.Color(fond);
  if (!maquette) { scene.add(new THREE.AmbientLight('#fff', 0.62 * pi)); const j = new THREE.DirectionalLight('#fff', 0.42 * pi); j.position.set(1, 2, 1); scene.add(j); return; }
  // Debout, même si la maquette est encore à plat sous le plan : comme `placerLesJours`.
  const [ky, py] = [groupe.scale.y, groupe.position.y]; groupe.scale.y = 1; groupe.position.y = 0; groupe.updateMatrixWorld(true);
  const B = new THREE.Box3().setFromObject(groupe); groupe.scale.y = ky; groupe.position.y = py; groupe.updateMatrixWorld(true); if (B.isEmpty()) return; const ctr = B.getCenter(new THREE.Vector3()), ray = B.getSize(new THREE.Vector3()).length() / 2;
  const jour = (az, el, I, flou, taille, teinte) => { const l = new THREE.DirectionalLight(teinte, I * pi); const a = (az * pi) / 180, e = (el * pi) / 180; l.position.set(ctr.x + Math.sin(a) * Math.cos(e) * 30, ctr.y + Math.sin(e) * 30, ctr.z + Math.cos(a) * Math.cos(e) * 30); l.target.position.copy(ctr); l.target.userData.cible = true; l.castShadow = true; Object.assign(l.shadow, { radius: flou, bias: -0.0004, normalBias: 0.015 }); l.shadow.mapSize.set(taille, taille); Object.assign(l.shadow.camera, { left: -ray, right: ray, top: ray, bottom: -ray, near: 5, far: 60 }); scene.add(l, l.target); };
  scene.add(new THREE.AmbientLight(rgb(1, 0.98, 0.95), 0.48 * pi)); jour(-125, 55, 0.42, 3, 2048, rgb(1, 0.968, 0.92)); for (let k = 0; k < 4; k++) jour(-85 + k * 90, 46, 0.118, 8, 1024, rgb(1, 0.992, 0.97));
  // L'ombre peinte autour de la maison.
  const M = 3, w = B.max.x - B.min.x + 2 * M, h = B.max.z - B.min.z + 2 * M, k = 512 / Math.max(w, h); const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); for (const [f, a] of [[0.12, 0.34], [0.6, 0.22]]) { x.filter = `blur(${f * k}px)`; x.fillStyle = `rgba(30,26,20,${a})`; x.fillRect(M * k, M * k, c.width - 2 * M * k, c.height - 2 * M * k); }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); p.rotation.x = -pi / 2; p.position.set(ctr.x, B.min.y - 0.03, ctr.z); p.renderOrder = -1; p.userData.pose = true; scene.add(p);
}
