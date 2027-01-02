/* global BigInt */
/**
 * LA VISITE DE L'IPHONE, REFAITE EN WEBGL — les mêmes sommes de lumière que `RoomScanVisite.swift`, au nombre près pour le bâti :
 * sans jour cuit, l'ambiance, le jour, le contre-jour et la clarté des murs ; avec, l'image du jour calculée par `RoomScanJour.m`.
 * Ce qui reste approché : les matières physiques des meubles, le liseré, le verre.
 */
import * as THREE from 'three';
const S = THREE.SRGBColorSpace; const pi = Math.PI;
const JOUR = { ambiance: 0.62, jour: 0.42, contre: 0.2, clarte: 0.25 };
/** D'où vient un jour de SceneKit tourné de (x, y) : l'opposé de sa course. */
const vers = (x, y) => { const c = Math.cos(x); return new THREE.Vector3(Math.sin(y) * c, -Math.sin(x), Math.cos(y) * c); };
const D1 = vers(-pi / 3.2, pi / 5), D2 = vers(-pi / 3.5, pi / 5 + pi);
const teinteReelle = ([r, g, b], plafond) => { const l = 0.2126 * r + 0.7152 * g + 0.0722 * b, k = l > plafond ? plafond / l : 1, gris = l * k; return [r, g, b].map((c) => c * k * 0.92 + gris * 0.08); };
const lin = (t) => (t <= 0.04045 ? t / 12.92 : Math.pow((t + 0.055) / 1.055, 2.4));

/** Le soir, les reflets peints d'avance baissent avec la pièce, et leur fenêtre s'éteint (voir `leSoir`, Swift). */
const leSoir = (code, soir) => (soir ? code.replace('float eclat = 2.4;', 'float eclat = 0.;').replace('fr = 0.022', 'piece *= 0.45; fr = 0.022').replace('+ fenetre * vec3(0.62, 0.64, 0.66);', '; piece *= 0.55;').replace('ciel += 1.5 *', 'ciel *= 0.35; ciel += 0. *') : code);
const SOMMET = `attribute vec2 uvJour; varying vec3 vC; varying vec2 vU; varying vec2 vJ; varying vec3 vM; void main(){ vC = color; vU = uv; vJ = uvJour; vM = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vM, 1.); }`;
/** Le bâti : sa teinte × son jour. Le sol y ajoute le reflet des baies (voir `nuanceurReflet`, Swift). */
const PEAU = (sol) => `uniform sampler2D carte; uniform sampler2D jour; varying vec3 vC; varying vec2 vU; varying vec2 vJ; varying vec3 vM; uniform float poli; uniform float marge; uniform vec3 dehors; uniform vec4 bC[3]; uniform vec4 bU[3]; uniform vec4 bL[4];
void main(){ vec3 c = vC; ${sol ? 'c *= texture2D(carte, vU).rgb;' : ''} vec4 j4 = texture2D(jour, vJ); vec3 l = j4.rgb * marge; if (marge > 1.) l += vec3(1., 0.93, 0.80) * (FORCE_SOLEIL * smoothstep(0.25, 0.75, j4.a)); c *= l;
${sol ? `vec3 v = normalize(vM - cameraPosition); float f = 0.05 + 0.96 * pow(1. - clamp(-v.y, 0., 1.), 5.); vec3 r = vec3(v.x, -v.y, v.z); float vu = 0.; float lu = 0.;
for (int k = 0; k < 3; k++) { vec4 b = bC[k]; vec4 u = bU[k]; if (b.w <= 0.) continue; vec2 n = vec2(-u.y, u.x) / u.z; float d = dot(r.xz, n); if (abs(d) < 0.001) continue; float t = dot(b.xz - vM.xz, n) / d; if (t <= 0.) continue; vec3 q = vM + r * t; float a = abs(dot(q.xz - b.xz, u.xy) / u.z); float h = abs(q.y - b.y); float fl = 0.03 + 0.05 * t; vu += (1. - smoothstep(-fl, fl, a - u.z)) * (1. - smoothstep(-fl, fl, h - b.w)); }
for (int k = 0; k < 4; k++) { vec4 b = bL[k]; if (b.w <= 0. || r.y < 0.02) continue; float t = (b.y - vM.y) / r.y; if (t <= 0.) continue; float fl = mix(0.55, 0.16, poli) + 0.06 * t; float e = length(vM.xz + r.xz * t - b.xz) / (b.w + fl); lu += exp(-2.5 * e * e); }
vec3 miroir = mix(vec3(MURS_DU_REFLET) * l, dehors, min(1., vu)) + vec3(1., 0.90, 0.72) * (ECLAT_LAMPE * poli * min(1., lu)); c = mix(c, miroir, f * poli);` : ''}
gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
}`;
const METAL = `vec3 rv = reflect(-normalize(vViewPosition), normal); rv = normalize((vec4(rv, 0.) * viewMatrix).xyz); float flou = mix(0.05, 0.55, roughness);
float mur = smoothstep(-0.10 - flou, -0.10 + flou, rv.y), plafond = smoothstep(0.55 - flou, 0.55 + flou, rv.y), fenetre = smoothstep(0.80 - flou, 0.80 + flou, abs(dot(rv.xz, vec2(0.57, 0.82)))) * smoothstep(-0.85, -0.30, rv.y) * (1. - plafond);
vec3 piece = mix(mix(vec3(0.30, 0.27, 0.24), vec3(0.62, 0.61, 0.60), mur), vec3(1., 0.99, 0.97), plafond) + fenetre * vec3(0.62, 0.64, 0.66); float brosse = step(metalness, 0.5);
outgoingLight = mix(outgoingLight + diffuseColor.rgb * 0.16, diffuseColor.rgb * piece * mix(1., 1.25, brosse), mix(0.90, 0.70, brosse)); outgoingLight = min(outgoingLight, mix(vec3(1.), diffuseColor.rgb * 1.33, brosse));`;
/** Ce que voit un reflet : sol, murs, plafond et une fenêtre, à leurs vraies hauteurs (voir `PIECE_VUE`, Swift). */
const PIECE = `vec3 oeilVu = normalize(vViewPosition); vec3 nVue = normalize(normal); vec3 lieu = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz; vec3 rv = (vec4(reflect(-oeilVu, nVue), 0.) * viewMatrix).xyz;
float plat = max(length(rv.xz), 0.05); vec2 cap = rv.xz / plat; float hh = lieu.y + rv.y * 2.6 / plat; float fl = 0.02 + 2.2 * rugueux * rugueux;
vec3 piece = mix(vec3(0.42, 0.37, 0.32), vec3(0.78, 0.76, 0.72) * mix(0.90, 1.0, smoothstep(-0.02 - fl, 0.02 + fl, abs(cap.x) - abs(cap.y))), smoothstep(-fl, fl, hh)); piece = mix(piece, vec3(0.93, 0.92, 0.90), smoothstep(2.5 - fl, 2.5 + fl, hh)); piece += 0.14 * (1. - smoothstep(0.02, 0.10, rugueux)) * smoothstep(-0.01, 0.01, hh) * (1. - smoothstep(0.07, 0.09, hh));
float ecart = abs(dot(cap, vec2(-0.82, 0.57))) * 2.6; float baie = (1. - smoothstep(0.62 - fl, 0.62 + fl, ecart)) * smoothstep(0.95 - fl, 0.95 + fl, hh) * (1. - smoothstep(2.1 - fl, 2.1 + fl, hh)); baie *= mix(smoothstep(0.02, 0.05, ecart), 1., clamp(fl * 8., 0., 1.)); piece += baie * eclat;`;
/**
 * CE QU'UN MIROIR ET UN CARREAU VOIENT : leur vraie pièce (voir `laVraiePiece`, Swift, et `jour_salles`). Le rayon va jusqu'au mur
 * d'en face, dans une boîte : les teintes de la pièce sous sa lumière, ses vraies baies à leur place, ses lampes allumées.
 */
