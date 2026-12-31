/**
 * UNE PIÈCE PAR IMAGE, FAITE POUR UN TÉLÉPHONE : le plan de la pièce en grand,
 * puis chaque mur équipé vu de face, avec des mots et non des clés de code.
 */
import { catalogItem } from '../../src/geometry/catalogue';
import { FIXTURES, postsOf, socketsOf, type Fixture } from '../../src/geometry/electrical';
import type { WallSeg } from '../../src/geometry/floorplan';
import { battantsDesPortes } from '../../src/geometry/passage';
import type { Installation } from './installer';
import type { PlanDuBanc } from './logements';
import { COULEUR, coins, esc, estOuvert, f, repere } from './petits';

const W = 1000;
const SIGLES: Record<string, string> = { LV: 'Lave-vaisselle', LL: 'Lave-linge', SL: 'Sèche-linge', FO: 'Four', PL: 'Plaque', FRI: 'Frigo', CG: 'Congélateur', H: 'Hotte', MI: 'Micro-ondes', CU: 'Chauffe-eau', SS: 'Sèche-serv.' };
const MOTS: Record<string, string> = { prise: 'Simple', prise2: 'Double', prise3: 'Triple', prise4: 'Quadruple', rj45: 'RJ45', rj2: '2 RJ45', rjPrise: 'RJ45+1', rjPrise2: 'RJ45+2', tv: 'TV', tvPrise: 'TV+1', inter: 'Inter', va: 'Va-et-vient', volet: 'Volet', prise20: '20 A', prise32: '32 A', tableau: 'Tableau' };
/** Deux doubles sous une même plaque se lisent « Quadruple ». */
const lire = (l: Fixture[]): Fixture[] =>
  l.flatMap((g) => {
    const lot = g.group && g.kind === 'prise2' ? l.filter((x) => x.group === g.group && x.kind === 'prise2' && !x.usage) : [g];
    if (lot.length < 2) return [g];
    return lot[0] === g ? [{ ...g, along: (g.along + lot[1].along) / 2, kind: 'prise4' as Fixture['kind'] }] : [];
  });
const mot = (g: Fixture) => (g.usage ? SIGLES[g.usage] ?? g.usage : MOTS[g.kind] ?? g.kind);
const coul = (g: Fixture) => COULEUR[(postsOf(g.kind) ?? ['prise'])[0]] ?? '#495057';
const texte = (x: number, y: number, t: string, taille: number, c = '#212529', gras = false, ancre = 'middle') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${taille}" fill="${c}"${gras ? ' font-weight="700"' : ''} text-anchor="${ancre}">${esc(t)}</text>`;

/** Le nom du meuble, sur les lignes qu'il faut pour tenir dans sa largeur. */
function nommer(cle: string, x: number, y: number, largeur: number, haut: number, taille = 19): string {
  const lignes: string[] = [];
  for (const m of (catalogItem(cle)?.label ?? cle).split(' ')) {
    const d = lignes.length - 1;
    if (d >= 0 && (lignes[d].length + m.length + 1) * taille * 0.56 < largeur) lignes[d] += ` ${m}`;
    else lignes.push(m);
  }
  const t = Math.min(taille, largeur / (Math.max(...lignes.map((l) => l.length)) * 0.56), haut / lignes.length);
  if (t < 11) return '';
  return lignes.map((l, i) => texte(x, y + (i - (lignes.length - 1) / 2) * t * 1.1 + t * 0.35, l, Math.round(t), '#868E96')).join('');
}

const replier = (t: string, n: number): string[] =>
  t.split(' ').reduce<string[]>((l, m) => {
    const d = l.length - 1;
    if (d >= 0 && l[d].length + m.length < n) l[d] += ` ${m}`;
    else l.push(m);
    return l;
  }, []);

