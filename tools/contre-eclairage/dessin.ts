/** MON DESSIN, fait sur ce qui est POSÉ (pas sur ce qui est proposé) : cotes aux murs, noms, interrupteur. */
import type { Pt } from '../../src/geometry/floorplan';
import { facePoint, faceX, wallFace } from '../../src/geometry/electrical';
import { empriseDe, modeleDe } from '../../src/geometry/luminaires';
import type { PlanAEclairer, PoseDEclairage } from '../../src/geometry/pieceAEclairer';
import { toFootprint } from '../../src/geometry/floorplan';
import { battantsDesPortes } from '../../src/geometry/passage';
import { wetZones } from '../../src/geometry/volumes';

const f = (n: number) => n.toFixed(1);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const COUL: Record<string, string> = { spot: '#E8590C', dcl: '#1971C2', led: '#9C36B5', applique: '#2F9E44' };

export function posee(plan: PlanAEclairer, pose: PoseDEclairage | null, titre: string, sous: string, W = 520, H = 520): string {
  const c = plan.walls.flatMap((w) => [w.a, w.b]);
  const [x0, x1, z0, z1] = [Math.min(...c.map((p) => p.x)), Math.max(...c.map((p) => p.x)), Math.min(...c.map((p) => p.z)), Math.max(...c.map((p) => p.z))];
  const haut = H - 78;
  const e = Math.min((W - 40) / (x1 - x0), (haut - 24) / (z1 - z0), 190);
  const t = (p: Pt) => ({ x: W / 2 + (p.x - (x0 + x1) / 2) * e, y: haut / 2 + (p.z - (z0 + z1) / 2) * e });
  const poly = (ps: Pt[]) => ps.map(t).map((q) => `${f(q.x)},${f(q.y)}`).join(' ');
  const o = [`<rect width="${W}" height="${H}" fill="#fff" stroke="#ddd"/>`];
  const sol = plan.walls[0].yCenter - plan.walls[0].height / 2;
  o.push(`<polygon points="${poly(plan.walls.map((w) => w.a))}" fill="#FAF9F6"/>`);
  for (const z of wetZones(plan.objects, sol)) o.push(`<polygon points="${poly(z.pts)}" fill="#A5D8FF" fill-opacity=".5"/>`);
  for (const ob of [...plan.objects].sort((a, b) => a.height - b.height)) {
    const m = toFootprint(ob);
    const [k, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
    const q = (a: number, b: number) => ({ x: m.cx + (k * a * m.width - s * b * m.depth) / 2, z: m.cz + (s * a * m.width + k * b * m.depth) / 2 });
    o.push(`<polygon points="${poly([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)])}" fill="${m.height > 1.55 ? '#C9CED6' : '#E7E9EC'}" stroke="#868E96"/><polyline points="${poly([q(-1, -1), q(1, -1)])}" stroke="#495057" stroke-width="3"/>`);
    const p = t({ x: m.cx, z: m.cz });
    o.push(`<text x="${f(p.x)}" y="${f(p.y + 3)}" font-size="9" text-anchor="middle" fill="#868E96">${esc((ob.modele ?? '').slice(0, 14))}</text>`);
  }
  for (const w of plan.walls) o.push(`<polyline points="${poly([w.a, w.b])}" stroke="${w.height < 1.9 ? '#ADB5BD' : '#212529'}" stroke-width="5"/>`);
  for (const w of plan.openings) o.push(`<polyline points="${poly([w.a, w.b])}" stroke="${w.type === 'window' ? '#4DABF7' : '#fff'}" stroke-width="5"/>`);
  for (const b of battantsDesPortes(plan.openings, plan.walls, plan.rooms)) {
    const [k, a, d] = [t(b.pivot), t(b.ferme), t(b.ouvert)];
    o.push(`<path d="M${f(a.x)} ${f(a.y)}A${f(b.r * e)} ${f(b.r * e)} 0 0 ${(a.x - k.x) * (d.y - k.y) - (a.y - k.y) * (d.x - k.x) > 0 ? 1 : 0} ${f(d.x)} ${f(d.y)}L${f(k.x)} ${f(k.y)}" fill="none" stroke="#ADB5BD"/>`);
  }
  for (const q of plan.ceiling) { const p = t(q.at); o.push(`<rect x="${f(p.x - 8)}" y="${f(p.y - 8)}" width="16" height="16" fill="#fff" stroke="#E03131" stroke-width="2"/><text x="${f(p.x)}" y="${f(p.y + 3)}" font-size="7" text-anchor="middle" fill="#E03131">${q.kind.slice(0, 4)}</text>`); }
  const lum: string[] = [];
  for (const q of pose?.ceiling ?? []) {
    const p = t(q.at);
    const col = COUL[q.kind];
    if (q.luminaire) lum.push(`${modeleDe(q.luminaire.modele)?.nom}${q.luminaire.taille ? ` ø${Math.round(q.luminaire.taille * 100)}` : ''}${q.luminaire.descente ? ` ↓${Math.round(q.luminaire.descente * 100)}` : ''}`);
    if (q.trace) { o.push(`<${q.ferme ? 'polygon' : 'polyline'} points="${poly(q.trace)}" fill="none" stroke="${col}" stroke-width="3" stroke-dasharray="7 3"/>`); continue; }
    const em = q.luminaire ? empriseDe(q.luminaire) : { long: 0.1 };
    if (q.kind === 'spot') {
      o.push(`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="6" fill="${col}"/>`);
      o.push(`<text x="${f(p.x + 8)}" y="${f(p.y - 6)}" font-size="8.5" fill="#343A40">${(q.at.x - x0).toFixed(2)};${(q.at.z - z0).toFixed(2)}</text>`);
    } else {
      const m = modeleDe(q.luminaire?.modele);
      if (m?.long) o.push(`<rect x="${f((-em.long * e) / 2)}" y="-4" width="${f(em.long * e)}" height="8" fill="${col}" fill-opacity=".6" stroke="${col}" transform="translate(${f(p.x)} ${f(p.y)}) rotate(${f(((q.luminaire?.angle ?? 0) * 180) / Math.PI)})"/>`);
      else o.push(`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f((em.long * e) / 2)}" fill="${col}" fill-opacity=".25" stroke="${col}" stroke-width="2"/>`);
      o.push(`<text x="${f(p.x)}" y="${f(p.y + (em.long * e) / 2 + 10)}" font-size="8.5" text-anchor="middle" fill="#343A40">${(q.at.x - x0).toFixed(2)};${(q.at.z - z0).toFixed(2)}</text>`);
    }
  }
  const mur = new Map(plan.walls.map((w) => [w.id, w]));
  for (const q of pose?.fixtures ?? []) {
    const face = wallFace(mur.get(q.wallId)!, undefined, q.side);
    const p = t(facePoint(face, faceX(face, q.along), 0.06));
    if (q.kind === 'applique') { o.push(`<path d="M${f(p.x - 7)} ${f(p.y)}L${f(p.x)} ${f(p.y - 7)}L${f(p.x + 7)} ${f(p.y)}L${f(p.x)} ${f(p.y + 7)}Z" fill="${COUL.applique}"/><text x="${f(p.x + 8)}" y="${f(p.y + 10)}" font-size="8.5">h${q.height.toFixed(2)}</text>`); if (q.luminaire) lum.push(`${modeleDe(q.luminaire.modele)?.nom}${q.luminaire.taille ? ` ø${Math.round(q.luminaire.taille * 100)}` : ''}`); }
    else o.push(`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="5" fill="#fff" stroke="#212529" stroke-width="2"/>`);
  }
  o.push(`<text x="10" y="${haut + 12}" font-size="16" font-weight="700">${esc(titre)}</text>`);
  const lignes = ['']; for (const m of sous.split(' ')) if ((lignes[lignes.length - 1] + m).length > 74) lignes.push(m); else lignes[lignes.length - 1] += `${m} `;
  lignes.slice(0, 3).forEach((l, i) => o.push(`<text x="10" y="${haut + 29 + i * 14}" font-size="12" fill="#333">${esc(l)}</text>`));
  const n = new Map<string, number>(); for (const x of lum) n.set(x, (n.get(x) ?? 0) + 1);
  o.push(`<text x="10" y="${H - 6}" font-size="11" fill="#1971C2">${esc([...n].map(([k, v]) => `${v}× ${k}`).join(' · '))}</text>`);
  return o.join('');
}

export function planche(titre: string, vs: string[], col = 4, W = 520, H = 520): string {
  const c = Math.max(1, Math.min(col, vs.length));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * c}" height="${H * Math.ceil(vs.length / c) + 34}" font-family="Inter,DejaVu Sans"><rect width="100%" height="100%" fill="#fff"/><text x="10" y="24" font-size="19" font-weight="700">${esc(titre)}</text>${vs.map((s, i) => `<g transform="translate(${(i % c) * W} ${34 + Math.floor(i / c) * H})">${s}</g>`).join('')}</svg>`;
}
