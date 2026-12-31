/** LE DESSIN DU BANC : une pièce, ses meubles, une proposition et ses faisceaux. En SVG, sans navigateur. */
import { faisceauAuSol } from '../../src/geometry/dessinEclairage';
import { empriseDe, modeleDe } from '../../src/geometry/luminaires';
import type { Pt } from '../../src/geometry/floorplan';
import type { PieceAEclairer, PropositionDEclairage } from '../../src/geometry/propositionsLumiere';

const COULEUR = { general: '#E0A100', tache: '#D9480F', ambiance: '#7048E8' };
let cle = 0;
const f = (n: number) => n.toFixed(1);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** `W`×`Hh` : la vignette. Le titre et la phrase tiennent dessous. */
export function vignette(piece: PieceAEclairer, p: PropositionDEclairage | null, W = 420, Hh = 400): string {
  const xs = piece.contour.map((q) => q.x);
  const zs = piece.contour.map((q) => q.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const haut = Hh - 74;
  const e = Math.min((W - 40) / (x1 - x0), (haut - 30) / (z1 - z0), 95);
  const t = (q: Pt): Pt => ({ x: W / 2 + (q.x - (x0 + x1) / 2) * e, z: haut / 2 + (q.z - (z0 + z1) / 2) * e });
  const poly = (pts: Pt[]) => pts.map(t).map((q) => `${f(q.x)},${f(q.z)}`).join(' ');
  const o: string[] = [`<rect width="${W}" height="${Hh}" fill="#fff"/>`];
  o.push(`<polygon points="${poly(piece.contour)}" fill="#F6F5F1" stroke="#26282C" stroke-width="5" stroke-linejoin="round"/>`);
  if (piece.plafondEn) {
    for (let x = x0; x < x1; x += 0.2) for (let z = z0; z < z1; z += 0.2) {
      if (piece.plafondEn({ x, z }) < piece.hauteur - 0.08) { const q = t({ x, z }); o.push(`<circle cx="${f(q.x)}" cy="${f(q.z)}" r="1.5" fill="#B9C3CF"/>`); }
    }
  }
  for (const m of piece.meubles ?? []) {
    const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: m.cx + (c * a * m.width - s * b * m.depth) / 2, z: m.cz + (s * a * m.width + c * b * m.depth) / 2 }));
    o.push(`<polygon points="${poly(coins)}" fill="${m.haut > 1.9 ? '#D5D8DD' : '#ECEDEF'}" stroke="#A9AEB6"/>`);
    const q = t({ x: m.cx, z: m.cz });
    o.push(`<text x="${f(q.x)}" y="${f(q.z + 3)}" font-size="8" fill="#8A9099" text-anchor="middle">${esc((m.modele ?? m.category).slice(0, 12))}</text>`);
  }
  for (const q of piece.ouvertures) {
    const [a, b] = [t(q.a), t(q.b)];
    o.push(`<line x1="${f(a.x)}" y1="${f(a.z)}" x2="${f(b.x)}" y2="${f(b.z)}" stroke="${q.type === 'window' ? '#7FC4EE' : '#fff'}" stroke-width="5"/>`);
  }
  for (const b of piece.battants ?? []) {
    const [k, a, c] = [t(b.pivot), t(b.ferme), t(b.ouvert)];
    o.push(`<path d="M${f(k.x)} ${f(k.z)}L${f(c.x)} ${f(c.z)}Q${f(a.x + c.x - k.x)} ${f(a.z + c.z - k.z)} ${f(a.x)} ${f(a.z)}" fill="none" stroke="#A9AEB6" stroke-dasharray="3 3"/>`);
  }
  for (const z of piece.zonesHumides ?? []) o.push(`<polygon points="${poly(z.pts)}" fill="#7FC4EE" fill-opacity=".18"/>`);
  o.push(`<clipPath id="k${++cle}"><polygon points="${poly(piece.contour)}"/></clipPath><g clip-path="url(#k${cle})">`);
  for (const q of p?.points ?? []) {
    const c = COULEUR[q.couche];
    const h = faisceauAuSol(q, piece.hauteur);
    const k = t(q.at);
    if (h.trace) o.push(`<polyline points="${poly(h.trace)}" fill="none" stroke="#FFC94D" stroke-opacity=".4" stroke-width="${f(h.rayon * 2 * e)}" stroke-linejoin="round"/><polyline points="${poly(h.trace)}" fill="none" stroke="${c}" stroke-width="2.5"/>`);
    else o.push(`<circle cx="${f(k.x)}" cy="${f(k.z)}" r="${f(h.rayon * e)}" fill="#FFC94D" fill-opacity=".22"/>`);
  }
  o.push('</g>');
  for (const q of piece.plafond ?? []) { const k = t(q.at); o.push(`<circle cx="${f(k.x)}" cy="${f(k.z)}" r="8" fill="#fff" stroke="#2F9E44" stroke-width="2"/><text x="${f(k.x)}" y="${f(k.z + 3)}" font-size="8" text-anchor="middle" fill="#2F9E44">${q.kind.slice(0, 3)}</text>`); }
  for (const q of p?.points ?? []) {
    if (q.trace) continue;
    const c = COULEUR[q.couche];
    const k = t(q.at);
    const em = empriseDe(q.luminaire);
    const m = modeleDe(q.luminaire.modele)!;
    if (q.mur) o.push(`<circle cx="${f(k.x + q.mur.nx * 6)}" cy="${f(k.z + q.mur.nz * 6)}" r="6" fill="${c}"/>`);
    else if (m.long) o.push(`<rect x="${f(-em.long * e / 2)}" y="-4" width="${f(em.long * e)}" height="8" rx="3" fill="${c}" transform="translate(${f(k.x)} ${f(k.z)}) rotate(${f(((q.luminaire.angle ?? 0) * 180) / Math.PI)})"/>`);
    else if (q.kind === 'spot') o.push(`<circle cx="${f(k.x)}" cy="${f(k.z)}" r="4.5" fill="${c}" stroke="#fff"/>`);
    else o.push(`<circle cx="${f(k.x)}" cy="${f(k.z)}" r="${f(Math.max(6, (em.long * e) / 2))}" fill="#fff" fill-opacity=".85" stroke="${c}" stroke-width="3"/>`);
  }
  if (p) {
    o.push(`<text x="12" y="${haut + 14}" font-size="16" font-weight="700" fill="#1B1D20">${esc(p.nom)}</text>`);
    o.push(`<text x="${W - 12}" y="${haut + 14}" font-size="13" text-anchor="end" fill="#667">${p.note} · ${p.lux} lx · ${p.creux}</text>`);
    const mots = p.raison.split(' ');
    const lignes: string[] = [''];
    for (const w of mots) if ((lignes[lignes.length - 1] + w).length > 62) lignes.push(w); else lignes[lignes.length - 1] += (lignes[lignes.length - 1] ? ' ' : '') + w;
    lignes.forEach((l, i) => o.push(`<text x="12" y="${haut + 32 + i * 15}" font-size="12.5" fill="#444">${esc(l)}</text>`));
    const lum = [...new Set(p.points.map((q) => `${modeleDe(q.luminaire.modele)?.nom}${q.luminaire.taille ? ` ${Math.round(q.luminaire.taille * 100)}` : ''}${q.luminaire.descente ? `↓${Math.round(q.luminaire.descente * 100)}` : ''}${q.luminaire.intensite ? ` ${Math.round(q.luminaire.intensite * 100)}%` : ''}`))].join(' · ');
    o.push(`<text x="12" y="${Hh - 5}" font-size="11" fill="#8A9099">${esc(lum)}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" font-family="Inter">${o.join('')}</svg>`;
}

/** Toutes les propositions d'une pièce sur une feuille. */
export function feuille(titre: string, piece: PieceAEclairer, ps: PropositionDEclairage[], colonnes = 4): string {
  const [W, H] = [420, 400];
  const n = Math.max(1, ps.length);
  const c = Math.min(colonnes, n);
  const L = Math.ceil(n / c);
  const v = ps.length ? ps.map((p) => vignette(piece, p, W, H)) : [vignette(piece, null, W, H)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * c}" height="${H * L + 36}" font-family="Inter"><rect width="100%" height="100%" fill="#fff"/><text x="12" y="25" font-size="19" font-weight="700">${esc(titre)}</text>${v.map((s, i) => `<g transform="translate(${(i % c) * W} ${36 + Math.floor(i / c) * H})">${s}</g>`).join('')}</svg>`;
}
