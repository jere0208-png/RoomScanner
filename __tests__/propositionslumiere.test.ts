/**
 * LES PROPOSITIONS D'ÉCLAIRAGE — les règles, sur tous les logements du banc et
 * dans tous les styles. Aucune coordonnée figée : une idée peut changer de
 * place, elle ne peut pas sortir de la pièce ni passer sous une VMC.
 * Et la pose : un seul geste, un seul « Annuler », aucun numéro déplacé.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { planFrameAngle, roomParts, type Pt } from '../src/geometry/floorplan';
import { ligneDeSpots } from '../src/geometry/ligneDeSpots';
import { listeDuLogement } from '../src/geometry/listedulogement';
import { empriseDe, modeleDe, type StyleDeLuminaire } from '../src/geometry/luminaires';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition, seRemplace, type PlanAEclairer } from '../src/geometry/pieceAEclairer';
import { pieceAuHasard } from '../tools/eclairage/hasard';
import { fautesDe, jumelles } from '../tools/eclairage/regles';
import { proposerEclairage, remettreDAplomb, type PieceAEclairer, type PropositionDEclairage } from '../src/geometry/propositionsLumiere';
import { pointMarks } from '../src/geometry/schema';
import { PAIRE, ecartMax } from '../src/geometry/reperesLumiere';
import { useScanStore } from '../src/store/scanStore';
import { LOGEMENTS, planDuBanc } from '../tools/eclairage/logements';

const STYLES: (StyleDeLuminaire | undefined)[] = [undefined, 'epure', 'chaleureux', 'industriel', 'naturel', 'chic'];
const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const dedans = (p: Pt, c: Pt[]) => {
  let r = false;
  c.forEach((a, i) => {
    const b = c[(i + 1) % c.length];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) r = !r;
  });
  return r;
};
const auMur = (p: Pt, c: Pt[]) =>
  Math.min(
    ...c.map((a, i) => {
      const b = c[(i + 1) % c.length];
      const L = d(a, b) || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (L * L)));
      return d(p, { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
    }),
  );

const ventile = (p: PieceAEclairer) => (p.plafond ?? []).some((c) => c.kind === 'ventilateur');

interface Cas { nom: string; plan: PlanAEclairer; piece: PieceAEclairer; style?: StyleDeLuminaire; ps: PropositionDEclairage[] }
const CAS: Cas[] = LOGEMENTS.flatMap((l) =>
  l.pieces.flatMap((p) => {
    const plan = planDuBanc(l, p);
    const piece = lirePieceAEclairer(plan, 'piece');
    if (!piece) throw new Error(`${l.nom} — ${p.nom} ne se lit pas`);
    return STYLES.map((style) => ({ nom: `${l.nom} — ${p.nom}${style ? ` (${style})` : ''}`, plan, piece, style, ps: proposerEclairage(piece, { style }) }));
  }),
);
/** Toutes les propositions, chacune avec son cas ; les fautes se disent toutes d'un coup. */
const fautes = (f: (c: Cas, p: PropositionDEclairage) => string | false | undefined) =>
  CAS.flatMap((c) => c.ps.flatMap((p) => { const m = f(c, p); return m ? [`${c.nom} · ${p.nom} : ${m}`] : []; }));

const aireDuSol = (c: { x: number; z: number }[]) => Math.abs(c.reduce((t, p, i) => { const q = c[(i + 1) % c.length]; return t + p.x * q.z - q.x * p.z; }, 0)) / 2;