const VRAIE_PIECE = `uniform vec4 sC; uniform vec2 sH; uniform vec3 sM; uniform vec3 sS; uniform vec3 sP; uniform float nuit; uniform vec4 bC[3]; uniform vec4 bU[3]; uniform vec4 bL[4];
vec3 laVraiePiece(vec3 q, vec3 r, float flou) { float tx = (r.x > 0. ? sC.z - q.x : sC.x - q.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x), tz = (r.z > 0. ? sC.w - q.z : sC.y - q.z) / (abs(r.z) < 1e-4 ? 1e-4 : r.z);
  float t = max(0.02, min(abs(tx), abs(tz))); float h = q.y + r.y * t; float f = 0.012 + flou * t; vec3 c = sM * mix(0.93, 1., smoothstep(-0.1 - flou, 0.1 + flou, abs(tz) - abs(tx))) * mix(0.90, 1.05, clamp((h - sH.x) / (sH.y - sH.x), 0., 1.));
  c = mix(sS, c, smoothstep(-f, f, h - sH.x)); c = mix(c, sP, smoothstep(-f, f, h - sH.y));
  for (int k = 0; k < 3; k++) { vec4 b = bC[k], u = bU[k]; if (b.w <= 0.) continue; vec2 n = vec2(-u.y, u.x) / u.z; float d = dot(r.xz, n); if (abs(d) < 0.001) continue; float w = dot(b.xz - q.xz, n) / d; if (w < 0.15 || w > t + 0.6) continue;
    vec3 p = q + r * w; float a = abs(dot(p.xz - b.xz, u.xy) / u.z) - u.z, e = abs(p.y - b.y) - b.w, g = 0.008 + flou * w; float bord = max(a, e);
    vec3 dehors = mix(mix(vec3(0.50, 0.60, 0.42), vec3(0.72, 0.84, 0.95), smoothstep(-0.04 - flou, 0.06 + flou, r.y)) * mix(1.15, 3., step(0.01, flou)), vec3(0.035, 0.05, 0.10), nuit);
    c = mix(c, mix(vec3(0.86, 0.86, 0.84), sM, 0.4 + 0.4 * nuit), 1. - smoothstep(-g, g, bord - 0.05)); c = mix(c, dehors, (1. - smoothstep(-g, g, bord + 0.02)) * mix(smoothstep(0.02, 0.03, abs(dot(p.xz - b.xz, u.xy) / u.z)), 1., max(step(0.05, flou), step(u.z, 0.45)))); }
  for (int k = 0; k < 4; k++) { vec4 b = bL[k]; if (b.w <= 0.) continue; float w = dot(b.xyz - q, r); if (w < 0.05) continue; float e = length(q + r * w - b.xyz) / (b.w + 0.02 + flou * w); c += vec3(1., 0.88, 0.68) * (mix(1.6, 5., step(0.01, flou)) * b.w / (b.w + 0.02 + flou * w) * exp(-2. * e * e * e)); }
  return c; }`;
/** Ce que le nuanceur sait du lieu : le rayon renvoyé, dans la pièce. */
const RENVOI = 'vec3 oeilVu = normalize(vViewPosition); vec3 nVue = normalize(normal); vec3 lieu = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz; vec3 rv = (vec4(reflect(-oeilVu, nVue), 0.) * viewMatrix).xyz;';
/**
 * LES MEUBLES DANS LE MIROIR (voir `jour_reflet`, RoomScanJour.m, et `lesMeublesVus`, Swift) : huit boîtes au plus, du plus
 * près au plus loin. Le rayon entre dans la boîte ; la couleur se lit là où l'œil derrière la glace voyait ce point.
 */
