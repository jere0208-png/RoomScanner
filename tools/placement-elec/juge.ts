/**
 * LE JUGE — un contrôleur qui ne lit AUCUNE règle de l'app.
 *
 * Le contrôle de l'app et la pose automatique partagent leurs fonctions : une
 * erreur dans l'une se retrouve dans l'autre, et tout paraît juste. Ici, la
 * géométrie, les comptes et les volumes sont refaits à part ; rien n'est importé
 * de `src`, sinon des noms de types. Ce qui entre : des murs, des baies, des
 * meubles, des contours ; ce qui sort : des phrases.
 *
 * Les comptes sont ceux que donnent les guides de fabricants cités au carnet,
 * pas le texte de la norme. Les règles d'USAGE (télévision, poignée) sont à part.
 */
import type { CeilingFixture } from '../../src/geometry/ceiling';
import type { Fixture } from '../../src/geometry/electrical';

type P = { x: number; z: number };
export interface PlanJuge {
  walls: { id: string; type?: string; a: P; b: P; height: number; yCenter: number }[];
  openings: { id: string; type: string; a: P; b: P; height: number; yCenter: number; pivot?: 'a' | 'b'; modele?: string; placard?: unknown; garage?: unknown; versExterieur?: boolean }[];
  rooms: { id: string; name?: string | null; wallIds?: string[] }[];
  objects: { category: string; modele?: string; width: number; depth: number; height: number; transform: number[] }[];
  fixtures: Fixture[];
  ceiling: CeilingFixture[];
  contours: Map<string, P[]>;
  /** La surface de chaque pièce, entre ses murs. */
  aires: Map<string, number>;
  /** La poignée de chaque porte, là où le plan la dessine. */
  poignees: Map<string, P>;
  /** Ce qui était posé avant elle : elle n'y touche pas. */
  deja: Set<string>;
  /** Ce que l'app dit elle-même de ce qu'elle n'a pas pu poser. */
  dit: string[];
  circuits?: { nature: string; section: number | null; breaker: number | null; fixtureIds: string[]; ceilingIds?: string[] }[];
  differentiels?: { type: string; circuitIds?: string[]; circuits?: unknown[] }[];
}
export interface Faute { code: string; ou: string; quoi: string }

const SOCLES: Record<string, number> = { prise: 1, prise2: 2, prise3: 3, rjPrise2: 2 };
const RJ: Record<string, number> = { rj45: 1, rj2: 2, rjPrise: 1, rjPrise2: 1 };
const LARGE: Record<string, number> = { prise2: 0.15, prise3: 0.22, rj2: 0.15, rjPrise2: 0.22, tableau: 0.5 };
const COMMANDE = /^(inter|inter2|inter3|va|va2|poussoir|variateur|interGeneral)$/;
const large = (k: string) => LARGE[k] ?? 0.08;

const d2 = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);
function dedans(p: P, c: P[]): boolean {
  let oui = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if (c[i].z > p.z !== c[j].z > p.z && p.x < ((c[j].x - c[i].x) * (p.z - c[i].z)) / (c[j].z - c[i].z) + c[i].x) oui = !oui;
  }
  return oui;
}
function auSegment(p: P, a: P, b: P): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return d2(p, { x: a.x + dx * t, z: a.z + dz * t });
}

/** Un meuble : son milieu, ses deux axes, son dos au sol. */
function boite(o: PlanJuge['objects'][number], sol: number) {
  const a = { x: o.transform[0], z: o.transform[2] };
  const n = Math.hypot(a.x, a.z) || 1;
  const u = { x: a.x / n, z: a.z / n };
  const v = { x: -u.z, z: u.x };
  const c = { x: o.transform[12], z: o.transform[14] };
  const bas = o.transform[13] - o.height / 2 - sol;
  const coin = (s: number, t: number) => ({ x: c.x + u.x * s * o.width / 2 + v.x * t * o.depth / 2, z: c.z + u.z * s * o.width / 2 + v.z * t * o.depth / 2 });
  return { o, c, u, v, bas, haut: bas + o.height, pts: [coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)], nom: o.modele ?? o.category };
}
type Boite = ReturnType<typeof boite>;
/** Distance d'un point au sol à l'emprise d'un meuble : 0 dessous. */
const jusqua = (p: P, b: Boite) => (dedans(p, b.pts) ? 0 : Math.min(...b.pts.map((q, i) => auSegment(p, q, b.pts[(i + 1) % 4]))));