describe('les propositions, dans toutes les pièces du banc', () => {
  it('chaque pièce en a au moins trois, jamais plus de quatorze, la conseillée d’abord', () => {
    for (const c of CAS.filter((x) => !x.style)) {
      expect([c.nom, c.ps.length >= 3]).toEqual([c.nom, true]);
      expect(c.ps.length).toBeLessThanOrEqual(14);
      // Elle peut céder quelques points pour être plus sobre ou servir la table ; aucune autre ne la bat partout à la fois.
      const sert = (q: (typeof c.ps)[number]) => (q.familles.some((f) => f === 'table' || f === 'ilot') ? 2 : q.familles.some((f) => /^(plan|chevets|miroir)$/.test(f)) ? 1 : 0);
      const sortes = (q: (typeof c.ps)[number]) => new Set(q.familles).size;
      const charge = (q: (typeof c.ps)[number]) => q.familles.includes('corniche') && q.familles.some((f) => /^(trame|lignes?|angles|paires|pourtour)$/.test(f));
      const tete = c.ps[0];
      // Des spots semés ET une bande LED : trop pour ce qu'on conseille en premier.
      expect([c.nom, charge(tete)]).toEqual([c.nom, false]);
      expect([c.nom, c.ps.filter((q) => q.note > tete.note + 10 || (q.note > tete.note && q.points.length <= tete.points.length && sortes(q) <= sortes(tete) && sert(q) >= sert(tete) && !charge(q))).map((q) => q.nom)]).toEqual([c.nom, []]);
      expect([c.nom, c.ps[0].points.length <= Math.max(12, aireDuSol(c.piece.contour) / 3)]).toEqual([c.nom, true]);
      expect(new Set(c.ps.map((p) => p.id)).size).toBe(c.ps.length);
      expect([c.nom, c.ps.flatMap((p) => fautesDe(c.piece, p).map((f) => `${p.nom} : ${f}`))]).toEqual([c.nom, []]);
    }
  });

  it('un séjour, une chambre meublée : beaucoup de choix vraiment différents', () => {
    const large = CAS.filter((c) => !c.style && ['sejour', 'chambre'].includes(c.piece.usage) && (c.piece.meubles?.length ?? 0) > 2 && !c.piece.plafondEn && !ventile(c.piece));
    expect(large.length).toBeGreaterThan(5);
    for (const c of large) {
      expect([c.nom, c.ps.length >= 6]).toEqual([c.nom, true]);
      expect([c.nom, new Set(c.ps.map((p) => p.familles.join())).size >= 6]).toEqual([c.nom, true]);
    }
  });

  it('tout est dans la pièce, à une main au moins du mur', () => {
    expect(fautes((c, p) => p.points.some((q) => (q.kind === 'mural' ? auMur(q.at, c.piece.contour) > 0.1 : !dedans(q.at, c.piece.contour) || auMur(q.at, c.piece.contour) < (q.kind === 'led' ? 0.04 : 0.15))) && 'hors de la pièce')).toEqual([]);
  });

  it('deux spots sont à vingt centimètres exprès, ou à plus de cinquante', () => {
    expect(fautes((_c, p) => {
      const s = p.points.filter((q) => q.kind === 'spot').map((q) => q.at);
      return s.some((a, i) => s.some((b, k) => k > i && Math.abs(d(a, b) - PAIRE) > 0.02 && d(a, b) < 0.5)) && 'deux spots se touchent';
    })).toEqual([]);
  });

  it('une trame tient ses écarts : ni trou, ni entassement', () => {
    expect(fautes((c, p) => {
      if (p.famille !== 'trame' || p.points.length < 4 || c.piece.contour.length !== 4) return false;
      const s = p.points.filter((q) => q.kind === 'spot').map((q) => q.at);
      const pas = s.map((a, i) => Math.min(...s.filter((_, k) => k !== i).map((b) => d(a, b))));
      return Math.max(...pas) > ecartMax(c.piece.hauteur) * 1.2 && `écart ${Math.max(...pas).toFixed(2)}`;
    })).toEqual([]);
  });

  it('rien sous la VMC, le détecteur ou le ventilateur', () => {
    expect(fautes((c, p) => p.points.some((q) => q.kind !== 'mural' && !q.trace && (c.piece.plafond ?? []).some((x) => d(x.at, q.at) < 0.3)) && 'sur un appareil du plafond')).toEqual([]);
  });

  it('une suspension laisse passer, sauf au-dessus d’un meuble', () => {
    expect(fautes((c, p) => p.points.some((q) => {
      if (q.kind !== 'dcl' || !q.luminaire.descente) return false;
      const bas = c.piece.hauteur - q.luminaire.descente;
      const surMeuble = (c.piece.meubles ?? []).some((m) => {
        const [x, z] = [q.at.x - m.cx, q.at.z - m.cz];
        const [u, v] = [x * Math.cos(m.yaw) + z * Math.sin(m.yaw), -x * Math.sin(m.yaw) + z * Math.cos(m.yaw)];
        return Math.abs(u) < m.width / 2 + 0.05 && Math.abs(v) < m.depth / 2 + 0.05;
      });
      return bas < (surMeuble || c.piece.usage === 'chambre' ? 1.15 : 1.99);
    }) && 'une suspension où l’on passe la tête')).toEqual([]);
  });

  it('en salle d’eau et dehors, que des luminaires faits pour', () => {
    expect(fautes((c, p) => (['sdb', 'exterieur'].includes(c.piece.usage)) && p.points.some((q) => !modeleDe(q.luminaire.modele)?.humide) && 'un luminaire de pièce sèche')).toEqual([]);
  });

  it('rien au mur dans la baignoire ni la douche', () => {
    expect(fautes((c, p) => p.points.some((q) => q.kind === 'mural' && (c.piece.zonesHumides ?? []).some((z) => dedans({ x: q.at.x + q.mur!.nx * 0.08, z: q.at.z + q.mur!.nz * 0.08 }, z.pts))) && 'applique dans les volumes')).toEqual([]);
  });

  it('chaque luminaire existe, à une taille et dans une finition qui existent, sur un point qui le porte', () => {
    expect(fautes((c, p) => p.points.some((q) => {
      const m = modeleDe(q.luminaire.modele);
      if (!m || !m.points.includes(q.kind)) return true;
      if (q.luminaire.finition && !m.finitions.some((f) => f.id === q.luminaire.finition)) return true;
      if (c.style && !p.styles.includes(c.style)) return true;
      const t = q.luminaire.taille;
      return t !== undefined && (t < m.taille.min - 1e-6 || t > m.taille.max + 1e-6);
    }) && 'luminaire impossible')).toEqual([]);
  });

  it('un luminaire tient dans la pièce, sans toucher les murs', () => {
    expect(fautes((c, p) => p.points.some((q) => q.kind === 'dcl' && !modeleDe(q.luminaire.modele)!.long && auMur(q.at, c.piece.contour) < empriseDe(q.luminaire).long / 2) && 'il touche le mur')).toEqual([]);
  });

  it('des mots simples : deux à sept mots, ni prix ni jargon', () => {
    expect(fautes((_c, p) => {
      const n = p.nom.split(' ').length;
      if (n < 2 || n > 7 || p.nom.length > 42 || new Set(_c.ps.map((q) => q.nom)).size !== _c.ps.length) return `« ${p.nom} »`;
      return /€|prix|lux|lumen|kelvin|\bIP\d|volume|norme|DCL|NF C/i.test(`${p.nom} ${p.raison}`) && `« ${p.raison} »`;
    })).toEqual([]);
  });

  /*
    LE NOM DIT DES LAMPES, PUIS OÙ — relevé de deux lecteurs neufs sur deux : « Barre et plan de travail » n'est pas compris.
    « Plan de travail », « Rangements », « Centre » sont des lieux : aucun ne peut tenir lieu de lampe.
  */
  it('chaque morceau du nom est une lampe que tout le monde connaît', () => {
    const LAMPE = /spots?\b|plafonniers?\b|suspensions?\b|appliques?\b|lampes?\b|barres? lumineuses?|lignes? lumineuses?|ruban lumineux|bande LED|\bautres?$|^une au séjour$/i;
    expect([...new Set(fautes((_c, p) => p.nom.replace(/ (à|sur|au) (table|la table|l’îlot) et (au|à|l’)/g, ' ').split(/, | et /).some((m) => !LAMPE.test(m)) && `« ${p.nom} »`))]).toEqual([]);
  });

  it('le point central est toujours là dans un séjour ou une chambre plate', () => {
    for (const c of CAS.filter((x) => !x.style && ['sejour', 'chambre'].includes(x.piece.usage) && !x.piece.plafondEn && x.piece.contour.length === 4)) {
      // … sauf si un ventilateur tient déjà le milieu.
      expect([c.nom, c.ps.some((p) => ['centre', 'centreAngles', 'table'].includes(p.famille))]).toEqual([c.nom, !ventile(c.piece)]);
    }
  });

  it('les mêmes propositions chaque fois, vite', () => {
    for (const c of CAS) {
      // Un garde-fou contre l'emballement, pas une mesure : la machine partagée de GitHub va du simple au triple.
      // Le vrai temps se lit au tirage (`tools/eclairage/tirage.ts`), sur vingt mille pièces.
      const t = performance.now();
      expect(proposerEclairage(c.piece, { style: c.style })).toEqual(c.ps);
      expect(performance.now() - t).toBeLessThan(1500);
    }
  });
});