const MEUBLES_VUS = `uniform sampler2D refletVu; uniform vec4 lieux[24]; uniform vec4 rC; uniform vec4 rN; uniform vec4 rU; uniform vec4 rV; uniform vec4 rO;
vec3 lesMeublesVus(vec3 q, vec3 r, vec3 fond, float oeil) { vec4 vu = vec4(0.);
  for (int k = 0; k < 8; k++) { if (float(k) >= rN.w || vu.a > 0.995) break; vec4 a = lieux[k * 3], b = lieux[k * 3 + 1], c = lieux[k * 3 + 2];
    vec2 h = q.xz - a.xy; vec3 o = vec3(dot(h, a.zw), q.y - (b.z + b.w) * 0.5, dot(h, vec2(-a.w, a.z))), v = vec3(dot(r.xz, a.zw), r.y, dot(r.xz, vec2(-a.w, a.z)));
    vec3 inv = 1. / mix(v, vec3(0.0001), step(abs(v), vec3(0.0001))), demi = vec3(b.x, (b.w - b.z) * 0.5, b.y), m = -o * inv, e = abs(inv) * demi;
    float entre = max(0., max(m.x - e.x, max(m.y - e.y, m.z - e.z))), sort = min(m.x + e.x, min(m.y + e.y, m.z + e.z)), point = (oeil + entre) * 0.0012;
    if (sort <= entre) continue;
    vec3 mi = vec3(a.x, (b.z + b.w) * 0.5, a.y) - rC.xyz; float etendue = abs(dot(rN.xz, a.zw)) * demi.x + abs(dot(rN.xz, vec2(-a.w, a.z))) * demi.z + abs(rN.y) * demi.y, devant = max(dot(r, rN.xyz), 0.02), la = entre, recul = 1.; vec2 p = vec2(0.);
    for (int i = 0; i < 4; i++) { vec3 d = q + r * la - rC.xyz; recul = rU.w / (rU.w + dot(d, rN.xyz)); p = (rO.xy + (vec2(dot(d, rU.xyz), dot(d, rV.xyz)) - rO.xy) * recul) / rC.w + c.xy;
      if (c.z < -9999.) break; if (i < 3) { float fond = dot(mi, rN.xyz) + (textureLod(refletVu, (p * 0.25 + c.zw) / rO.zw, 0.).a * 2. - 1.) * etendue; la = clamp((fond - dot(q - rC.xyz, rN.xyz)) / devant, entre, sort); } }
    vec4 t = textureLod(refletVu, p / rO.zw, clamp(log2(point * recul / rC.w), 0., 3.)) * clamp((sort - entre) / (point * 2.5), 0., 1.);
    vu += t * (1. - vu.a); }
  return fond * (1. - vu.a) + vu.rgb; }`;
const MIROIR_VRAI = `{ ${RENVOI} outgoingLight = min(vec3(1.), lesMeublesVus(lieu, rv, laVraiePiece(lieu, rv, 0.), length(vViewPosition)) * vec3(0.93, 0.95, 0.94)); }`;
/** L'émail : net de biais, à peine là de face ; ses joints, eux, restent mats (voir `nuanceurEmail`, Swift). */
const EMAIL = `varying vec3 vC; varying vec2 vJ; varying vec3 vM; uniform sampler2D jour; uniform float marge; void main(){ vec3 c = vC * texture2D(jour, vJ).rgb * marge; vec3 v = normalize(vM - cameraPosition); vec3 n = normalize(cross(dFdx(vM), dFdy(vM))); if (dot(n, v) > 0.) n = -n;
  float fr = 0.07 + 0.55 * pow(1. - clamp(-dot(n, v), 0., 1.), 3.); c = mix(c, laVraiePiece(vM, reflect(v, n), 0.05), fr); gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
}`;
/** Sans jour cuit, la pièce n'est pas connue : le miroir reste neutre, sans fenêtre inventée. */
const MIROIR = `{ float rugueux = 0.; float eclat = 0.; ${PIECE} piece *= 0.86 + 0.14 * smoothstep(0., 1.9, hh);
outgoingLight = min(vec3(1.), piece * vec3(0.90, 0.93, 0.93)); }`;
/** L'épaule : au-delà de huit dixièmes de sa teinte, la clarté monte de moins en moins ; deux plis ne finissent plus au même blanc. */
const EPAULE = `{ vec3 w = vec3(0.30, 0.59, 0.11); float q = dot(outgoingLight, w) / max(dot(diffuseColor.rgb, w), 0.001); if (q > 0.8) outgoingLight *= (0.8 + 0.35 * (1. - exp(-(q - 0.8) / 0.35))) / q; }`;
const LUSTRE = `{ float rugueux = roughness; float poli = clamp(1.25 - 1.8 * rugueux, 0., 1.); if (poli > 0.) { float eclat = 2.4; ${PIECE} float fr; fr = 0.022 + (1. - rugueux) * 0.34 * pow(1. - clamp(dot(nVue, oeilVu), 0., 1.), 5.); outgoingLight = mix(outgoingLight, piece, fr * poli * (1. - 0.55 * dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)))); } }`;
/** Le verre d'un meuble, ligne pour ligne `nuanceurVerreTeinte` (Swift) : il retient un peu, renvoie le ciel de la pièce, et sa tranche est verte. */
const VERRE = `{ vec3 vu = normalize(vViewPosition); vec3 nv = dot(normal, vu) < 0. ? -normal : normal; float x = 1. - clamp(dot(nv, vu), 0., 1.); vec3 t = diffuseColor.rgb;
  float clair = smoothstep(0.02, 0.6, dot(t, vec3(0.30, 0.60, 0.10))); float vert = smoothstep(0.08, 0.16, (t.g - t.r) / max(t.g, 0.001)); float tranche = (1. - clair) * vert;
  float voile = mix(mix(0.32, 0.02 + 0.035 * vert, clair), 0.80, tranche); vec3 dedans = t * mix(vec3(mix(0.9, 0.35, clair)), vec3(0.72, 1.25, 1.02), tranche);
  vec3 rv = (vec4(reflect(-vu, nv), 0.) * viewMatrix).xyz; float plat = max(length(rv.xz), 0.05); float hh = cameraPosition.y - (vec4(vViewPosition, 0.) * viewMatrix).y + rv.y * 2.6 / plat;
  vec3 ciel = mix(vec3(0.30, 0.30, 0.29), vec3(0.76, 0.76, 0.74), smoothstep(-0.9, 1.3, hh)); ciel = mix(ciel, vec3(0.95, 0.95, 0.94), smoothstep(1.7, 3., hh));
  float ecart = abs(dot(rv.xz, vec2(-0.82, 0.57))) * 2.6 / plat; ciel += 1.5 * (1. - smoothstep(0.40, 0.85, ecart)) * smoothstep(0.7, 1.15, hh) * (1. - smoothstep(1.9, 2.5, hh));
  float renvoi = 0.05 + 0.95 * x * x * x * x * x; diffuseColor.a = voile + renvoi * (1. - voile); outgoingLight = (dedans * voile * (1. - renvoi) + ciel * renvoi) / diffuseColor.a; }`;
