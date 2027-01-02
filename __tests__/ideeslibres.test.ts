/**
 * AUCUNE IDÉE DE MEUBLES NE BARRE UNE PORTE, et la télévision ne va pas devant
 * une fenêtre.
 *
 * Constat (02/01/2027), logement fait de tuiles, séjour avec balcon, première
 * idée : le canapé d'angle mordait de vingt-cinq centimètres sur la
 * porte-fenêtre, le meuble de la télé était sous la fenêtre, et rien ne le
 * disait. L'épreuve d'avant regardait des pièces écrites pour elle ; ici, toutes
 * les pièces de logements tirés au hasard (graine), et toutes leurs idées.
 * Le juge ne connaît pas le moteur : il lit les ouvertures du plan et l'emprise
 * de chaque meuble. `LOGEMENTS=2000` : plus de logements.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { useScanStore } from '../src/store/scanStore';
import { MODELES_DE_PIECE } from '../src/screens/result/AddRoomSheet';
import { roomParts, solDesMurs, type Pt, type WallSeg } from '../src/geometry/floorplan';
import { proposerMeubles, type MeubleDIdee } from '../src/geometry/ideesDeMeubles';
import { lirePieceAVivre, type PlanAMeubler } from '../src/geometry/pieceAVivre';
import { bat } from '../src/geometry/modelesOuvertures';
import { hasard } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const plan = (): PlanAMeubler => {
  const s = st();
  return { walls: s.walls, openings: s.openings, rooms: s.rooms, parts: roomParts(s.walls, s.rooms), objects: s.objects };
};

/** Ce que `m` couvre d'une bande de `prof` mètres devant la baie, en mètres de baie. */
function couvre(m: MeubleDIdee, o: WallSeg, prof: number): number {
  const L = Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z);
  const u = { x: (o.b.x - o.a.x) / L, z: (o.b.z - o.a.z) / L };
  if (Math.hypot(m.cx - (o.a.x + o.b.x) / 2, m.cz - (o.a.z + o.b.z) / 2) > (L + m.width + m.depth) / 2 + prof) return 0;
  const [c, s] = [Math.cos(m.yaw), Math.sin(m.yaw)];
  // Un canapé d'angle est plein le long de son dos, et d'un seul côté devant : son cadre est le juge le plus sévère.
  const dedans = (p: Pt) => Math.abs((p.x - m.cx) * c + (p.z - m.cz) * s) < m.width / 2 - 0.02 && Math.abs(-(p.x - m.cx) * s + (p.z - m.cz) * c) < m.depth / 2 - 0.02;
  let n = 0;
  for (let t = 0.01; t < L; t += 0.02) {
    let touche = false;
    for (let k = -prof; k <= prof && !touche; k += 0.05) touche = dedans({ x: o.a.x + u.x * t - u.z * k, z: o.a.z + u.z * t + u.x * k });
    if (touche) n++;
  }
  return n * 0.02;
}
const auBord = (o: WallSeg, contour: Pt[]) => {
  const p = { x: (o.a.x + o.b.x) / 2, z: (o.a.z + o.b.z) / 2 };
  return contour.some((a, i) => {
    const b = contour[(i + 1) % contour.length];
    const [ex, ez] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez || 1e-9)));
    return Math.hypot(p.x - a.x - ex * t, p.z - a.z - ez * t) < 0.3;
  });
};
/** Les ouvertures sont sur l'axe du mur : cinquante-cinq centimètres de là, c'est un pas devant la baie. */
const UN_PAS = 0.55;
/** Un vantail de porte a ses montants : dix centimètres de chaque côté ne gênent personne. Une baie, rien. */
const ADMIS = (o: WallSeg) => (o.type !== 'window' && bat(o) ? 0.12 : 0.05);