describe('la symétrie, dans une pièce rectangulaire et vide', () => {
  const vide = (L: number, l: number, h = 2.5, tourne = 0) => {
    const plan = planDuBanc({ nom: 'épreuve', tourne, pieces: [] } as never, { nom: 'Séjour', forme: [L, l], h } as never);
    return lirePieceAEclairer(plan, 'piece')!;
  };
  it.each([[4, 3], [5.2, 3.8], [6, 4.2], [3, 3]])('%d × %d m : chaque spot a son vis-à-vis', (L, l) => {
    const piece = vide(L, l);
    const ps = proposerEclairage(piece);
    expect(ps.length).toBeGreaterThan(3);
    for (const p of ps) {
      const s = p.points.filter((q) => q.kind === 'spot').map((q) => q.at);
      const rate = s.filter((a) => !s.some((b) => d(b, { x: L - a.x, z: l - a.z }) < 0.02));
      if (['trame', 'angles', 'paires', 'pourtour', 'centreAngles', 'lignes', 'ligne'].includes(p.famille)) expect([p.nom, rate]).toEqual([p.nom, []]);
    }
  });

  it('un logement qui tourne garde les mêmes idées', () => {
    const noms = (deg: number) => proposerEclairage(vide(5.2, 3.8, 2.5, deg)).map((p) => `${p.nom} ${p.points.length}`);
    expect(noms(30)).toEqual(noms(0));
    expect(noms(90)).toEqual(noms(0));
  });

  it('plus haut, moins serré : jamais plus de spots', () => {
    const n = (h: number) => Math.min(...proposerEclairage(vide(6, 4.2, h)).filter((p) => p.familles.some((f) => f === 'trame' || f === 'lignes')).map((p) => p.points.filter((q) => q.kind === 'spot').length));
    expect(n(3)).toBeLessThanOrEqual(n(2.5));
  });

  it('la ligne au nombre voulu en pose autant', () => {
    for (const k of [2, 3, 5, 8, 12]) expect(ligneDeSpots(vide(5, 4), k)!.points).toHaveLength(k);
  });
});