/** La matière du verre, la même en visite et en maquette. */
export const matiereDuVerre = (R, V, B, soir = false) => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(R, V, B, S), vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${leSoir(VERRE, soir)}\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => `verre${soir}`; return m; };
const TISSU = `{ vec3 nM = normalize((vec4(normal, 0.) * viewMatrix).xyz); float bord = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.); outgoingLight *= 0.81 + 0.15 * nM.y + 0.09 * dot(nM.xz, vec2(0.57, 0.82)); ${EPAULE} outgoingLight = min(outgoingLight + diffuseColor.rgb * 0.16 * bord * bord * bord, diffuseColor.rgb * 1.15); outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.02, 0.72 * step(0.985, roughness)); }`;
let blanc = null;
function imageDuJour(j) { if (!j) { blanc = blanc || new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blanc.needsUpdate = true; return blanc; }
  const t = new THREE.DataTexture(j.pixels, j.largeur, j.hauteur, THREE.RGBAFormat); t.colorSpace = S; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/** Ce qu'une vitre renvoie de la nuit, dans un sol poli (voir `BAIE_LE_SOIR`, Swift). */
const BAIE_LE_SOIR = [0.05, 0.07, 0.12];
const FORCE_SOLEIL = '0.60', MURS_DU_REFLET = '0.80', ECLAT_LAMPE = '2.4';
/** Le soleil des sols, vu de dessus (voir `soleilVuDeDessus`, Swift) : un tapis le lit, lui aussi. */
function soleilVuDeDessus(sols, jour) { const T = []; for (let i = 0, r = 0; i + 6 <= sols.length;) { const n = sols[i + 5]; i += 6; for (let t = 0; t < n; t++, i += 9, r += 6) T.push([i, r]); }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [s] of T) for (let k = 0; k < 3; k++) { x0 = Math.min(x0, sols[s + k * 3]); x1 = Math.max(x1, sols[s + k * 3]); z0 = Math.min(z0, sols[s + k * 3 + 2]); z1 = Math.max(z1, sols[s + k * 3 + 2]); }
  const pas = Math.max(0.05, Math.max(x1 - x0, z1 - z0) / 1024), l = Math.ceil((x1 - x0) / pas), h = Math.ceil((z1 - z0) / pas), vu = new Uint8Array(l * h * 4); const u = jour.uvSols;
  for (const [s, r] of T) { const [ax, , az, bx, , bz, cx, , cz] = Array.from(sols.slice(s, s + 9)); const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(det) < 1e-6) continue;
    const borne = (v, m) => Math.max(0, Math.min(m - 1, Math.floor(v))); for (let b = borne((Math.min(az, bz, cz) - z0) / pas, h); b <= borne((Math.max(az, bz, cz) - z0) / pas, h); b++) for (let a = borne((Math.min(ax, bx, cx) - x0) / pas, l); a <= borne((Math.max(ax, bx, cx) - x0) / pas, l); a++) {
      const x = x0 + (a + 0.5) * pas - cx, z = z0 + (b + 0.5) * pas - cz, p = ((bz - cz) * x + (cx - bx) * z) / det, q = ((cz - az) * x + (ax - cx) * z) / det, w = 1 - p - q; if (p < -0.01 || q < -0.01 || w < -0.01) continue;
      const m = Math.floor((u[r] * p + u[r + 2] * q + u[r + 4] * w) * jour.largeur), n = Math.floor((u[r + 1] * p + u[r + 3] * q + u[r + 5] * w) * jour.hauteur); vu[(b * l + a) * 4] = jour.pixels[(n * jour.largeur + m) * 4 + 3]; } }
  const t = new THREE.DataTexture(vu, l, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { image: t, cadre: new THREE.Vector4(x0, z0, 1 / (l * pas), 1 / (h * pas)) }; }
const refletDe = (reflets, k) => { const r = reflets && reflets[k], q = r ? r.cadre : new Array(20).fill(0); const V4 = (...a) => ({ value: new THREE.Vector4(...a) });
  let t = blancPlein(); if (r && q[18] > 0) { const mipmaps = []; let o = 0; for (let l = q[18], h = q[19], e = 0; e < 4; e++, l /= 2, h /= 2) { mipmaps.push({ data: r.pixels.slice(o, o + l * h * 4), width: l, height: h }); o += l * h * 4; }
    t = new THREE.DataTexture(mipmaps[0].data, q[18], q[19], THREE.RGBAFormat); t.mipmaps = mipmaps; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }
  const lieux = Array.from({ length: 24 }, (_, i) => new THREE.Vector4(...(r ? Array.from(r.lieux).slice(i * 4, i * 4 + 4) : [0, 0, 0, 0])));
  return { refletVu: { value: t }, lieux: { value: lieux }, rC: V4(q[0], q[1], q[2], q[3]), rN: V4(q[4], q[5], q[6], q[7]), rU: V4(q[8], q[9], q[10], q[11]), rV: V4(q[12], q[13], q[14], q[15]), rO: V4(q[16], q[17], q[18], q[19]) }; };
