/**
 * LE TIRAGE : des pièces au hasard, et ce qui ne doit JAMAIS arriver.
 *
 * Quinze logements dessinés à la main montrent qu'une pose est bonne ; des
 * milliers de pièces tirées au sort montrent qu'aucune n'est absurde. La graine
 * fait la pièce : un défaut se rejoue avec son numéro.
 */
import { FIXTURES, socketsOf, type Fixture } from '../../src/geometry/electrical';
import { empriseAuMur, lireLeMur, type MeublePose } from '../../src/geometry/faitsDePiece';
import type { WallSeg } from '../../src/geometry/floorplan';
import { constatsDePose, plansDeTravailParMur, socleFaceAuPlan } from '../../src/geometry/nfc15100';
import { installer, type Installation } from './installer';
import { planDuBanc, type BaieDuBanc, type LogementDuBanc, type Meuble, type PlanDuBanc } from './logements';

function hasard(graine: number): () => number {
  let a = (graine * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MEUBLES: Record<string, string[][]> = {
  Cuisine: [['frigo', 'colonneFour', 'frigoBas'], ['evier', 'evierDouble'], ['plaque', 'fourEtPlaque', 'plaque80'], ['meubleBas80', 'lv', 'meubleBas40'], ['meubleBas120', 'meubleBas'], ['meubleBas80', 'lv'], ['meubleHaut', 'hotte'], ['tableRonde', 'ilot']],
  Séjour: [['canape3', 'canapeAngle', 'canape2'], ['meubleTv', 'tv', 'buffet'], ['tableRepas', 'tableOvale'], ['bureau', 'biblio'], ['poeleBois', 'plante']],
  Chambre: [['lit160', 'lit140', 'lit90', 'lit180', 'litBebe'], ['chevet'], ['armoire', 'commode', 'dressing'], ['bureau', 'tv'], ['chevet', 'coiffeuse']],
  'Salle de bains': [['baignoire', 'douche', 'doucheItalienne', 'doucheAngle'], ['meubleVasque', 'doubleVasque', 'lavabo'], ['wc', 'll'], ['secheServiettes', 'sl']],
  Bureau: [['bureau160', 'bureau', 'bureauAngle'], ['biblio', 'armoireBureau'], ['canape2', 'lit90']],
  Couloir: [['meubleChaussures', 'console'], ['portemanteau']],
  'Séjour cuisine': [['evier'], ['plaque80'], ['frigo'], ['meubleBas120'], ['canape3'], ['meubleTv'], ['tableRepas'], ['ilot']],
  Buanderie: [['ll'], ['sl'], ['bacLaver']],
};
const NOMS = Object.keys(MEUBLES);

/** Une pièce, ses baies, ses meubles contre les murs, et parfois ce que l'électricien a commencé. */
export function pieceAuHasard(graine: number): LogementDuBanc {
  const h = hasard(graine);
  const entre = (a: number, b: number) => a + (b - a) * h();
  const nom = NOMS[Math.floor(h() * NOMS.length)];
  const [L, P] = nom === 'Couloir' ? [entre(1.0, 1.5), entre(2.5, 8)] : nom.startsWith('Séjour') ? [entre(3.5, 8), entre(3, 6)] : nom === 'Salle de bains' ? [entre(1.5, 3), entre(1.5, 3)] : [entre(1.8, 4.5), entre(1.8, 4.5)];
  const enL = h() < 0.2 && L > 3 && P > 3;
  const coins: [number, number][] = enL ? [[0, 0], [L, 0], [L, P * 0.55], [L * 0.55, P * 0.55], [L * 0.55, P], [0, P]] : [[0, 0], [L, 0], [L, P], [0, P]];
  const baies: BaieDuBanc[] = [];
  const surUnMur = (large: number): [number, number, number, number] | null => {
    const i = Math.floor(h() * coins.length);
    const [a, b] = [coins[i], coins[(i + 1) % coins.length]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < large + 0.2) return null;
    const t = entre(0.05, l - large - 0.05);
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const seg: [number, number, number, number] = [a[0] + u[0] * t, a[1] + u[1] * t, a[0] + u[0] * (t + large), a[1] + u[1] * (t + large)];
    const milieu = [(seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2];
    return baies.some((q) => Math.hypot((q.seg[0] + q.seg[2]) / 2 - milieu[0], (q.seg[1] + q.seg[3]) / 2 - milieu[1]) < 1.6) ? null : seg;
  };
  for (let k = 0; k < 1 + Math.floor(h() * 2.5); k++) {
    const seg = surUnMur(entre(0.63, 0.93));
    if (seg) baies.push({ type: h() < 0.85 ? 'door' : 'opening', seg });
  }
  for (let k = 0; k < Math.floor(h() * 2.6); k++) {
    const seg = surUnMur(entre(0.6, 2.2));
    if (seg) baies.push({ type: 'window', seg, allege: [0, 0.45, 0.95, 1.15][Math.floor(h() * 4)], ...(h() < 0.5 ? { volet: 'roulant' as const } : {}) });
  }
  const meubles: Meuble[] = [];
  if (h() > 0.15) {
    for (const choix of MEUBLES[nom]) {
      if (h() < 0.2) continue;
      const cle = choix[Math.floor(h() * choix.length)];
      const i = Math.floor(h() * 4);
      const recul = entre(0.28, 0.4) + (/lit|canape|table|ilot/.test(cle) ? 0.6 * h() : 0);
      const t = entre(0.35, (i % 2 ? P : L) - 0.35);
      meubles.push(i === 0 ? [cle, t, recul, 0] : i === 1 ? [cle, L - recul, t, 90] : i === 2 ? [cle, t, P - recul, 180] : [cle, recul, t, 270]);
    }
  }
  const deja: LogementDuBanc['deja'] = [];
  if (h() < 0.35) {
    for (let k = 0; k < 1 + Math.floor(h() * 4); k++) {
      const i = Math.floor(h() * coins.length);
      const [a, b] = [coins[i], coins[(i + 1) % coins.length]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const kind = (['prise', 'prise2', 'rj45', 'inter', 'prise3', 'tv'] as const)[Math.floor(h() * 6)];
      deja.push({ mur: `p-m${i}`, kind, along: entre(0.15, l - 0.15), height: kind === 'inter' ? 1.1 : h() < 0.3 ? 1.1 : 0.25, side: 1 });
    }
  }
  return { nom: `n° ${graine} ${nom}`, pieces: [{ id: 'p', nom, au: [0, 0], forme: coins, meubles }], baies, deja };
}

/** Tout ce qui est faux dans cette pose, en clair ; vide quand rien ne l'est. */
export function defauts(plan: PlanDuBanc, r: Installation): string[] {
  const out: string[] = [];
  const parId = new Map(plan.walls.map((w) => [w.id, w]));
  const plans = plansDeTravailParMur(plan.walls, plan.rooms as never, plan.objects as never);
  const dit = (f: Fixture) => `${f.kind}${f.usage ? ` ${f.usage}` : ''} mur ${f.wallId} à ${f.along.toFixed(2)} m, h ${f.height}`;
  const interieur = { x: plan.walls.reduce((s, w) => s + w.a.x, 0) / plan.walls.length, z: plan.walls.reduce((s, w) => s + w.a.z, 0) / plan.walls.length };
  for (const f of plan.fixtures) if (JSON.stringify(r.fixtures.find((x) => x.id === f.id)) !== JSON.stringify(f)) out.push(`l'électricien avait posé ${dit(f)} : touché`);
  const neuves = r.fixtures.filter((f) => r.neuves.has(f.id));
  for (const f of neuves) {
    const w = parId.get(f.wallId) as WallSeg;
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    const demi = FIXTURES[f.kind].w / 2;
    if (f.along - demi < 0 || f.along + demi > L) out.push(`${dit(f)} : sort du mur`);
    if (constatsDePose([w], plan.openings, [], [f]).length > 0) out.push(`${dit(f)} : dans une baie`);
    // Celle de la hotte est la seule que la norme admette au-dessus des feux, à 1,80 m au moins.
    if (socketsOf(f.kind) > 0 && !(f.usage === 'H' && f.height >= 1.8) && ['cuisson', 'evier'].includes(socleFaceAuPlan(f.along, f.height, plans.get(f.wallId)?.plans ?? []) ?? '')) out.push(`${dit(f)} : au-dessus des feux ou de l'évier`);
    for (const g of r.fixtures) {
      if (g.id === f.id || g.wallId !== f.wallId || g.side !== f.side || (g.group && g.group === f.group)) continue;
      if (Math.abs(g.height - f.height) < 0.08 && Math.abs(g.along - f.along) < demi + FIXTURES[g.kind].w / 2 - 0.001) out.push(`${dit(f)} : sur ${dit(g)}`);
    }
    // Une prise d'appareil ne va jamais en crédence : personne n'y branche son réfrigérateur.
    if (f.usage && /^(FRI|CG|LV|FO|PL)$/.test(f.usage) && socleFaceAuPlan(f.along, f.height, plans.get(f.wallId)?.plans ?? []) === 'plan') out.push(`${dit(f)} : prise d'appareil en crédence`);
    // Derrière ce qui ne se déplace pas : une colonne, un réfrigérateur, une armoire.
    if (!f.usage && f.kind !== 'tableau') {
      const m = lireLeMur(w, interieur);
      const cache = plan.objects.find((o) => {
        const e = empriseAuMur(o as MeublePose, m);
        const bas = o.transform[13] - o.height / 2 + 1.3;
        return /armoire|dressing|frigo$|colonneFour|biblio/i.test(o.modele) && e.jour > -0.2 && e.jour < 0.3 && f.along > e.t0 + 0.05 && f.along < e.t1 - 0.05 && bas < f.height && bas + o.height > f.height;
      });
      if (cache) out.push(`${dit(f)} : derrière ${cache.modele}`);
    }
  }
  /*
    LE CONTRÔLE N'ACCUSE AUCUNE POSE DE L'AUTO : une alerte ne peut dire que ce
    qui manque et n'a trouvé aucune place, jamais une faute de placement.
  */
  for (const c of r.constats) {
    if (c.severity === 'alerte' && /interdit|trop bas|trop haut|au-dessus d|volume|feux|évier/i.test(c.message) && !/sur \d+/.test(c.message) && plan.fixtures.length === 0) out.push(`contrôle : ${c.message}`);
  }
  return out;
}

/** Une graine, de bout en bout : la pose, ses défauts, et le second appui qui ne doit rien ajouter. */
export function essayer(graine: number): string[] {
  const plan = planDuBanc(pieceAuHasard(graine));
  const r = installer(plan);
  const out = defauts(plan, r);
  const encore = installer({ ...plan, fixtures: r.fixtures }, r.ceiling);
  if (encore.neuves.size > 0) out.push(`le second appui ajoute ${encore.fixtures.filter((f) => encore.neuves.has(f.id)).map((f) => f.kind).join(', ')}`);
  return out;
}
