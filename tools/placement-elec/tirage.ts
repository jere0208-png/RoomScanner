/**
 * LE TIRAGE : des pièces au hasard, et ce qui ne doit JAMAIS arriver.
 *
 * Quinze logements dessinés à la main montrent qu'une pose est bonne ; des
 * milliers de pièces tirées au sort montrent qu'aucune n'est absurde. La graine
 * fait la pièce : un défaut se rejoue avec son numéro.
 */
import { FIXTURES, socketsOf, USAGES, type Fixture } from '../../src/geometry/electrical';
import { alimentationDe } from '../../src/geometry/branchements';
import { centreDe, contreLeMur, dessusDe, devantLeMur, empriseAuMur, lireLeMur, surLeMur, type MeublePose } from '../../src/geometry/faitsDePiece';
import { solDesMurs, type WallSeg } from '../../src/geometry/floorplan';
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

/** Les meubles d'une pièce, contre ses murs, au hasard et parfois l'un sur l'autre. */
function meubler(h: () => number, nom: string, L: number, P: number): Meuble[] {
  const entre = (a: number, b: number) => a + (b - a) * h();
  const meubles: Meuble[] = [];
  if (h() <= 0.15) return meubles;
  for (const choix of MEUBLES[nom] ?? []) {
    if (h() < 0.2) continue;
    const cle = choix[Math.floor(h() * choix.length)];
    const i = Math.floor(h() * 4);
    const recul = entre(0.28, 0.4) + (/lit|canape|table|ilot/.test(cle) ? 0.6 * h() : 0);
    const t = entre(0.35, (i % 2 ? P : L) - 0.35);
    meubles.push(i === 0 ? [cle, t, recul, 0] : i === 1 ? [cle, L - recul, t, 90] : i === 2 ? [cle, t, P - recul, 180] : [cle, recul, t, 270]);
  }
  return meubles;
}

/**
 * UN LOGEMENT ENTIER, au hasard : des pièces en rang, sur un couloir ou en
 * enfilade. Le tableau, le lave-linge et le va-et-vient ne se jugent pas dans une
 * pièce seule, et le tirage n'en connaissait pas d'autres.
 */