export function batirLaVisite(g, p, jour, { G, sol, bois, uvBois, enVoile }) {
  const pose = (geom, mat, ordre = 0) => { const m = new THREE.Mesh(geom, mat); m.renderOrder = ordre; g.add(m); return m; };
  const carteDuJour = imageDuJour(jour); const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const peau = (deSol, u = {}) => new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, vertexShader: SOMMET, fragmentShader: PEAU(deSol).replaceAll('FORCE_SOLEIL', FORCE_SOLEIL).replaceAll('MURS_DU_REFLET', MURS_DU_REFLET).replaceAll('ECLAT_LAMPE', ECLAT_LAMPE), uniforms: { jour: { value: carteDuJour }, carte: { value: null }, poli: { value: 0 }, marge: { value: jour ? 1.25 : 1 }, dehors: { value: new THREE.Vector3(...(p.soir ? BAIE_LE_SOIR : [2.4, 2.4, 2.4])) }, bC: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, bU: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 0)) }, bL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, ...u } });
  const sallesVues = (() => { const d = p.sols || [], out = []; if (!jour || !jour.salles) return out; for (let i = 0, k = 0; i + 6 <= d.length; k++) { const n = d[i + 5]; i += 6; const tris = d.slice(i, i + n * 9); i += n * 9; const q = jour.salles.slice(k * 15, k * 15 + 15); if (q.length < 15) break; const c = baiesDuSol(jour.baies, tris); const V = (a) => new THREE.Vector3(q[a], q[a + 1], q[a + 2]);
      out.push({ tris, y: q[4], u: { sC: { value: new THREE.Vector4(q[0], q[1], q[2], q[3]) }, sH: { value: new THREE.Vector2(q[4], q[5]) }, sM: { value: V(6) }, sS: { value: V(9) }, sP: { value: V(12) }, nuit: { value: p.soir ? 1 : 0 }, bC: { value: c.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[5])) }, bU: { value: c.map((w) => new THREE.Vector4(w[3], w[4], Math.hypot(w[3], w[4]) || 1, 0)) }, bL: { value: foyersDuSol(p.foyers || [], tris).map((w) => new THREE.Vector4(...w)) } } }); } return out; })();
  /** La pièce devant ce point : le sol dessous, à son étage. */
  const salleDevant = (x, y, z) => sallesVues.findIndex((w) => y > w.y - 0.1 && y < w.y + 4 && surCeSol(w.tris, x, z));
  const lumiere = (n, clarte) => (jour ? 1 : JOUR.ambiance + JOUR.jour * Math.max(0, n.dot(D1)) + JOUR.contre * Math.max(0, n.dot(D2)) + clarte);
  // La maquette du soir : ses trois autres morceaux, cuits à la suite de `maillage`.
  if (jour) { let depuis = (p.maillage || []).length / 2; for (const [cle, cote, voile] of [['orientes', THREE.FrontSide], ['ecorche', THREE.FrontSide, true], ['legers', THREE.DoubleSide]]) { const v = p[cle] || [], pos = [], nor = [], col = []; if (!v.length) continue;
      for (let i = 0; i + 12 <= v.length; i += 12) { a.set(v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]); b.set(v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]); n.crossVectors(a, b).normalize(); for (let k = 0; k < 3; k++) { pos.push(v[i + k * 3], v[i + k * 3 + 1], v[i + k * 3 + 2]); nor.push(n.x, n.y, n.z); col.push(lin(v[i + 9]), lin(v[i + 10]), lin(v[i + 11])); } }
      const geom = G(pos, nor, col, new Array((pos.length / 3) * 2).fill(0)); geom.setAttribute('uvJour', new THREE.Float32BufferAttribute(jour.uvMaillage.slice(depuis, depuis + v.length / 2), 2)); depuis += v.length / 2;
      const mat = peau(false, voile ? { force: { value: 0 } } : {}); mat.side = cote; if (voile) { mat.vertexShader = mat.vertexShader.replace('varying vec3 vM;', 'varying vec3 vM; varying float vVers;').replace('gl_Position', 'vVers = normalize(normalMatrix * normal).z; gl_Position'); mat.fragmentShader = mat.fragmentShader.replace('varying vec3 vM;', 'varying vec3 vM; varying float vVers; uniform float force;').replace('vec4(c, 1.)', 'vec4(c, 1. - 0.85 * force * smoothstep(0.08, 0.5, vVers))'); enVoile(mat, p); }
      const m = pose(geom, mat, voile && p.voile ? 6 : 0); if (mat.userData.avant) m.onBeforeRender = (r, s, c) => mat.userData.avant(c); } }
  { const v = p.maillage || [], pos = [], nor = [], col = [], uj = [], emaux = new Map(); for (let i = 0; i + 12 <= v.length; i += 12) { a.set(v[i + 3] - v[i], v[i + 4] - v[i + 1], v[i + 5] - v[i + 2]); b.set(v[i + 6] - v[i], v[i + 7] - v[i + 1], v[i + 8] - v[i + 2]); n.crossVectors(a, b).normalize(); const l = lumiere(n, JOUR.clarte);
      const email = v[i + 9] >= 2, rgb = [v[i + 9] - (email ? 2 : 0), v[i + 10], v[i + 11]]; const s = email ? salleDevant((v[i] + v[i + 3] + v[i + 6]) / 3 + n.x * 0.12, (v[i + 1] + v[i + 4] + v[i + 7]) / 3, (v[i + 2] + v[i + 5] + v[i + 8]) / 3 + n.z * 0.12) : -1;
      if (s >= 0 && !emaux.has(s)) emaux.set(s, { pos: [], nor: [], col: [], uj: [] }); const w = s >= 0 ? emaux.get(s) : { pos, nor, col, uj };
      for (let k = 0; k < 3; k++) { w.pos.push(v[i + k * 3], v[i + k * 3 + 1], v[i + k * 3 + 2]); w.nor.push(n.x, n.y, n.z); w.col.push(...rgb.map((q) => lin(q) * l)); w.uj.push(jour ? jour.uvMaillage[i / 2 + k * 2] : 0, jour ? jour.uvMaillage[i / 2 + k * 2 + 1] : 0); } }
    const poserPeau = (w, mat) => { const geom = G(w.pos, w.nor, w.col, new Array((w.pos.length / 3) * 2).fill(0)); geom.setAttribute('uvJour', new THREE.Float32BufferAttribute(w.uj, 2)); pose(geom, mat); };
    // Les carreaux émaillés, un lot par pièce carrelée.
    for (const [s, w] of emaux) poserPeau(w, new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, vertexShader: SOMMET, fragmentShader: VRAIE_PIECE + EMAIL, uniforms: { jour: { value: carteDuJour }, marge: { value: 1.25 }, ...sallesVues[s].u } }));
    if (pos.length) poserPeau({ pos, nor, col, uj }, peau(false)); }
  const d = p.sols || []; const haut = new THREE.Vector3(0, 1, 0); let rang = 0;
  for (let i = 0; i < d.length;) { const [m, sens, R, V, B, N] = d.slice(i, i + 6); i += 6; const pos = [], uv = [], nor = [], col = []; const t = teinteReelle([R, V, B], 0.74); const l = lumiere(haut, 0); const [tu, tv] = m === 2 && jour ? [2.4, 2.4] : m === 1 ? [2.6, 1.3] : [0.6, 0.6];
    for (let k = 0; k < N * 3; k++) { const x = d[i + k * 3], y = d[i + k * 3 + 1], z = d[i + k * 3 + 2]; pos.push(x, y, z); nor.push(0, 1, 0); uv.push((sens === 0 ? x : z) / tu, (sens === 0 ? z : x) / tv); col.push(...(m ? [l, l, l] : t.map((c) => lin(c) * l))); }
    const geom = G(pos, nor, col, uv); geom.setAttribute('uvJour', new THREE.Float32BufferAttribute(jour ? jour.uvSols.slice(rang, rang + N * 6) : new Float32Array(N * 6), 2)); rang += N * 6;
    const u = { carte: { value: m ? (m === 2 && jour ? carreaux(t) : sol(m, t)) : blancPlein() }, poli: { value: jour ? (m === 2 ? 1 : m === 1 ? 0.5 : 0) : 0 } };
    if (jour) { const c = baiesDuSol(jour.baies, d.slice(i, i + N * 9)); u.bC = { value: c.map((w) => new THREE.Vector4(w[0], w[1], w[2], w[5])) }; u.bL = { value: foyersDuSol(p.foyers || [], d.slice(i, i + N * 9)).map((w) => new THREE.Vector4(...w)) }; u.bU = { value: c.map((w) => new THREE.Vector4(w[3], w[4], Math.hypot(w[3], w[4]) || 1, 0)) }; }
    i += N * 9; pose(geom, peau(true, u)); }
  const auSoleil = jour && soleilVuDeDessus(d, jour);
  const q = (jour && jour.meubles) || p.meubles || []; const or = (jour && jour.ambres) || []; let premier = 0, miroirs = 0;
  for (let k = 0; k + 8 <= q.length;) { const [brut, R, V, B, ru, me, nS, nI] = q.slice(k, k + 8); k += 8; const c = brut % 100; const pos = [], nor = [], uv = [], col = [];
    for (let i = 0; i < nS; i++) { const o = k + i * 8; pos.push(q[o], q[o + 1], q[o + 2]); nor.push(q[o + 3], q[o + 4], q[o + 5]); uv.push(...(c === 1 ? uvBois(q[o], q[o + 1], q[o + 2], q[o + 7]) : [q[o + 6], q[o + 7]])); const j = c === 9 ? 1 : Math.max(0, Math.min(3, q[o + 6])); const a = or[premier + i] || 0; col.push(j, j * (1 - 0.14 * a), j * (1 - 0.34 * a)); }
    premier += nS; k += nS * 8; const idx = q.slice(k, k + nI); k += nI; const geom = G(pos, nor, col, uv, idx);
    if (c === 9) { pose(geom, new THREE.MeshBasicMaterial({ map: ombre(), transparent: true, depthWrite: false }), 5); continue; }
    if (c === 6) { pose(geom, new THREE.MeshBasicMaterial({ color: p.soir ? new THREE.Color().setRGB(0.06, 0.08, 0.13, S) : new THREE.Color().setRGB(0.8, 0.88, 0.87, S), transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }), 7); continue; }
    // Ce qui éclaire : sa teinte seule (l'iPhone adoucit son bord, voir `nuanceurDiffuseur`).
    if (c === 5) { pose(geom, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(R, V, B, S), vertexColors: true })); continue; }
    if (c === 3) { pose(geom, matiereDuVerre(R, V, B, !!p.soir), 6); continue; }
    const t = [0, 1, 2, 4].includes(c) && me < 0.5 ? teinteReelle([R, V, B], 0.84) : [R, V, B];
    const mat = new THREE.MeshStandardMaterial({ ...(c === 1 ? { map: bois(t) } : { color: new THREE.Color().setRGB(...t, S) }), vertexColors: true, roughness: Math.max(0.2, ru), metalness: me * 0.6, side: c === 4 ? THREE.DoubleSide : THREE.FrontSide });
    // L'environnement à 0,2, puis le plafond de couleur (voir `nuanceurPlafondDesMeubles`).
    // Un métal montre la pièce (voir `nuanceurMetal`, Swift).
    if (me >= 0.99) { const rangMiroir = miroirs++; const de = nS > 0 ? salleDevant(moyenne(pos, 0) + moyenne(nor, 0) * 0.15, moyenne(pos, 1), moyenne(pos, 2) + moyenne(nor, 2) * 0.15) : -1;
      if (de >= 0) { mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, sallesVues[de].u, refletDe(jour.reflets, rangMiroir)); s.fragmentShader = `${VRAIE_PIECE}${MEUBLES_VUS}\n` + s.fragmentShader.replace('#include <opaque_fragment>', `${MIROIR_VRAI}\n#include <opaque_fragment>`); }; mat.customProgramCacheKey = () => 'miroirvrai'; pose(geom, mat); continue; }
      mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${MIROIR}\n#include <opaque_fragment>`); }; mat.customProgramCacheKey = () => 'miroir'; pose(geom, mat); continue; }
    if (me > 0.3 && me < 0.99) { mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${leSoir(METAL, p.soir)}\n#include <opaque_fragment>`); }; mat.customProgramCacheKey = () => `metal${!!p.soir}`; mat.metalness = me; mat.roughness = ru; pose(geom, mat); continue; }
    const plafond = 'outgoingLight = min(outgoingLight + diffuseColor.rgb * 0.16, diffuseColor.rgb * 1.15);';
    const regle = c === 8 ? `outgoingLight = min(mix(diffuseColor.rgb, outgoingLight + diffuseColor.rgb * 0.16, 0.35), diffuseColor.rgb); ${leSoir(LUSTRE, p.soir)}` : c === 4 ? plafond : c === 7 ? `${plafond} outgoingLight += diffuseColor.rgb * 0.22;` : `outgoingLight += diffuseColor.rgb * 0.16; ${c === 2 ? TISSU : `${EPAULE} ${leSoir(LUSTRE, p.soir)}`}`;
    const tapis = auSoleil && c === 2 && pos.some((y, i) => i % 3 === 1 && y > -0.01 && y < 0.04 && nor[i] > 0.8);
    const auTapis = tapis ? `{ vec3 lieu = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz; float a = texture2D(soleil, (lieu.xz - cadre.xy) * cadre.zw).r * step(0.8, (vec4(normal, 0.) * viewMatrix).y); outgoingLight += diffuseColor.rgb * vec3(1., 0.93, 0.80) * (${FORCE_SOLEIL} * smoothstep(0.25, 0.75, a)); }` : '';
    mat.roughness = ru; mat.onBeforeCompile = (s) => { if (tapis) { s.uniforms.soleil = { value: auSoleil.image }; s.uniforms.cadre = { value: auSoleil.cadre }; s.fragmentShader = `uniform sampler2D soleil; uniform vec4 cadre;\n${s.fragmentShader}`; } s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `${regle}${auTapis}\n#include <opaque_fragment>`); };
    mat.customProgramCacheKey = () => `regle${c}${tapis ? 'tapis' : ''}${!!p.soir}`; pose(geom, mat); }
  if (p.aretes && p.aretes.length) { const geom = new THREE.BufferGeometry(); geom.setAttribute('position', new THREE.Float32BufferAttribute(p.aretes, 3)); const l = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: new THREE.Color().setRGB(0.33, 0.31, 0.29, S), transparent: true, opacity: jour ? 0.08 : 0.42, depthWrite: false })); l.renderOrder = 3; g.add(l); }
}
const moyenne = (v, k) => { let s = 0; for (let i = k; i < v.length; i += 3) s += v[i]; return s / (v.length / 3); };
const surCeSol = (tris, x, z) => { for (let t = 0; t + 9 <= tris.length; t += 9) { const s = [0, 1, 2].map((a) => { const i = t + a * 3, j = t + ((a + 1) % 3) * 3; return (tris[j] - tris[i]) * (z - tris[i + 2]) - (tris[j + 2] - tris[i + 2]) * (x - tris[i]); }); if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) return true; } return false; };
/** Les quatre lampes les plus fortes au-dessus de ce sol (voir `foyersDuSol`, Swift). */
function foyersDuSol(foyers, tris) { const l = []; for (let k = 0; k + 12 <= foyers.length; k += 12) { const w = foyers.slice(k, k + 12); if (w[1] - tris[1] > 1.2 && surCeSol(tris, w[0], w[2])) l.push(w); } l.sort((a, b) => b[6] - a[6]); const out = l.slice(0, 4).map((w) => [w[0], w[1], w[2], Math.max(0.06, w[10])]); while (out.length < 4) out.push([0, 0, 0, 0]); return out; }
/** Les trois plus grandes baies dont le jour tombe sur ce sol (voir `baiesDuSol`, Swift). */
function baiesDuSol(baies, tris) { const l = []; for (let k = 0; k + 8 <= baies.length; k += 8) { const w = baies.slice(k, k + 8); if (w[5] <= 0) continue; const x = w[0] + w[6] * 0.25, z = w[2] + w[7] * 0.25; let dedans = false;
    for (let t = 0; t + 9 <= tris.length && !dedans; t += 9) { const s = [0, 1, 2].map((a) => { const i = t + a * 3, j = t + ((a + 1) % 3) * 3; return (tris[j] - tris[i]) * (z - tris[i + 2]) - (tris[j + 2] - tris[i + 2]) * (x - tris[i]); }); dedans = s.every((v) => v >= 0) || s.every((v) => v <= 0); }
    if (dedans) l.push(w); }
  l.sort((a, b) => Math.hypot(b[3], b[4]) * b[5] - Math.hypot(a[3], a[4]) * a[5]); while (l.length < 3) l.push([0, 0, 0, 0, 1, 0, 0, 0]); return l.slice(0, 3); }
