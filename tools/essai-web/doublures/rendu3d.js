/** Le rendu ACTUEL de l'iPhone, tel que réglé dans `RoomScanVisite.swift`. */
import * as THREE from 'three';
export const RENDU = { perspective: false,
  cadrer(o, b, ortho) { const k = b.width / b.height, d = o[9]; Object.assign(ortho, { left: -d * k, right: d * k, top: d, bottom: -d, near: 1, far: 160 }); ortho.updateProjectionMatrix();
    ortho.up.set(o[6], o[7], o[8]); ortho.position.set(o[0] + o[3] * 80, o[1] + o[4] * 80, o[2] + o[5] * 80); ortho.lookAt(o[0], o[1], o[2]); } };
const G = (pos, nor, col, uv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (idx) g.setIndex(idx); return g; };
export function triangles(v) { const pos = [], nor = [], col = []; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); const C = new THREE.Color();
  for (let i = 0; i + 12 <= v.length; i += 12) { for (let k = 0; k < 9; k++) pos.push(v[i + k]); a.set(v[i], v[i + 1], v[i + 2]); b.set(v[i + 3], v[i + 4], v[i + 5]).sub(a); c.set(v[i + 6], v[i + 7], v[i + 8]).sub(a); b.cross(c).normalize();
    C.setRGB(v[i + 9], v[i + 10], v[i + 11], THREE.SRGBColorSpace); for (let k = 0; k < 3; k++) { nor.push(b.x, b.y, b.z); col.push(C.r, C.g, C.b); } }
  return pos.length ? G(pos, nor, col) : null; }
export function construire(g, p) {
  const m = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  for (const [v, o] of [[p.maillage, { side: THREE.DoubleSide }], [p.orientes, {}], [p.ecorche, { transparent: true, opacity: 0.2, depthWrite: false }]]) { const t = v && triangles(v); if (t) g.add(new THREE.Mesh(t, m(o))); }
}
export function lumieres(scene, r) { scene.children.filter((x) => x.isLight).forEach((x) => scene.remove(x)); scene.add(new THREE.AmbientLight(0xffffff, 2)); const j = new THREE.DirectionalLight(0xffffff, 1.2); j.position.set(1, 2, 1); scene.add(j); }