export function logementAuHasard(graine: number): LogementDuBanc {
  const h = hasard(graine + 1e6);
  const entre = (a: number, b: number) => a + (b - a) * h();
  const couloir = h() < 0.6;
  const z0 = couloir ? 1.3 : 0;
  const noms = ['Séjour cuisine', 'Salle de bains', 'Chambre', 'Cuisine', 'Séjour', 'Buanderie', 'Bureau', 'WC'].filter((_, i) => i < 2 || h() < 0.4);
  const pieces: LogementDuBanc['pieces'] = [];
  const baies: BaieDuBanc[] = [];
  let x = 0;
  noms.forEach((nom, i) => {
    const petite = /bains|WC|Buanderie/.test(nom);
    const [L, P] = [nom === 'WC' ? entre(1, 1.4) : petite ? entre(1.6, 2.6) : entre(2.6, 5.5), petite ? entre(1.6, 2.6) : entre(2.6, 4.5)];
    pieces.push({ id: `p${i}`, nom, au: [x, z0], forme: [L, P], meubles: meubler(h, nom, L, P) });
    const t = entre(0.1, 0.25);
    if (couloir) baies.push({ type: 'door', seg: [x + t, 1.25, x + t + 0.73, 1.25] });
    else if (i > 0) baies.push({ type: 'door', seg: [x - 0.05, t, x - 0.05, t + 0.73] });
    if (!petite && h() < 0.8) baies.push({ type: 'window', seg: [x + L / 2 - 0.5, z0 + P, x + L / 2 + 0.5, z0 + P], allege: 0.95, ...(h() < 0.5 ? { volet: 'roulant' as const } : {}) });
    x += L + 0.1;
  });
  if (couloir) pieces.push({ id: 'cou', nom: h() < 0.5 ? 'Entrée' : 'Couloir', au: [0, 0], forme: [x - 0.1, 1.2], meubles: meubler(h, 'Couloir', x - 0.1, 1.2) });
  baies.push({ type: 'door', seg: couloir ? [0, 0.15, 0, 1.05] : [0, 1.2, 0, 2.1] });
  return { nom: `logement n° ${graine}`, pieces, baies };
}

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
  const meubles = meubler(h, nom, L, P);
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
  for (const f of plan.fixtures) if (JSON.stringify(r.fixtures.find((x) => x.id === f.id)) !== JSON.stringify(f)) out.push(`l'électricien avait posé ${dit(f)} : touché`);
  const neuves = r.fixtures.filter((f) => r.neuves.has(f.id));
  for (const f of neuves) {
    const w = parId.get(f.wallId) as WallSeg;
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z);
    const demi = FIXTURES[f.kind].w / 2;
    if (f.along - demi < 0 || f.along + demi > L) out.push(`${dit(f)} : sort du mur`);
    if (constatsDePose([w], plan.openings, [], [f]).length > 0) out.push(`${dit(f)} : dans une baie`);
    // Le plan de travail se juge de SON côté de la cloison : la vasque de la pièce d'à côté n'y est pour rien.
    const cote = (q: { x: number; z: number }) => Math.sign(((q.z - w.a.z) * (w.b.x - w.a.x) - (q.x - w.a.x) * (w.b.z - w.a.z)) * f.side);
    const siensAuPlan = (plans.get(f.wallId)?.plans ?? []).filter((q) => !q.ici || cote(q.ici) > 0);
    // Celle de la hotte est la seule que la norme admette au-dessus des feux, à 1,80 m au moins.
    if (socketsOf(f.kind) > 0 && !(f.usage === 'H' && f.height >= 1.8) && ['cuisson', 'evier'].includes(socleFaceAuPlan(f.along, f.height, siensAuPlan) ?? '')) out.push(`${dit(f)} : au-dessus des feux ou de l'évier`);
    for (const g of r.fixtures) {
      if (g.id === f.id || g.wallId !== f.wallId || g.side !== f.side || (g.group && g.group === f.group)) continue;
      if (Math.abs(g.height - f.height) < 0.08 && Math.abs(g.along - f.along) < demi + FIXTURES[g.kind].w / 2 - 0.001) out.push(`${dit(f)} : sur ${dit(g)}`);
    }
    // Une prise d'appareil ne va jamais en crédence : personne n'y branche son réfrigérateur.
    if (f.usage && /^(FRI|CG|LV|FO|PL)$/.test(f.usage) && socleFaceAuPlan(f.along, f.height, siensAuPlan) === 'plan') out.push(`${dit(f)} : prise d'appareil en crédence`);
    const m = lireLeMur(w, devantLeMur({ ...lireLeMur(w, w.a), n: { x: -((w.b.z - w.a.z) / L) * f.side, z: ((w.b.x - w.a.x) / L) * f.side } }, L / 2, 1));
    const chezElle = plan.rooms.find((p) => p.wallIds.includes(f.wallId));
    const vus = plan.objects.filter((o) => o.roomId === chezElle?.id).map((o) => ({ o, e: empriseAuMur(o as MeublePose, m), haut: dessusDe(o as MeublePose, solDesMurs(plan.walls)) })).filter(({ e }) => e.jour > -0.4 && e.t > -0.3 && e.t < L + 0.3);
    // LE TABLEAU : 60 cm de mur nu du sol au plafond, et de quoi se tenir devant.
    if (f.kind === 'tableau') {
      for (const { o, e, haut } of vus) if (haut > 0.1 && e.jour < 0.65 && e.t0 < f.along + 0.29 && e.t1 > f.along - 0.29) out.push(`tableau : ${o.modele} devant ou dessous`);
      for (const q of plan.openings) {
        const [a, b] = [surLeMur(m, q.a), surLeMur(m, q.b)];
        if (Math.abs(a.d) < 0.2 && Math.min(a.t, b.t) < f.along + 0.29 && Math.max(a.t, b.t) > f.along - 0.29) out.push('tableau : au droit d’une baie');
      }
      for (const g of r.fixtures) if (g !== f && g.wallId === f.wallId && g.side === f.side && Math.abs(g.along - f.along) < 0.28 + FIXTURES[g.kind].w / 2) out.push(`tableau : ${g.kind} dans l’espace technique`);
      if (/bains|WC|salle d.eau|chambre/i.test(chezElle?.name ?? '')) out.push(`tableau en ${chezElle?.name}`);
    }
    // UNE COMMANDE CACHÉE : quel que soit le meuble, on ne le tire pas pour allumer.
    if (['inter', 'va', 'poussoir', 'voletCmd', 'thermostat'].includes(f.kind)) {
      const devant = vus.find(({ o, e, haut }) => e.jour < 0.3 && f.along > e.t0 + 0.02 && f.along < e.t1 - 0.02 && haut > f.height && haut - o.height < f.height);
      if (devant) out.push(`${dit(f)} : derrière ${devant.o.modele}`);
    }
    // Derrière ce qui ne se déplace pas : une colonne, un réfrigérateur, une armoire.
    if (!f.usage && f.kind !== 'tableau') {
      const cache = plan.objects.find((o) => {
        const e = empriseAuMur(o as MeublePose, m);
        const bas = o.transform[13] - o.height / 2 + 1.3;
        return /armoire|dressing|frigo$|colonneFour|biblio/i.test(o.modele) && e.jour > -0.2 && e.jour < 0.3 && f.along > e.t0 + 0.05 && f.along < e.t1 - 0.05 && bas < f.height && bas + o.height > f.height;
      });
      if (cache) out.push(`${dit(f)} : derrière ${cache.modele}`);
    }
  }
  // UN GROS APPAREIL SANS PRISE À LUI, alors que rien ne le dit.
  for (const o of plan.objects) {
    const quoi = alimentationDe(o as MeublePose, solDesMurs(plan.walls));
    const adosse = quoi && plan.walls.some((w) => contreLeMur(o as MeublePose, lireLeMur(w, centreDe(o as MeublePose))));
    const mot = quoi && USAGES.find((u) => u.sigle === quoi.usage)?.label.toLowerCase();
    if (quoi && adosse && !r.fixtures.some((f) => f.usage === quoi.usage) && !r.rapport.some((l) => /à placer sur place/.test(l) && l.toLowerCase().includes(mot!))) out.push(`${o.modele} sans prise`);
  }
  // PAS DE TABLEAU : le rapport doit le dire, ou le contrôle.
  if (r.fixtures.length > 0 && !r.fixtures.some((f) => f.kind === 'tableau') && !r.rapport.some((l) => /^Tableau électrique : /.test(l)) && !r.constats.some((c) => /tableau/i.test(c.message))) out.push('pas de tableau, et rien ne le dit');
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
export function essayer(graine: number, tirer: (g: number) => LogementDuBanc = pieceAuHasard): string[] {
  const plan = planDuBanc(tirer(graine));
  const r = installer(plan);
  const out = defauts(plan, r);
  const encore = installer({ ...plan, fixtures: r.fixtures }, r.ceiling);
  if (encore.neuves.size > 0) out.push(`le second appui ajoute ${encore.fixtures.filter((f) => encore.neuves.has(f.id)).map((f) => f.kind).join(', ')}`);
  return out;
}