let blancDeSol = null; function blancPlein() { if (!blancDeSol) { blancDeSol = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blancDeSol.needsUpdate = true; } return blancDeSol; }
const cartes = new Map();
const toile = (cle, l, h, peindre) => { if (cartes.has(cle)) return cartes.get(cle); const c = document.createElement('canvas'); c.width = l; c.height = h; peindre(c.getContext('2d'), l, h); const t = new THREE.CanvasTexture(c); t.colorSpace = S; t.anisotropy = 8; cartes.set(cle, t); return t; };
export const tirage = (graine) => { let g = BigInt(graine); const M = (1n << 64n) - 1n; return () => { g = (g * 6364136223846793005n + 1442695040888963407n) & M; return Number((g >> 33n) & 0xffffffn) / 0xffffff; }; };
const css = (t, a = 1) => `rgba(${t.map((q) => Math.round(255 * Math.max(0, Math.min(1, q)))).join()},${a})`; const mel = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
/** Seize carreaux de 60 cm, aucun du même ton, joint clair de 3 mm (voir `dessinerLesCarreaux`, Swift). */
function carreaux(t) { const i = toile('carreaux' + t.join(), 1024, 1024, (x) => { const h = tirage(0x3c6ef372fe94f82bn), C = 256; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const ton = (h() - 0.5) * 0.07; const f = ton >= 0 ? mel(t, [1, 1, 1], ton) : mel(t, [0, 0, 0], -ton); x.save(); x.beginPath(); x.rect(a * C, b * C, C, C); x.clip(); x.fillStyle = css(f); x.fillRect(a * C, b * C, C, C);
      for (let k = 0; k < 9; k++) { const r = 40 + h() * 90, px = a * C + h() * C, py = b * C + h() * C, clair = h() < 0.5; const d = x.createRadialGradient(px, py, 0, px, py, r); const q = clair ? [1, 1, 1] : mel(t, [0, 0, 0], 0.5); d.addColorStop(0, css(q, 0.05)); d.addColorStop(1, css(q, 0)); x.fillStyle = d; x.fillRect(a * C, b * C, C, C); } x.restore(); }
    for (let k = 0; k < 4; k++) { x.fillStyle = css(mel(t, [0.42, 0.40, 0.37], 0.42)); x.fillRect(k * C, 0, 2, 1024); x.fillRect(0, k * C, 1024, 2); x.fillStyle = css([1, 1, 1], 0.16); x.fillRect(k * C + 2, 0, 1, 1024); x.fillRect(0, k * C + 2, 1024, 1); } }); i.wrapS = i.wrapT = THREE.RepeatWrapping; i.flipY = false; return i; }