type Jugee = { idees: number; tele: number; fautes: string[] };
export function fautes(pl: PlanAMeubler, roomId: string): Jugee {
  const lue = lirePieceAVivre(pl, roomId);
  if (!lue) return { idees: 0, tele: 0, fautes: [] };
  const sol = solDesMurs(pl.parts.find((p) => p.roomId === roomId)!.walls);
  const baies = pl.openings.filter((o) => auBord(o, lue.piece.contour)).map((o) => ({ o, bas: o.yCenter - o.height / 2 - sol }));
  const nom = pl.rooms.find((r) => r.id === roomId)!.name;
  const idees = proposerMeubles(lue.piece, { max: 30 });
  const out: string[] = [];
  let tele = 0;
  for (const i of idees) {
    if (i.poses.some((m) => /^(meubleTv|tv)/.test(m.cle))) tele++;
    for (const m of i.poses) {
      if (m.haut < 0.05 || m.bas > 1.9) continue;
      for (const { o, bas } of baies) {
        const onPasse = o.type !== 'window' || bas < 0.15;
        const cm = onPasse ? couvre(m, o, UN_PAS) : 0;
        if (cm > ADMIS(o)) out.push(`${nom}, « ${i.nom} » : ${m.cle} barre ${(cm * 100).toFixed(0)} cm de ${o.type === 'window' ? 'porte-fenêtre' : 'porte'} (${Math.hypot(o.b.x - o.a.x, o.b.z - o.a.z).toFixed(2)})`);
        if (o.type === 'window' && /^(meubleTv|tv)/.test(m.cle) && couvre(m, o, 0.28) > 0.06) out.push(`${nom}, « ${i.nom} » : ${m.cle} devant une fenêtre`);
      }
    }
  }
  return { idees: idees.length, tele, fautes: out };
}

/** De trois à neuf tuiles, balcons plus souvent qu'au tirage ; une sur cinq à une taille quelconque, accrochée où l'on veut. */
function batir(graine: number): string {
  const h = hasard(graine);
  for (let i = 0; i < 9; i++) h();
  st().commencerAuClavier();
  const n = 3 + Math.floor(h() * 6);
  const noms: string[] = [];
  for (let k = 0; k < n; k++) {
    const m = k > 0 && h() < 0.25 ? MODELES_DE_PIECE.find((x) => x.nom === 'Balcon')! : k === 0 && h() < 0.2 ? MODELES_DE_PIECE.find((x) => x.nom === 'Séjour')! : MODELES_DE_PIECE[Math.floor(h() * MODELES_DE_PIECE.length)];
    const [mesure, a, b, mur] = [h() < 0.2, h(), h(), h()];
    const cote = (t: number, v: number) => Math.round(v * (0.75 + t * 0.7) * 100) / 100;
    const murs = st().walls.filter((w) => w.type === 'wall');
    const [l, p] = mesure ? [cote(a, m.largeur), cote(b, m.profondeur)] : [m.largeur, m.profondeur];
    st().poserUnePiece(l, p, m.nom, murs.length > 0 && mur < 0.5 ? { mur: murs[Math.floor(mur * 2 * murs.length)].id } : undefined);
    noms.push(m.nom);
  }
  return noms.join(' > ');
}

const LOGEMENTS = Number(process.env.LOGEMENTS ?? 200);
it(`${LOGEMENTS} logements de tuiles : toutes les idées laissent passer, la télé loin des fenêtres`, () => {
  const mal: string[] = [];
  let juges = 0;
  const compte = new Map<string, { pieces: number; idees: number; tele: number; vides: number }>();
  for (let g = 1; g <= LOGEMENTS; g++) {
    const suite = batir(g * 7919);
    const pl = plan();
    let sejours = 0;
    for (const r of st().rooms) {
      // Un séjour coûte vingt fois un balcon : un par logement, un logement sur deux, et l'épreuve
      // tient dans la minute. `TABLEAU=1` les juge tous.
      if (/^Séjour/.test(r.name) && (++sejours > 1 || g % 2 === 0) && !process.env.TABLEAU) continue;
      if (sejours === 1 && /^Séjour/.test(r.name)) juges++;
      const f = fautes(pl, r.id);
      const nom = r.name.replace(/ \d+$/, '');
      const c = compte.get(nom) ?? { pieces: 0, idees: 0, tele: 0, vides: 0 };
      compte.set(nom, { pieces: c.pieces + 1, idees: c.idees + f.idees, tele: c.tele + f.tele, vides: c.vides + Number(f.idees === 0) });
      if (f.fautes.length) mal.push(`graine ${g * 7919}, ${suite} : ${f.fautes[0]}`);
    }
  }
  if (process.env.TABLEAU) console.table([...compte].map(([nom, c]) => ({ nom, ...c })));
  expect(mal.slice(0, 40)).toEqual([]);
  // Une épreuve qui ne juge plus de séjour serait verte pour rien.
  expect(juges).toBeGreaterThan(LOGEMENTS / 8);
}, 600000);