/** Une douche sans receveur porte ses volumes à 1,20 m ; un bac ou une baignoire, à 60 cm. */
const autourDeLEau = (b: Boite) => (/italienne/i.test(b.o.modele ?? '') ? 1.2 : 0.6);

/** Ce qui se tire d'une main, ou qu'on branche justement là. */
const LEGER = /^(chair|lampe|tapis|plante|cadre|rideau|pouf|miroir|horloge|television)$/;
const BAS_TV = (b: Boite) => /^meubleTv/.test(b.o.modele ?? '') || (!b.o.modele && b.o.category === 'storage' && b.haut <= 0.65 && Math.max(b.o.width, b.o.depth) >= 1);

export type Vie = 'nuit' | 'vivre' | 'vivreCuisine' | 'cuisine' | 'eau' | 'wc' | 'passage' | 'dehors' | 'autre';
/** À quoi sert la pièce : ce qu'elle contient d'abord, son nom ensuite. */
export function vieDe(nom: string, meubles: { category: string; modele?: string; height: number }[], seule: boolean): Vie {
  const n = nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const a = (r: RegExp) => meubles.some((m) => r.test(m.category) && !(/oven/.test(m.category) && m.height < 0.42));
  const cuit = a(/stove|cooktop/) || (a(/sink/) && a(/refrigerator|dishwasher|oven/) && !a(/bathtub|shower/));
  if (/balcon|terrasse|loggia/.test(n)) return 'dehors';
  if (/cellier|buanderie|garage|dressing|placard|cave|arriere/.test(n)) return 'autre';
  if (a(/bathtub|shower/) && !a(/bed|sofa/)) return 'eau';
  if (cuit && a(/bed|sofa/)) return 'vivreCuisine';
  if (/sejour|salon|piece de vie|studio|piece principale|living/.test(n)) return cuit || /cuisine/.test(n) ? 'vivreCuisine' : 'vivre';
  if (cuit || /cuisine|kitchenette/.test(n)) return 'cuisine';
  if (/bain|salle d.?eau|sdb/.test(n)) return 'eau';
  if (/wc|toilette/.test(n)) return 'wc';
  if (/entree|couloir|degagement|palier/.test(n)) return 'passage';
  if (a(/bed/) && a(/sofa/) && seule) return 'vivre';
  if (a(/bed/) || /chambre|bureau/.test(n)) return 'nuit';
  if (a(/sofa|television/)) return 'vivre';
  if (a(/toilet/)) return a(/sink/) ? 'eau' : 'wc';
  return 'autre';
}