const ombre = () => toile('ombre', 128, 128, (x) => { const d = x.createImageData(128, 128); for (let b = 0; b < 128; b++) for (let a = 0; a < 128; a++) { const u = Math.abs(((a + 0.5) / 128) * 2 - 1), w = Math.abs(((b + 0.5) / 128) * 2 - 1); const r = Math.pow(u ** 4 + w ** 4, 0.25); d.data[(b * 128 + a) * 4 + 3] = Math.pow(Math.max(0, Math.min(1, (1 - r) / 0.25)), 1.6) * 0.55 * 255; } x.putImageData(d, 0, 0); });
/** Le dehors : l'image d'avant (`imageDuCiel`). */
function ciel(fond) { const f = [1, 3, 5].map((i) => parseInt((fond || '#DCE8F4').slice(i, i + 2), 16) / 255);
  return toile('ciel' + fond, 1024, 512, (x) => { const v = (t, ...c) => css(mel(f, c, t)); const d = x.createLinearGradient(0, 0, 0, 512); [[0, v(0.55, 0.4, 0.6, 0.84)], [0.32, v(0.15, 0.62, 0.76, 0.9)], [0.497, v(0.55, 0.93, 0.94, 0.94)], [0.503, css([0.8, 0.81, 0.77])], [0.58, css([0.62, 0.65, 0.56])], [1, css([0.46, 0.5, 0.4])]].forEach(([p, c]) => d.addColorStop(p, c)); x.fillStyle = d; x.fillRect(0, 0, 1024, 512); }); }