export function fiche(titre: string, plan: PlanDuBanc, r: Installation, roomId: string): string {
  const murs = plan.walls.filter((w) => w.roomId === roomId);
  const nom = plan.rooms.find((q) => q.id === roomId)!.name;
  const objets = plan.objects.filter((o) => o.roomId === roomId);
  const xs = murs.map((w) => w.a.x);
  const zs = murs.map((w) => w.a.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const e = Math.min((W - 120) / (x1 - x0), 900 / (z1 - z0));
  const hp = (z1 - z0) * e + 90;
  const X = (p: { x: number; z: number }) => ({ x: (W - (x1 - x0) * e) / 2 + (p.x - x0) * e, z: 45 + (p.z - z0) * e });
  const pts = (l: { x: number; z: number }[]) => l.map(X).map((q) => `${f(q.x)},${f(q.z)}`).join(' ');
  const o: string[] = [];
  for (const m of [...objets].sort((a, b) => a.height + a.transform[13] - b.height - b.transform[13])) {
    const c = coins(m).map(X);
    o.push(`<polygon points="${pts(coins(m))}" fill="${m.height > 1.7 ? '#DDE1E6' : '#F1F3F5'}" fill-opacity=".85" stroke="#ADB5BD" stroke-width="2"/>`);
    if (['hood'].includes(m.category) || /Haut|hotte/.test(m.modele)) continue;
    const q = X({ x: m.transform[12], z: m.transform[14] });
    o.push(nommer(m.modele, q.x, q.z, Math.max(...c.map((v) => v.x)) - Math.min(...c.map((v) => v.x)) - 10, Math.max(...c.map((v) => v.z)) - Math.min(...c.map((v) => v.z)) - 10));
  }
  for (const w of murs) o.push(`<polyline points="${pts([w.a, w.b])}" stroke="#343A40" stroke-width="8" stroke-linecap="square"/>`);
  const surUnMur = (q: WallSeg) => murs.some((w) => { const R = repere(w, 1); return [q.a, q.b].every((p) => Math.abs((p.x - w.a.x) * R.n.x + (p.z - w.a.z) * R.n.z) < 0.2) && estOuvert([q.a, q.b].map((p) => (p.x - w.a.x) * R.u.x + (p.z - w.a.z) * R.u.z), R.L); });
  const baies = plan.openings.filter(surUnMur);
  for (const w of baies) o.push(`<polyline points="${pts([w.a, w.b])}" stroke="${w.type === 'window' ? '#4DABF7' : '#fff'}" stroke-width="13"/>`);
  // Toutes les portes du logement, comme l'app : le côté du gond dépend des voisines.
  for (const b of battantsDesPortes(plan.openings, plan.walls, plan.rooms as never).filter((x) => baies.some((o) => o.id === x.id))) {
    const [k, a, c] = [X(b.pivot), X(b.ferme), X(b.ouvert)];
    if (c.x < 0 || c.x > W) continue;
    o.push(`<path d="M${f(k.x)} ${f(k.z)}L${f(c.x)} ${f(c.z)}A${f(b.r * e)} ${f(b.r * e)} 0 0 ${(c.x - k.x) * (a.z - k.z) - (c.z - k.z) * (a.x - k.x) > 0 ? 1 : 0} ${f(a.x)} ${f(a.z)}" stroke="#ADB5BD" stroke-width="2"/>`);
  }
  const siens = r.fixtures.filter((g) => murs.some((w) => w.id === g.wallId));
  for (const c of r.ceiling.filter((q) => q.roomId === roomId)) {
    const q = X(c.at);
    for (const g of siens.filter((v) => c.commands?.includes(v.id))) {
      const w = murs.find((v) => v.id === g.wallId)!;
      const R = repere(w, g.side);
      const p = X({ x: w.a.x + R.u.x * g.along + (R.n.x * 20) / e, z: w.a.z + R.u.z * g.along + (R.n.z * 20) / e });
      o.push(`<line x1="${f(q.x)}" y1="${f(q.z)}" x2="${f(p.x)}" y2="${f(p.z)}" stroke="#2F9E44" stroke-width="2" stroke-dasharray="7 7"/>`);
    }
    // Le détecteur n'est pas une lampe : dessiné pareil, on comptait deux points lumineux.
    if (c.kind === 'daaf') o.push(`<circle cx="${f(q.x)}" cy="${f(q.z)}" r="15" fill="#fff" stroke="#C92A2A" stroke-width="3"/><text x="${f(q.x)}" y="${f(q.z + 40)}" font-size="20" font-weight="700" text-anchor="middle" fill="#C92A2A">Fumée</text>`);
    else o.push(`<circle cx="${f(q.x)}" cy="${f(q.z)}" r="15" fill="#FFF3BF" stroke="#E0A100" stroke-width="3"/>`);
  }
  const pris: { x: number; z: number; l: number }[] = [];
  for (const g of lire(siens).sort((a, b) => a.height - b.height)) {
    const w = murs.find((x) => x.id === g.wallId)!;
    const R = repere(w, g.side);
    const t = mot(g);
    const l = t.length * 11.5 + 18;
    const plat = Math.abs(R.n.z) > 0.7;
    let d = plat ? 22 : l / 2 + 8;
    let q = { x: 0, z: 0 };
    for (let k = 0; k < 9; k++) {
      q = X({ x: w.a.x + R.u.x * g.along + (R.n.x * d) / e, z: w.a.z + R.u.z * g.along + (R.n.z * d) / e });
      if (!pris.some((p) => Math.abs(p.x - q.x) < (p.l + l) / 2 && Math.abs(p.z - q.z) < 30)) break;
      d += plat ? 31 : l / 2 + 40;
    }
    pris.push({ ...q, l });
    const pied = X({ x: w.a.x + R.u.x * g.along, z: w.a.z + R.u.z * g.along });
    const neuve = r.neuves.has(g.id);
    o.push(`<circle cx="${f(pied.x)}" cy="${f(pied.z)}" r="6" fill="${coul(g)}"/><rect x="${f(q.x - l / 2)}" y="${f(q.z - 14)}" width="${f(l)}" height="28" rx="7" fill="${neuve ? coul(g) : '#fff'}" stroke="${coul(g)}" stroke-width="2.5"/>${texte(q.x, q.z + 7, t, 20, neuve ? '#fff' : coul(g), true)}`);
  }
  // Les murs, l'un sous l'autre, à l'échelle de la largeur du téléphone.
  let y = hp;
  const vues: string[] = [];
  let rang = 0;
  for (const w of murs) for (const side of [1, -1] as const) {
    const poses = siens.filter((g) => g.wallId === w.id && g.side === side);
    if (poses.length === 0) continue;
    const R = repere(w, side);
    const k = Math.min(230, (W - 60) / R.L);
    const haut = 2.2;
    const sol = w.yCenter - w.height / 2;
    const g0 = (W - R.L * k) / 2;
    const xm = (t: number) => g0 + (side > 0 ? t : R.L - t) * k;
    const ym = (h: number) => 44 + (haut - Math.min(h, haut)) * k;
    const v = [texte(30, 28, `Mur ${++rang}`, 24, '#343A40', true, 'start'), `<rect x="${f(g0)}" y="44" width="${f(R.L * k)}" height="${f(haut * k)}" fill="#FBFAF7" stroke="#343A40" stroke-width="3"/>`];
    const boite = (t0: number, t1: number, h0: number, h1: number, s: string) => (h0 >= haut ? '' : `<rect x="${f(Math.min(xm(t0), xm(t1)))}" y="${f(ym(h1))}" width="${f(Math.abs(xm(t1) - xm(t0)))}" height="${f(ym(h0) - ym(h1))}" ${s}/>`);
    const vers = (p: { x: number; z: number }) => ({ t: (p.x - w.a.x) * R.u.x + (p.z - w.a.z) * R.u.z, d: (p.x - w.a.x) * R.n.x + (p.z - w.a.z) * R.n.z });
    for (const q of baies) {
      const c = [q.a, q.b].map(vers);
      if (c.some((p) => Math.abs(p.d) > 0.25) || !estOuvert(c.map((p) => p.t), R.L)) continue;
      const b = q.yCenter - q.height / 2 - sol;
      v.push(boite(Math.max(0, Math.min(c[0].t, c[1].t)), Math.min(R.L, Math.max(c[0].t, c[1].t)), b, b + q.height, `fill="${q.type === 'window' ? '#D0EBFF' : '#E9ECEF'}" stroke="#868E96" stroke-width="2"`));
    }
    for (const m of objets) {
      const c = coins(m).map(vers);
      if (Math.min(...c.map((p) => p.d)) > 0.6 || !estOuvert(c.map((p) => p.t), R.L)) continue;
      const b = m.transform[13] - m.height / 2 - sol;
      const [t0, t1] = [Math.max(0, Math.min(...c.map((p) => p.t))), Math.min(R.L, Math.max(...c.map((p) => p.t)))];
      v.push(boite(t0, t1, b, b + m.height, `fill="${m.category === 'sink' ? '#A5D8FF' : m.category === 'stove' ? '#FFC9C9' : '#DEE2E6'}" fill-opacity=".6" stroke="#ADB5BD" stroke-width="2"`));
      if (b < haut - 0.2) v.push(nommer(m.modele, (xm(t0) + xm(t1)) / 2, ym(b + Math.min(m.height, haut - b) / 2), (t1 - t0) * k - 8, 60, 18));
    }
    const dits: { x: number; y: number; l: number }[] = [];
    for (const g of poses) {
      const p = postsOf(g.kind);
      const l = g.kind === 'tableau' ? FIXTURES.tableau.w : p.length * 0.071 + 0.012;
      const hh = g.kind === 'tableau' ? 0.4 : 0.09;
      v.push(boite(g.along - l / 2, g.along + l / 2, g.height - hh / 2, g.height + hh / 2, `rx="3" fill="${r.neuves.has(g.id) ? '#fff' : '#FFE8CC'}" stroke="${coul(g)}" stroke-width="3"`));
      if (socketsOf(g.kind) > 0 || g.kind === 'prise20' || g.kind === 'prise32') p.forEach((q, i) => v.push(`<circle cx="${f(xm(g.along) + (i - (p.length - 1) / 2) * 0.071 * k)}" cy="${f(ym(g.height))}" r="${f(0.026 * k)}" fill="${q === 'prise' ? 'none' : COULEUR[q] ?? 'none'}" stroke="${COULEUR[q] ?? '#333'}" stroke-width="2.5"/>`));
      const t = mot(g);
      const place = { x: xm(g.along), y: ym(g.height) - (hh / 2) * k - 8, l: t.length * 10.5 };
      while (dits.some((q) => Math.abs(q.x - place.x) < (q.l + place.l) / 2 && Math.abs(q.y - place.y) < 20)) place.y -= 21;
      dits.push(place);
      v.push(texte(place.x, place.y, t, 19, coul(g), true));
    }
    const h = haut * k + 62;
    vues.push(`<g transform="translate(0 ${f(y)})">${v.join('')}</g>`);
    y += h;
  }
  const dit = r.rapport.find((l) => l.startsWith(`${nom} :`)) ?? '';
  const lignes = [...replier(dit.slice(nom.length + 3), 84), ...r.constats.filter((c) => c.severity === 'alerte' && c.roomId === roomId).flatMap((c) => replier(`ALERTE ${c.message}`, 84))];
  const y0 = 62 + lignes.length * 28;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${f(y0 + y + 6)}" font-family="DejaVu Sans" fill="none"><rect width="100%" height="100%" fill="#fff"/>${texte(30, 40, titre.replace(' — ', ` · ${nom} — `), 30, '#000', true, 'start')}${lignes.map((l, i) => texte(30, 74 + i * 28, l, 20, l.startsWith('ALERTE') ? '#C92A2A' : '#333', false, 'start')).join('')}<g transform="translate(0 ${y0})">${o.join('')}${vues.join('')}</g></svg>`;
}