export function juger(p: PlanJuge): Faute[] {
  const out: Faute[] = [];
  const sol = Math.min(...p.walls.map((w) => w.yCenter - w.height / 2));
  const murs = new Map(p.walls.map((w) => [w.id, w]));
  const boites = p.objects.map((o) => boite(o, sol));
  const nomDe = (id?: string) => p.rooms.find((r) => r.id === id)?.name || 'sans nom';
  const chez = (q: P) => p.rooms.find((r) => dedans(q, p.contours.get(r.id) ?? []))?.id;
  const lus = p.fixtures.flatMap((f) => {
    const w = murs.get(f.wallId);
    if (!w) { out.push({ code: 'mur', ou: '', quoi: `${f.kind} sur un mur qui n'existe pas` }); return []; }
    const L = d2(w.a, w.b);
    const u = { x: (w.b.x - w.a.x) / L, z: (w.b.z - w.a.z) / L };
    const n = { x: -u.z * f.side, z: u.x * f.side };
    const axe = { x: w.a.x + u.x * f.along, z: w.a.z + u.z * f.along };
    const a = (d: number, t = 0) => ({ x: axe.x + n.x * d + u.x * t, z: axe.z + n.z * d + u.z * t });
    return [{ f, w, L, u, n, axe, a, piece: chez(a(0.15)) ?? chez(a(0.25)) }];
  });
  type Lu = (typeof lus)[number];
  const faute = (code: string, x: Lu, quoi: string) => out.push({ code, ou: nomDe(x.piece), quoi: `${x.f.kind}${x.f.usage ? ` ${x.f.usage}` : ''} (h ${x.f.height.toFixed(2)}) ${quoi}` });

  for (const x of lus) {
    const { f, w, L } = x;
    if (p.deja.has(f.id)) continue;
    const demi = large(f.kind) / 2;
    if (!x.piece) faute('dehors', x, 'ne donne dans aucune pièce');
    if (f.along < demi - 0.005 || f.along > L - demi + 0.005) faute('mur', x, 'dépasse du mur');
    if (f.height > w.height - 0.05) faute('mur', x, 'plus haut que le mur');
    // --- hauteurs
    const s = SOCLES[f.kind] ?? 0;
    const [min, max] = s || RJ[f.kind] || f.kind === 'prise20' ? [0.05, f.usage ? 9 : 1.3] : f.kind === 'prise32' ? [0.12, 1.3] : COMMANDE.test(f.kind) ? [0.9, 1.3] : f.kind === 'tableau' ? [0.9, 1.8] : [0, 9];
    if (f.height < min - 1e-6 || f.height > max + 1e-6) faute('hauteur', x, `hors de ${min} à ${max} m`);
    // --- baies
    for (const o of p.openings) {
      if (auSegment(o.a, w.a, w.b) > 0.3 || auSegment(o.b, w.a, w.b) > 0.3) continue;
      const t = (q: P) => (q.x - w.a.x) * x.u.x + (q.z - w.a.z) * x.u.z;
      const ecart = Math.abs((o.a.x - w.a.x) * x.u.z - (o.a.z - w.a.z) * x.u.x);
      if (ecart > 0.25) continue;
      const [t0, t1] = [Math.min(t(o.a), t(o.b)), Math.max(t(o.a), t(o.b))];
      const [b0, b1] = [o.yCenter - o.height / 2 - sol, o.yCenter + o.height / 2 - sol];
      if (f.along + demi > t0 + 0.01 && f.along - demi < t1 - 0.01 && f.height + 0.04 > b0 && f.height - 0.04 < b1) faute('baie', x, `sur une ${o.type}`);
    }
    // --- l'un sur l'autre
    for (const y of lus) {
      if ((y.f.id <= f.id && !p.deja.has(y.f.id)) || y === x || y.f.wallId !== f.wallId || y.f.side !== f.side) continue;
      if (Math.abs(y.f.height - f.height) < 0.075 && Math.abs(y.f.along - f.along) < (demi + large(y.f.kind) / 2) - 0.012) faute('dessus', x, `sur ${y.f.kind}`);
    }
    // --- derrière un meuble plein
    const siens = boites.filter((b) => !x.piece || chez(b.c) === x.piece);
    for (const b of siens) {
      if (f.usage || LEGER.test(b.o.category) || BAS_TV(b) || /toilet/.test(b.o.category)) continue;
      // Une table, un bureau, un chevet n'ont pas de dos : seul un plein cache.
      const creux = /^table$/.test(b.o.category) || /^chevet|bureau/.test(b.o.modele ?? '');
      if (creux && !COMMANDE.test(f.kind)) continue;
      const devant = [0.1, 0.25].some((d) => jusqua(x.a(d), b) === 0);
      if (devant && b.bas < f.height && b.haut > f.height + 0.02) faute('cache', x, `derrière ${b.nom}`);
    }
    // --- feux et cuve
    if ((s || f.kind === 'prise20') && f.usage !== 'H') {
      const feu = siens.find((b) => /stove|cooktop|sink/.test(b.o.category) && f.height > b.haut - 0.1 && jusqua(x.a(0.3), b) < 0.001);
      if (feu) faute('feux', x, `au-dessus de ${feu.nom}`);
    }
    // --- eau
    for (const b of siens) {
      if (!/bathtub|shower/.test(b.o.category) || f.height > 2.25) continue;
      if (/^(sortieCable)$/.test(f.kind) && f.usage === 'SS') continue;
      const d = jusqua(x.a(0.08), b);
      if (d < autourDeLEau(b) - 0.02) faute('eau', x, `à ${Math.round(d * 100)} cm de ${b.nom}`);
    }
    if (f.kind === 'tableau' && /bain|salle d.?eau|sdb|wc|toilette/i.test(nomDe(x.piece))) faute('tableau', x, 'en pièce humide');
  }

  // ------------------------------------------------------------ pièce par pièce
  const seuleDeVie = (id: string) => p.rooms.filter((r) => r.id === id || /nuit|vivre/.test(vieDe(r.name ?? '', boites.filter((b) => chez(b.c) === r.id).map((b) => b.o), false))).length === 1;
  const vies = new Map(p.rooms.map((r) => [r.id, vieDe(r.name ?? '', boites.filter((b) => chez(b.c) === r.id).map((b) => b.o), seuleDeVie(r.id))]));
  for (const r of p.rooms) {
    const contour = p.contours.get(r.id);
    if (!contour || contour.length < 3) continue;
    const s = p.aires.get(r.id) ?? 0;
    const ici = lus.filter((x) => x.piece === r.id);
    const nom = r.name || 'sans nom';
    const avoue = p.dit.some((l) => l.startsWith(nom) && /sans place|à placer|à poser| sur \d|aucun/.test(l)) ? 'dit-' : '';
    const manque = (quoi: string) => out.push({ code: `${avoue}minimum`, ou: nom, quoi });
    const socles = ici.reduce((k, x) => k + (x.f.usage ? 0 : SOCLES[x.f.kind] ?? 0), 0);
    const rj = ici.reduce((k, x) => k + (RJ[x.f.kind] ?? 0), 0);
    const vie = vies.get(r.id)!;
    const sejour = (a: number) => Math.min(7, Math.max(5, Math.ceil(a / 4)));
    const du = vie === 'nuit' ? 3 : vie === 'vivre' ? sejour(s) : vie === 'vivreCuisine' ? sejour(s - 8) + 6 : vie === 'cuisine' ? (s >= 4 ? 6 : 3) : vie === 'eau' ? 1 : (vie === 'passage' || vie === 'autre') && s > 4 ? 1 : 0;
    if (socles < du) manque(`${socles} socles sur ${du} (${vie}, ${s.toFixed(1)} m²)`);
    const rjDus = vie === 'nuit' ? 1 : /vivre/.test(vie) ? 2 : 0;
    if (rj < rjDus) manque(`${rj} RJ45 sur ${rjDus} (${vie})`);
    const auPlan = ici.reduce((k, x) => k + (!x.f.usage && x.f.height >= 0.9 ? SOCLES[x.f.kind] ?? 0 : 0), 0);
    if (/uisine/.test(vie) && s >= 4 && auPlan < 4) manque(`${auPlan} socles au plan de travail sur 4`);
    if (vie !== 'dehors' && !p.ceiling.some((c) => c.roomId === r.id && !/daaf|vmc|detecteur|camera/.test(c.kind))) manque('aucun point lumineux');
    const commandes = ici.filter((x) => COMMANDE.test(x.f.kind));
    if (vie !== 'dehors' && commandes.length === 0) manque('aucune commande');
    // --- une commande du côté de la poignée
    const portes = p.openings.filter((o) => ((o.type === 'door' && !o.placard && !o.garage) || o.type === 'opening') && contour.some((q, i) => Math.max(auSegment(o.a, q, contour[(i + 1) % contour.length]), auSegment(o.b, q, contour[(i + 1) % contour.length])) < 0.3));
    if (commandes.length > 0 && portes.length > 0 && !commandes.some((x) => p.deja.has(x.f.id))) {
      // Une ouverture sans porte n'a pas de poignée : ses deux bords se valent.
      const jusquaLaMain = (o: (typeof portes)[number], q: P) => (o.type === 'door' ? d2(q, p.poignees.get(o.id) ?? o.b) : Math.min(d2(q, o.a), d2(q, o.b)));
      const [{ o: sienne, d: loin }] = portes.flatMap((o) => commandes.map((x) => ({ o, d: jusquaLaMain(o, x.a(0.05)) }))).sort((x, y) => x.d - y.d);
      // Trop loin, seulement si un pan nu l'attendait plus près : ni baie, ni meuble, ni douche.
      const nu = (q: P, n: P) =>
        !p.openings.some((o) => auSegment(q, o.a, o.b) < 0.14) &&
        !boites.some((b) => b.haut > 0.4 && jusqua({ x: q.x + n.x * 0.15, z: q.z + n.z * 0.15 }, b) < 0.15) &&
        !boites.some((b) => /bathtub|shower/.test(b.o.category) && jusqua(q, b) < autourDeLEau(b) + 0.02);
      let mieux = 9;
      contour.forEach((q, i) => {
        const r2 = contour[(i + 1) % contour.length];
        const L = d2(q, r2);
        for (let t = 0.1; t < L - 0.1; t += 0.05) {
          const pt = { x: q.x + ((r2.x - q.x) * t) / L, z: q.z + ((r2.z - q.z) * t) / L };
          const n0 = { x: -(r2.z - q.z) / L, z: (r2.x - q.x) / L };
          const n = dedans({ x: pt.x + n0.x * 0.1, z: pt.z + n0.z * 0.1 }, contour) ? n0 : { x: -n0.x, z: -n0.z };
          const d = jusquaLaMain(sienne, pt);
          if (d < mieux && nu(pt, n)) mieux = d;
        }
      });
      if (loin > 0.9 && mieux < 0.6) out.push({ code: 'poignee', ou: nom, quoi: `commande à ${loin.toFixed(2)} m de la poignée, un pan nu à ${mieux.toFixed(2)} m` });
    }
    // --- la télévision
    if (/vivre/.test(vie) && !ici.some((x) => RJ[x.f.kind] && p.deja.has(x.f.id))) {
      const mienne = (b: Boite) => chez(b.c) === r.id;
      const ecran = boites.find((b) => mienne(b) && b.o.category === 'television') ?? boites.find((b) => mienne(b) && BAS_TV(b) && /vivre/.test(vie));
      const prises = ici.filter((x) => RJ[x.f.kind]);
      const pres = ecran ? Math.min(9, ...prises.map((x) => jusqua(x.a(0.1), ecran))) : 9;
      // Une télévision devant une baie n'a pas de mur derrière elle : à côté, c'est juste.
      const devantUneBaie = !!ecran && p.openings.some((o) => auSegment(ecran.c, o.a, o.b) < 0.6);
      if (ecran && prises.length > 0) {
        if (pres > (devantUneBaie ? 0.8 : 0.35)) out.push({ code: 'tele', ou: nom, quoi: `la RJ45 la plus proche est à ${pres.toFixed(2)} m de la télévision` });
      }
      const canape = boites.filter((b) => mienne(b) && b.o.category === 'sofa').sort((x, y) => y.o.width - x.o.width)[0];
      for (const x of pres < 0.8 ? [] : prises.slice(0, 1)) {
        const table = boites.find((b) => mienne(b) && b.o.category === 'table' && b.haut > 0.55 && b.haut < 1.2 && !/^(boutCanape|console)/.test(b.o.modele ?? '') && [0.2, 0.45, 0.7].some((d) => jusqua(x.a(d), b) === 0));
        if (table) out.push({ code: 'tele', ou: nom, quoi: `prises de la télévision derrière ${table.nom}` });
        if (!ecran && canape) {
          // Le dos du canapé est au mur le plus proche ; loin des murs, on croit le relevé.
          const jours = ([1, -1] as const).map((k) => { let d = 0; while (d < 9 && dedans({ x: canape.c.x + canape.v.x * k * d, z: canape.c.z + canape.v.z * k * d }, contour)) d += 0.05; return { k, d: d - canape.o.depth / 2 }; });
          const k = Math.min(jours[0].d, jours[1].d) < 0.6 ? (jours[0].d > jours[1].d ? 1 : -1) : 1;
          const vers = { x: x.a(0).x - canape.c.x, z: x.a(0).z - canape.c.z };
          const droit = vers.x * canape.v.x + vers.z * canape.v.z;
          // Loin des murs, le relevé confond parfois l'avant et le dos : les deux sens se valent.
          const cos = (Math.min(jours[0].d, jours[1].d) < 0.6 ? droit * k : Math.abs(droit)) / (Math.hypot(vers.x, vers.z) || 1);
          if (cos < 0.7) out.push({ code: 'tele', ou: nom, quoi: `prises de la télévision pas en face du canapé (${Math.round((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI)}°)` });
        }
      }
    }
  }

  // ------------------------------------------------------------------ logement
  const cuisine = [...vies.values()].some((v) => /uisine/.test(v));
  const compte = (k: string) => lus.filter((x) => x.f.kind === k).length;
  // Une chambre ou une salle d'eau relevée seule n'est pas un logement : le tableau et le détecteur sont ailleurs.
  const entier = [...vies.values()].some((v) => !/nuit|eau|wc|dehors/.test(v));
  if (lus.length > 0 && entier && compte('tableau') !== 1) out.push({ code: p.dit.some((l) => /^Tableau|^Aucun tableau/.test(l)) ? 'dit-minimum' : 'minimum', ou: 'logement', quoi: `${compte('tableau')} tableau` });
  const principales = [...vies.values()].filter((v) => /nuit|vivre/.test(v)).length;
  if (cuisine) {
    const dus = principales <= 1 ? 2 : 3;
    const a20 = lus.filter((x) => x.f.kind === 'prise20' || (x.f.kind === 'sortieCable' && /^(LV|LL|SL|FO|CG)$/.test(x.f.usage ?? ''))).length;
    if (a20 < dus) out.push({ code: p.dit.some((l) => /spécialisés? sur/.test(l)) ? 'dit-minimum' : 'minimum', ou: 'logement', quoi: `${a20} circuits spécialisés sur ${dus}` });
    if (compte('prise32') + lus.filter((x) => x.f.usage === 'PL' && x.f.kind === 'sortieCable').length < 1) out.push({ code: 'minimum', ou: 'logement', quoi: 'aucun circuit de cuisson' });
  }
  if ([...vies.values()].some((v) => !/uisine|eau|wc|dehors/.test(v) || v === 'vivreCuisine') && !p.ceiling.some((c) => c.kind === 'daaf')) out.push({ code: 'minimum', ou: 'logement', quoi: 'aucun détecteur de fumée' });

  // --- les appareils à eux : leur prise derrière ou contre eux
  const ATTENDU: [RegExp, string, number][] = [[/refrigerator/, 'FRI|CG', 0.05], [/dishwasher/, 'LV', 0.7], [/washer/, 'LL', 0.7], [/stove|cooktop/, 'PL', 0.3]];
  for (const b of boites) {
    const a = ATTENDU.find(([r]) => r.test(b.o.category));
    if (!a) continue;
    const siennes = lus.filter((x) => new RegExp(`^(${a[1]})$`).test(x.f.usage ?? '') || (a[1] === 'PL' && x.f.kind === 'prise32'));
    const d = Math.min(9, ...siennes.map((x) => jusqua(x.a(0.12), b)));
    const contreUnMur = p.walls.some((w) => b.pts.some((q) => auSegment(q, w.a, w.b) < 0.45));
    if (d > a[2] && contreUnMur && !p.dit.some((l) => /à placer sur place/.test(l))) out.push({ code: 'appareil', ou: nomDe(chez(b.c)), quoi: `${b.nom} : sa prise est à ${d.toFixed(2)} m` });
  }

  // ------------------------------------------------------------------ circuits
  if (p.circuits) {
    const dans = new Map<string, number>();
    for (const c of p.circuits) {
      for (const id of [...c.fixtureIds, ...(c.ceilingIds ?? [])]) dans.set(id, (dans.get(id) ?? 0) + 1);
      if (c.breaker === null) continue;
      const k = c.fixtureIds.map((id) => p.fixtures.find((f) => f.id === id)!).filter(Boolean);
      const socles = k.reduce((t, f) => t + (SOCLES[f.kind] ?? 0), 0);
      const dit = (quoi: string) => out.push({ code: 'circuit', ou: 'tableau', quoi: `${c.nature} ${c.section} mm² ${c.breaker} A : ${quoi}` });
      const maxA = c.section === 1.5 ? 16 : c.section === 2.5 ? 20 : c.section === 6 ? 32 : 99;
      if (c.breaker > maxA) dit('calibre trop fort pour la section');
      if (c.nature === 'prises' && socles > (c.section === 1.5 ? 8 : 12)) dit(`${socles} socles`);
      if (k.some((f) => f.kind === 'prise32') && (c.section !== 6 || c.breaker !== 32 || k.length > 1)) dit('cuisson pas seule en 6 mm² / 32 A');
      if (k.some((f) => f.kind === 'prise20') && (k.length > 1 || c.breaker !== 20)) dit('spécialisé partagé');
      const lampes = (c.ceilingIds ?? []).filter((id) => p.ceiling.some((x) => x.id === id)).length;
      if (c.nature === 'eclairage' && (lampes > 8 || c.breaker > 16)) dit(`${lampes} lampes`);
      if (c.nature === 'eclairage' && k.some((f) => SOCLES[f.kind] && !f.commands?.length)) dit('une prise sur l’éclairage');
      const plan = k.filter((f) => SOCLES[f.kind] && f.height >= 0.9 && /uisine/.test(vies.get(lus.find((x) => x.f === f)?.piece ?? '') ?? ''));
      const reste = k.filter((f) => SOCLES[f.kind] && !/uisine/.test(vies.get(lus.find((x) => x.f === f)?.piece ?? '') ?? ''));
      if (plan.length > 0 && reste.length > 0) dit('le plan de travail partage son circuit avec une autre pièce');
      if (plan.length > 0 && socles > 6) dit(`${socles} socles sur le circuit de la cuisine`);
    }
    for (const x of lus) {
      const n = dans.get(x.f.id) ?? 0;
      if ((SOCLES[x.f.kind] || /^(prise20|prise32|sortieCable|volet)$/.test(x.f.kind)) && n !== 1 && !(RJ[x.f.kind] && n === 2)) out.push({ code: 'circuit', ou: nomDe(x.piece), quoi: `${x.f.kind} sur ${n} circuits` });
    }
  }
  return out;
}