/** Le jardin d'une photo de pièce (voir `peindre`, Swift) : collines, arbres, haie, pelouse, terrasse. L'horizon est à 512 ; 5,7 points par degré. */
function dehors(jardin, soir) { return toile(`${jardin ? 'jardin' : 'dehors'}${soir ? 'soir' : ''}`, 1024, 512, (x) => { x.scale(0.5, 0.5); const h = tirage(0x2545f4914f6cdd1dn); const d = x.createLinearGradient(0, 0, 0, 1024);
  [[0, [0.60, 0.75, 0.90]], [0.3, [0.76, 0.86, 0.94]], [0.46, [0.91, 0.94, 0.95]], [0.5, [0.95, 0.955, 0.94]], [0.502, [0.70, 0.76, 0.60]], [0.53, [0.72, 0.78, 0.60]], [0.612, [0.76, 0.81, 0.63]], ...(jardin ? [[0.622, [0.76, 0.81, 0.63]], [0.75, [0.72, 0.77, 0.58]], [1, [0.66, 0.71, 0.53]]] : [[0.622, [0.84, 0.82, 0.78]], [0.75, [0.84, 0.81, 0.77]], [1, [0.77, 0.74, 0.70]]])].forEach(([p, c]) => d.addColorStop(p, css(c))); x.fillStyle = d; x.fillRect(0, 0, 2048, 1024);
  const tache = (cx, cy, r, k, c, a) => { for (const dx of [-2048, 0, 2048]) { if (cx + dx + r < 0 || cx + dx - r > 2048) continue; x.save(); x.translate(cx + dx, cy); x.scale(1, k); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, css(c, a)); g.addColorStop(0.7, css(c, a * 0.9)); g.addColorStop(1, css(c, 0)); x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); x.restore(); } };
  for (let i = 0; i < 9; i++) { const cx = h() * 2048, cy = 250 + h() * 170, large = 70 + h() * 90; for (let k = 0; k < 7; k++) tache(cx + (h() - 0.5) * 2.4 * large, cy + (h() - 0.5) * 16, large * (0.35 + h() * 0.4), 0.26, [1, 1, 1], 0.20); }
  for (const [haut, ample, c] of [[493, 9, [0.74, 0.81, 0.84]], [501, 6, [0.66, 0.74, 0.70]]]) { const p1 = h() * 6.28, p2 = h() * 6.28; x.fillStyle = css(c); x.beginPath(); x.moveTo(0, 520); for (let q = 0; q <= 2048; q += 16) x.lineTo(q, haut - ample * (Math.sin((q / 2048) * 18.85 + p1) + 0.5 * Math.sin((q / 2048) * 43.98 + p2))); x.lineTo(2048, 520); x.fill(); }
  for (let i = 0; i < 90; i++) tache(h() * 2048, 508 - h() * 7, 7 + h() * 9, 0.9, mel([0.52, 0.61, 0.50], [0.66, 0.73, 0.60], h()), 0.8);
  for (let i = 0; i < 13; i++) { const cx = (i + 0.15 + h() * 0.7) * 157.5, loin = h(), haut = 120 - 60 * loin, large = haut * (0.40 + h() * 0.18), pied = 540 - 14 * loin, voile = 0.10 + 0.30 * loin, vif = h();
    x.fillStyle = css(mel([0.44, 0.38, 0.32], [0.80, 0.84, 0.82], voile)); x.fillRect(cx - haut * 0.025, pied - haut * 0.4, haut * 0.05, haut * 0.4);
    const sombre = mel([0.30, 0.39, 0.26], [0.35, 0.41, 0.23], vif), clair = mel([0.66, 0.74, 0.47], [0.74, 0.77, 0.49], vif), ciel = [0.84, 0.88, 0.86];
    tache(cx, pied - haut * 0.60, large * 0.95, (haut * 0.36) / (large * 0.95), mel(mel(sombre, clair, 0.3), ciel, voile), 0.9);
    for (let k = 0; k < 110; k++) { const an = h() * 6.283, ra = Math.sqrt(h()), v = ra * Math.sin(an), u = ra * Math.cos(an); const jour = Math.max(0, Math.min(1, 0.42 - 0.42 * v - 0.25 * u + (h() - 0.5) * 0.6));
      tache(cx + large * u, pied - haut * 0.62 + haut * 0.38 * v, haut * (0.05 + h() * 0.055), 0.85, mel(mel(sombre, clair, jour), ciel, voile), 0.7); } }
  x.fillStyle = css([0.50, 0.58, 0.40]); x.fillRect(0, 529, 2048, 20);
  for (let i = 0; i < 420; i++) { const t = i / 420; tache(h() * 2048, 547 - t * 20 + h() * 3, 5 + h() * 5, 0.8, mel([0.38, 0.47, 0.32], [0.64, 0.71, 0.48], t * 0.7 + h() * 0.3), 0.6); }
  for (let i = 0; i < 60; i++) tache(h() * 2048, 560 + h() * 60, 30 + h() * 60, 0.10, h() < 0.5 ? [0.60, 0.68, 0.46] : [0.86, 0.89, 0.70], 0.35);
  x.fillStyle = css([1, 1, 1], 0.17); x.fillRect(0, 0, 2048, 1024); if (soir) tomberLaNuit(x); }); }
/** Le même dehors, la nuit tombée : tout s'éteint vers le bleu, l'horizon garde une lueur (voir `tomberLaNuit`, Swift). */
function tomberLaNuit(x) { const d = x.createLinearGradient(0, 0, 0, 1024); [[0, [0.05, 0.08, 0.18]], [0.38, [0.09, 0.14, 0.28]], [0.48, [0.22, 0.25, 0.37]], [0.502, [0.34, 0.28, 0.32]], [0.506, [0.06, 0.08, 0.12]], [1, [0.05, 0.06, 0.10]]].forEach(([p, c]) => d.addColorStop(p, css(c)));
  x.globalCompositeOperation = 'multiply'; x.fillStyle = d; x.fillRect(0, 0, 2048, 1024); x.globalCompositeOperation = 'source-over'; }
export function lumieresDeLaVisite(scene, fond, jour = false, jardin = false, soir = false) {
  scene.add(new THREE.AmbientLight('#fff', JOUR.ambiance * pi)); for (const [d, i] of [[D1, JOUR.jour], [D2, JOUR.contre]]) { const l = new THREE.DirectionalLight('#fff', i * pi); l.position.copy(d); scene.add(l); }
  const t = jour ? dehors(jardin, soir) : ciel(fond); t.mapping = THREE.EquirectangularReflectionMapping; scene.background = t;
}
