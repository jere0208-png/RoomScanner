/** LE DESSIN DU BANC : le plan, puis les murs équipés vus de face, à l'échelle. En SVG, sans navigateur. */
import { FIXTURES, postsOf, type Fixture, type FixtureKind } from '../../src/geometry/electrical';
import type { WallSeg } from '../../src/geometry/floorplan';
import { battantsDesPortes } from '../../src/geometry/passage';
import type { Installation } from './installer';
import type { PlanDuBanc } from './logements';
import { COULEUR, coins, esc, estOuvert, f, repere } from './petits';

const MOT: Partial<Record<FixtureKind, string>> = { prise: '', prise20: '20', prise32: '32', rj45: 'RJ', tv: 'TV', inter: 'I', va: 'V', volet: 'VR', tableau: 'TAB', sortieCable: 'SC' };
const nom = (k: FixtureKind) => ({ prise: '1', prise2: '2', prise3: '3', rj45: 'RJ', rj2: 'RJ RJ', rjPrise: 'RJ+1', rjPrise2: 'RJ+2', tv: 'TV', tvPrise: 'TV+1', inter: 'I', va: 'VV', volet: 'VR', prise20: '20A', prise32: '32A', tableau: 'TAB' })[k as string] ?? k;

function dessinPlan(plan: PlanDuBanc, r: Installation, W: number): { svg: string; h: number } {
  const xs = plan.walls.flatMap((w) => [w.a.x, w.b.x]);
  const zs = plan.walls.flatMap((w) => [w.a.z, w.b.z]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const e = Math.min((W - 90) / (x1 - x0), 130);
  const h = (z1 - z0) * e + 90;
  const X = (p: { x: number; z: number }) => ({ x: (W - (x1 - x0) * e) / 2 + (p.x - x0) * e, z: 45 + (p.z - z0) * e });
  const pts = (l: { x: number; z: number }[]) => l.map(X).map((q) => `${f(q.x)},${f(q.z)}`).join(' ');
  const o: string[] = [];
  for (const m of plan.objects) {
    o.push(`<polygon points="${pts(coins(m))}" fill="${m.height > 1.9 ? '#D5D8DD' : '#F1F3F5'}" stroke="#ADB5BD"/>`);
    const q = X({ x: m.transform[12], z: m.transform[14] });
    o.push(`<text x="${f(q.x)}" y="${f(q.z + 3)}" font-size="9" fill="#868E96" text-anchor="middle">${esc(m.modele.slice(0, 13))}</text>`);
  }
  for (const w of plan.walls) o.push(`<polyline points="${pts([w.a, w.b])}" stroke="#343A40" stroke-width="4" stroke-linecap="square"/>`);
  for (const w of plan.openings) o.push(`<polyline points="${pts([w.a, w.b])}" stroke="${w.type === 'window' ? '#4DABF7' : '#fff'}" stroke-width="7"/>`);
  for (const b of battantsDesPortes(plan.openings, plan.walls, plan.rooms as never)) {
    const [k, a, c] = [X(b.pivot), X(b.ferme), X(b.ouvert)];
    o.push(`<path d="M${f(k.x)} ${f(k.z)}L${f(c.x)} ${f(c.z)}A${f(b.r * e)} ${f(b.r * e)} 0 0 ${(c.x - k.x) * (a.z - k.z) - (c.z - k.z) * (a.x - k.x) > 0 ? 1 : 0} ${f(a.x)} ${f(a.z)}" fill="none" stroke="#868E96"/>`);
  }
  for (const c of r.ceiling) {
    const q = X(c.at);
    for (const id of c.commands ?? []) {
      const g = r.fixtures.find((x) => x.id === id);
      const w = g && plan.walls.find((x) => x.id === g.wallId);
      if (!g || !w) continue;
      const R = repere(w, g.side);
      const p = X({ x: w.a.x + R.u.x * g.along + R.n.x * 0.12, z: w.a.z + R.u.z * g.along + R.n.z * 0.12 });
      o.push(`<line x1="${f(q.x)}" y1="${f(q.z)}" x2="${f(p.x)}" y2="${f(p.z)}" stroke="#2F9E44" stroke-dasharray="4 4"/>`);
    }
    o.push(`<circle cx="${f(q.x)}" cy="${f(q.z)}" r="8" fill="#fff" stroke="#E0A100" stroke-width="2"/><text x="${f(q.x)}" y="${f(q.z + 3)}" font-size="8" text-anchor="middle">${c.kind.slice(0, 3)}</text>`);
  }
  // Une étiquette par appareil, écartée du mur ; deux au même axe s'empilent vers la pièce.
  const pris: { x: number; z: number }[] = [];
  for (const g of [...r.fixtures].sort((a, b) => a.height - b.height)) {
    const w = plan.walls.find((x) => x.id === g.wallId);
    if (!w) continue;
    const R = repere(w, g.side);
    let d = 0.13;
    let q = { x: 0, z: 0 };
    for (; d < 1; d += 0.14) {
      q = X({ x: w.a.x + R.u.x * g.along + R.n.x * d, z: w.a.z + R.u.z * g.along + R.n.z * d });
      if (!pris.some((p) => Math.abs(p.x - q.x) < 25 && Math.abs(p.z - q.z) < 13)) break;
    }
    pris.push(q);
    const t = nom(g.kind) + (g.usage ? ` ${g.usage}` : '') + (g.height > 0.4 && socle(g) ? '↑' : '');
    const c = COULEUR[postsOf(g.kind)[0]] ?? '#495057';
    const l = Math.max(16, t.length * 6 + 6);
    o.push(`<rect x="${f(q.x - l / 2)}" y="${f(q.z - 7)}" width="${f(l)}" height="14" rx="3" fill="${r.neuves.has(g.id) ? c : '#fff'}" stroke="${c}"/><text x="${f(q.x)}" y="${f(q.z + 3.5)}" font-size="10" font-weight="700" fill="${r.neuves.has(g.id) ? '#fff' : c}" text-anchor="middle">${t}</text>`);
  }
  return { svg: o.join(''), h };
}
const socle = (g: Fixture) => postsOf(g.kind).includes('prise');

/** Un mur vu de la pièce : meubles devant, baies, et les plaques à leur vraie taille. */
function dessinMur(plan: PlanDuBanc, r: Installation, w: WallSeg, side: 1 | -1, W: number): string {
  const R = repere(w, side);
  const e = Math.min(110, (W - 30) / R.L);
  const sol = w.yCenter - w.height / 2;
  // La gauche de qui regarde : le sens du segment dépend de la face.
  const sens = side;
  const x = (t: number) => 15 + (sens > 0 ? t : R.L - t) * e;
  const y = (h: number) => 24 + (w.height - h) * e;
  const o: string[] = [`<rect x="15" y="24" width="${f(R.L * e)}" height="${f(w.height * e)}" fill="#FBFAF7" stroke="#343A40"/>`];
  const boite = (t0: number, t1: number, h0: number, h1: number, style: string) => `<rect x="${f(Math.min(x(t0), x(t1)))}" y="${f(y(h1))}" width="${f(Math.abs(x(t1) - x(t0)))}" height="${f((h1 - h0) * e)}" ${style}/>`;
  for (const q of plan.openings) {
    const t = [q.a, q.b].map((p) => ({ t: (p.x - w.a.x) * R.u.x + (p.z - w.a.z) * R.u.z, d: Math.abs((p.x - w.a.x) * R.n.x + (p.z - w.a.z) * R.n.z) }));
    if (t.some((v) => v.d > 0.25) || !estOuvert(t.map((v) => v.t), R.L)) continue;
    const b = q.yCenter - q.height / 2 - sol;
    o.push(boite(Math.min(t[0].t, t[1].t), Math.max(t[0].t, t[1].t), b, b + q.height, `fill="${q.type === 'window' ? '#D0EBFF' : '#E9ECEF'}" stroke="#868E96"`));
  }
  const devant = plan.objects
    .map((m) => ({ m, c: coins(m).map((p) => ({ t: (p.x - w.a.x) * R.u.x + (p.z - w.a.z) * R.u.z, d: (p.x - w.a.x) * R.n.x + (p.z - w.a.z) * R.n.z })) }))
    .filter(({ c }) => Math.min(...c.map((v) => v.d)) > -0.3 && Math.min(...c.map((v) => v.d)) < 0.6 && estOuvert(c.map((v) => v.t), R.L));
  for (const { m, c } of devant) {
    const b = m.transform[13] - m.height / 2 - sol;
    const [t0, t1] = [Math.max(0, Math.min(...c.map((v) => v.t))), Math.min(R.L, Math.max(...c.map((v) => v.t)))];
    const teinte = m.category === 'sink' ? '#A5D8FF' : m.category === 'stove' ? '#FFC9C9' : '#DEE2E6';
    o.push(boite(t0, t1, b, b + m.height, `fill="${teinte}" fill-opacity=".7" stroke="#ADB5BD"`));
    o.push(`<text x="${f((x(t0) + x(t1)) / 2)}" y="${f(y(b + m.height / 2))}" font-size="8" fill="#868E96" text-anchor="middle">${m.modele.slice(0, 12)}</text>`);
  }
  for (const g of r.fixtures.filter((q) => q.wallId === w.id && q.side === side)) {
    const p = postsOf(g.kind);
    const l = FIXTURES[g.kind].w;
    const c = COULEUR[p[0]] ?? '#495057';
    const hh = g.kind === 'tableau' ? 0.4 : 0.08;
    o.push(boite(g.along - l / 2, g.along + l / 2, g.height - hh / 2, g.height + hh / 2, `fill="${r.neuves.has(g.id) ? '#fff' : '#FFE8CC'}" stroke="${c}" stroke-width="1.6"`));
    p.forEach((k, i) => {
      const cx = x(g.along) + (i - (p.length - 1) / 2) * 0.071 * e;
      o.push(MOT[k] ? `<text x="${f(cx)}" y="${f(y(g.height) + 2.5)}" font-size="6.5" text-anchor="middle" font-weight="700" fill="${COULEUR[k] ?? '#333'}">${MOT[k]}</text>` : `<circle cx="${f(cx)}" cy="${f(y(g.height))}" r="2.4" fill="none" stroke="${COULEUR[k]}" stroke-width="1.4"/>`);
    });
    if (g.usage) o.push(`<text x="${f(x(g.along))}" y="${f(y(g.height) - 7)}" font-size="8" text-anchor="middle" fill="${c}">${g.usage}</text>`);
  }
  o.push(`<text x="15" y="17" font-size="12" font-weight="700" fill="#343A40">${esc(plan.rooms.find((q) => q.id === w.roomId)?.name ?? '')} · mur ${w.id.split('-m')[1]}</text>`);
  return o.join('');
}

export function feuille(titre: string, plan: PlanDuBanc, r: Installation): string {
  const W = 1500;
  const p = dessinPlan(plan, r, W);
  const cm = 490;
  const murs = plan.walls.flatMap((w) => ([1, -1] as const).filter((s) => r.fixtures.some((g) => g.wallId === w.id && g.side === s)).map((s) => dessinMur(plan, r, w, s, cm)));
  const lignes = [...r.rapport, ...r.constats.filter((c) => c.severity === 'alerte').map((c) => `ALERTE ${c.message}`)];
  const y0 = 44 + lignes.length * 19;
  const H = y0 + p.h + Math.ceil(murs.length / 3) * 310 + 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f(H)}" font-family="DejaVu Sans" fill="none"><rect width="100%" height="100%" fill="#fff"/><text x="15" y="27" font-size="20" font-weight="700" fill="#000">${esc(titre)}</text>${lignes.map((l, i) => `<text x="15" y="${48 + i * 19}" font-size="13.5" fill="${l.startsWith('ALERTE') ? '#C92A2A' : '#333'}">${esc(l)}</text>`).join('')}<g transform="translate(0 ${y0})">${p.svg}</g>${murs.map((m, i) => `<g transform="translate(${(i % 3) * 500} ${f(y0 + p.h + Math.floor(i / 3) * 310)})">${m}</g>`).join('')}</svg>`;
}
