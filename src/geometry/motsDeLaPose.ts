/**
 * OÙ S'ÉCRIT « LIT » À CÔTÉ DE SA PRISE — après « Normes auto », chaque plaque
 * neuve dit à quoi elle sert. Le mot se range dans la pièce, du côté où l'on se
 * tient, sans jamais couvrir un nom de pièce, un symbole ou un autre mot. Faute
 * de place il se tait : on zoome, et il paraît.
 */
interface P {
  x: number;
  y: number;
}
export interface BoiteDeMot extends P {
  w: number;
  h: number;
}
export interface MotAPoser {
  id: string;
  mot: string;
  /** Le centre de son symbole, sur la feuille. */
  p: P;
  /** Vers la pièce, sur la feuille : un vecteur de longueur 1. */
  n: P;
}
export interface MotPose extends MotAPoser {
  /** Du symbole au milieu du mot, et sa taille, à l'encre 1. */
  ecart: P;
  w: number;
  h: number;
}

export const CORPS_DU_MOT = 9;
const seTouchent = (a: BoiteDeMot, b: BoiteDeMot) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function rangerLesMots(
  mots: MotAPoser[],
  o: {
    /** Le rayon d'un symbole, sur la feuille. */
    rayon: number;
    /** Ce que vaut un point d'encre sur la feuille : plus on zoome, moins le mot prend de place. */
    k: number;
    /** Les noms de pièces, et tout symbole déjà dessiné. */
    obstacles: BoiteDeMot[];
    /** Le mot reste-t-il dans la pièce de son symbole ? */
    dedans: (coins: P[], de: MotAPoser) => boolean;
  },
): MotPose[] {
  const pris = [...o.obstacles];
  const vus = new Set<string>();
  // Chaque mot une première fois d'abord ; ses répétitions, puis le ménage, qui se devine, prennent ce qui reste.
  const rang = new Map(mots.map((m) => {
    const neuf = !vus.has(m.mot);
    vus.add(m.mot);
    return [m.id, m.mot === 'Ménage' ? 2 : neuf ? 0 : 1];
  }));
  const out: MotPose[] = [];
  for (const m of [...mots].sort((a, b) => rang.get(a.id)! - rang.get(b.id)!)) {
    const w = m.mot.length * CORPS_DU_MOT * 0.56 + 4;
    const h = CORPS_DU_MOT + 3;
    const recul = o.rayon / o.k + 1.5 + Math.abs(m.n.x) * (w / 2) + Math.abs(m.n.y) * (h / 2);
    const t = { x: -m.n.y, y: m.n.x };
    // Deux plaques d'un même besoin côte à côte : le mot se dit une fois.
    if (out.some((q) => q.mot === m.mot && Math.hypot(q.p.x - m.p.x, q.p.y - m.p.y) < (w + h) * o.k)) continue;
    // Un pas de côté dans la longueur du mur, le plus petit d'abord : décalé d'un meuble, le mot nomme le voisin.
    const pas = Math.abs(t.x) * (w / 2) + Math.abs(t.y) * h;
    const essais = [0, 1].flatMap((r) => [0, 0.2, -0.2, 0.4, -0.4, 0.7, -0.7, 1, -1].map((c) => ({ x: m.n.x * (recul + r * h) + t.x * c * pas, y: m.n.y * (recul + r * h) + t.y * c * pas })));
    for (const ecart of essais) {
      const b = { x: m.p.x + (ecart.x - w / 2) * o.k, y: m.p.y + (ecart.y - h / 2) * o.k, w: w * o.k, h: h * o.k };
      const coins = [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x + b.w, y: b.y + b.h }, { x: b.x, y: b.y + b.h }];
      if (pris.some((q) => seTouchent(b, q)) || !o.dedans(coins, m)) continue;
      pris.push(b);
      out.push({ ...m, ecart, w, h });
      break;
    }
  }
  return out;
}