describe('poser une proposition', () => {
  const st = () => useScanStore.getState();
  const plan = (): PlanAEclairer => {
    const s = st();
    return { walls: s.walls, openings: s.openings, rooms: s.rooms, parts: roomParts(s.walls, s.rooms), objects: s.objects, fixtures: s.fixtures, ceiling: s.ceiling, trame: planFrameAngle(s.walls) };
  };
  const marques = () => {
    const s = st();
    return new Map([...pointMarks(listeDuLogement(s.walls, s.rooms, s.fixtures, s.ceiling, s.openings, s.objects, s.reperes).liste.circuits)]);
  };
  const pieces = () => st().rooms.filter((r) => lirePieceAEclairer(plan(), r.id));

  beforeEach(() => {
    st().reset();
    st().ouvrirExemple();
    useScanStore.setState({ dirty: true, scanName: 'Chantier' });
    st().commitCurrent();
  });

  it('l’exemple : ses pièces se lisent', () => expect(pieces().length).toBeGreaterThan(3));

  it('ne renumérote aucun circuit déjà écrit, dans aucune pièce', () => {
    for (const r of pieces()) {
      for (const p of proposerEclairage(lirePieceAEclairer(plan(), r.id)!)) {
        const avant = marques();
        const pose = poseDeLaProposition(plan(), r.id, p);
        const partis = new Set(pose.retirer);
        st().poserEclairage(pose);
        st().retenirLesReperes();
        const apres = marques();
        const change = [...avant].filter(([id, m]) => !partis.has(id) && apres.get(id) !== m);
        expect([r.name, p.nom, change]).toEqual([r.name, p.nom, []]);
        st().undo();
        st().retenirLesReperes();
      }
    }
  });

  it('la lumière d’une pièce seule sur son circuit garde le numéro collé au tableau', () => {
    // Toutes les lampes du logement tiennent dans cette pièce : les remplacer vide le circuit.
    const r = pieces().find((x) => st().ceiling.some((c) => c.roomId === x.id && seRemplace(c)))!;
    useScanStore.setState({ ceiling: st().ceiling.filter((c) => c.roomId === r.id), fixtures: st().fixtures.filter((f) => f.kind !== 'applique'), reperes: null, dirty: true });
    st().commitCurrent();
    st().openSave(st().currentSaveId!);
    const avant = marques().get(st().ceiling.find(seRemplace)!.id)!;
    expect(avant).toMatch(/^C\d+$/);
    const p = proposerEclairage(lirePieceAEclairer(plan(), r.id)!)[0];
    const pose = poseDeLaProposition(plan(), r.id, p);
    st().poserEclairage(pose);
    st().retenirLesReperes();
    const apres = marques();
    expect(pose.ceiling.map((c) => apres.get(c.id))).toContain(avant);
  });

  it('« Annuler » ne laisse rien : ni point, ni interrupteur, ni numéro, ni « à enregistrer »', () => {
    for (const r of pieces()) {
      const p = proposerEclairage(lirePieceAEclairer(plan(), r.id)!)[0];
      if (!p) continue;
      const s = st();
      const [plafond, murs, reperes, n] = [s.ceiling, s.fixtures, s.reperes, marques()];
      st().poserEclairage(poseDeLaProposition(plan(), r.id, p));
      expect(st().ceiling).not.toEqual(plafond);
      st().retenirLesReperes();
      st().undo();
      st().retenirLesReperes();
      expect(st().ceiling).toEqual(plafond);
      expect(st().fixtures).toEqual(murs);
      expect(st().reperes).toEqual(reperes);
      expect(marques()).toEqual(n);
      expect(st().dirty).toBe(false);
    }
  });

  it('remplace l’éclairage de la pièce, et lui seul', () => {
    const r = pieces()[0];
    const p = proposerEclairage(lirePieceAEclairer(plan(), r.id)!)[0];
    const autres = st().ceiling.filter((c) => c.roomId !== r.id || !seRemplace(c));
    const pose = poseDeLaProposition(plan(), r.id, p);
    st().poserEclairage(pose);
    expect(st().ceiling.filter((c) => c.roomId !== r.id || !seRemplace(c))).toEqual(autres);
    expect(st().ceiling.filter((c) => c.roomId === r.id && seRemplace(c))).toHaveLength(p.points.filter((q) => q.kind !== 'mural').length);
    // Tout s'allume : chaque point a sa commande, qui existe.
    const f = new Set(st().fixtures.map((x) => x.id));
    for (const c of pose.ceiling) expect(c.commands?.length && c.commands.every((x) => f.has(x))).toBeTruthy();
    // Reposer une autre idée ne laisse rien de la première.
    const q = proposerEclairage(lirePieceAEclairer(plan(), r.id)!)[1];
    st().poserEclairage(poseDeLaProposition(plan(), r.id, q));
    expect(st().ceiling.filter((c) => c.roomId === r.id && seRemplace(c))).toHaveLength(q.points.filter((x) => x.kind !== 'mural').length);
  });

  it('la table a bougé : on propose de recentrer sa lampe, qui garde son identité', () => {
    const l = LOGEMENTS.find((x) => x.nom.startsWith('2 '))!;
    const sejour = l.pieces.find((x) => x.nom === 'Séjour')!;
    const vide = planDuBanc(l, sejour);
    const p = proposerEclairage(lirePieceAEclairer(vide, 'piece')!).find((x) => x.familles.includes('table'))!;
    const eclaire = { ...vide, ...avecLaPose(vide, poseDeLaProposition(vide, 'piece', p)) };
    expect(remettreDAplomb(lirePieceAEclairer(eclaire, 'piece')!)).toBeNull();
    const table = eclaire.objects.find((o) => (o as { modele?: string }).modele === 'tableRepas')!;
    const bouge = { ...eclaire, objects: eclaire.objects.map((o) => (o === table ? { ...o, transform: o.transform.map((v, i) => (i === 12 ? v + 0.4 : i === 14 ? v + 0.3 : v)) } : o)) } as PlanAEclairer;
    const r = remettreDAplomb(lirePieceAEclairer(bouge, 'piece')!)!;
    expect(r).not.toBeNull();
    const pose = poseDeLaProposition(bouge, 'piece', r);
    expect(pose.ceiling.map((c) => c.id).sort()).toEqual([...pose.retirer].sort());
    const c = { x: pose.ceiling.reduce((t, q) => t + q.at.x, 0) / pose.ceiling.length, z: pose.ceiling.reduce((t, q) => t + q.at.z, 0) / pose.ceiling.length };
    expect(d(c, { x: table.transform[12] + 0.4, z: table.transform[14] + 0.3 })).toBeLessThan(0.02);
    expect(remettreDAplomb(lirePieceAEclairer({ ...bouge, ...avecLaPose(bouge, pose) }, 'piece')!)).toBeNull();
  });

  it('la phrase dit ce qui se pose et où, à qui n’y connaît rien', () => {
    const mal = CAS.flatMap((c) => c.ps.map((p) => `${c.nom} : ${p.raison}`)).filter((t) => /avec (plan|salon|séjour|rangements|bureau|centre)|un suspension|, avec |undefined/.test(t));
    expect(mal).toEqual([]);
  });

  it('trois cents pièces au hasard, jugées par des règles écrites à part', () => {
    const fautes: string[] = [];
    let peu = 0;
    for (let g = 1; g <= 300; g++) {
      const { l, p } = pieceAuHasard(g);
      const piece = lirePieceAEclairer(planDuBanc(l, p), 'piece')!;
      const ps = proposerEclairage(piece);
      if (ps.length < 3 && piece.usage !== 'exterieur') peu += 1;
      for (const q of ps) for (const f of fautesDe(piece, q)) fautes.push(`${g} ${p.nom} · ${q.nom} : ${f}`);
      ps.forEach((a, i) => ps.slice(i + 1).forEach((b) => { if (jumelles(a, b)) fautes.push(`${g} ${p.nom} · ${a.nom} = ${b.nom}`); }));
    }
    expect(fautes).toEqual([]);
    // Un placard sous pente n'a parfois qu'une place : trois pièces sur cent, pas plus.
    expect(peu).toBeLessThan(9);
  });

  it('compléter : les lampes en place restent, ce qui s’ajoute ne les touche pas', () => {
    let vus = 0;
    for (const l of LOGEMENTS) for (const x of l.pieces) {
      const vide = planDuBanc(l, x);
      const p = proposerEclairage(lirePieceAEclairer(vide, 'piece')!).at(-1);
      if (!p) continue;
      const plein = { ...vide, ...avecLaPose(vide, poseDeLaProposition(vide, 'piece', p)) };
      const piece = lirePieceAEclairer(plein, 'piece')!;
      expect([x.nom, piece.deja!.length]).toEqual([x.nom, p.points.length]);
      for (const q of proposerEclairage(piece, { completer: true })) {
        vus += 1;
        expect([l.nom, x.nom, q.nom, poseDeLaProposition(plein, 'piece', q).retirer]).toEqual([l.nom, x.nom, q.nom, []]);
        for (const n of q.points) for (const o of piece.deja!) if (!n.trace && !o.trace && !n.mur && !o.mur) expect([x.nom, q.nom, d(n.at, o.at) > 0.6]).toEqual([x.nom, q.nom, true]);
      }
    }
    expect(vus).toBeGreaterThan(30);
  });

  it('l’aperçu ne touche pas au plan', () => {
    const r = pieces()[0];
    const s = st();
    const p = proposerEclairage(lirePieceAEclairer(plan(), r.id)!)[0];
    const vu = avecLaPose(s, poseDeLaProposition(plan(), r.id, p));
    expect(vu.ceiling).not.toEqual(s.ceiling);
    expect(st().ceiling).toBe(s.ceiling);
    expect(st().dirty).toBe(false);
  });

  it('régler toute une ligne : un geste, un « Annuler »', () => {
    const lampes = st().ceiling.filter((c) => c.kind === 'dcl').slice(0, 2);
    const avant = st().ceiling;
    const l = { modele: 'dome', finition: 'noir' };
    st().reglerLuminaires(Object.fromEntries(lampes.map((c) => [c.id, l])));
    expect(st().ceiling.filter((c) => c.luminaire?.modele === 'dome')).toHaveLength(lampes.length);
    st().undo();
    expect(st().ceiling).toEqual(avant);
    // Un curseur tenu au doigt ne fait qu'un pas.
    for (const t of [0.3, 0.4, 0.5]) st().reglerLuminaires({ [lampes[0].id]: { ...l, taille: t } }, 'taille');
    st().undo();
    expect(st().ceiling).toEqual(avant);
  });
});
