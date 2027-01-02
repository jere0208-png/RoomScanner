/**
 * UN BALCON EST UN BALCON DÈS QU'IL EXISTE, par quelque chemin qu'on le crée.
 *
 * Un débutant l'a créé « Sur mesure » et nommé « Balcon » d'emblée : quatre murs
 * de 2,50 m et une porte de chambre. Renommé, il devenait juste. Ici, le tableau :
 * chaque chemin × chaque nom × chaque plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import { simuler, useScanStore } from '../src/store/scanStore';
import { estGardeCorps, niveauDe, roomParts, solDesMurs, type WallSeg } from '../src/geometry/floorplan';
import { perceeDans } from '../src/geometry/apresLeGeste';
import { bordsDuBalcon } from '../src/geometry/gardecorps';
import { placesLibres } from '../src/geometry/placeDePiece';
import { modeleDe } from '../src/geometry/modelesOuvertures';
import { matieresDesSols } from '../src/ui/maquette';
import { ceQuElleA, motDeLaPiece } from '../src/ui/motDeLaPiece';
import { PRETS, RELEVES } from '../tools/epreuves/plansReleves';

const st = () => useScanStore.getState();
const piece = (id: string) => st().rooms.find((r) => r.id === id)!;
const murs = (id: string) => st().walls.filter((w) => piece(id).wallIds!.includes(w.id));
const voisines = (w: WallSeg, sauf: string) => st().rooms.filter((r) => r.id !== sauf && r.wallIds?.includes(w.id));
const portesDe = (id: string, sauf: string[] = []) => {
  const ici = st().walls.filter((w) => niveauDe(w) === st().niveauCourant);
  return st().openings.filter((o) => !sauf.includes(o.id) && murs(id).some((w) => perceeDans(o, w, ici))).map((o) => modeleDe(o, solDesMurs(ici)));
};
/** Ce qui cloche dans ce balcon ; rien : il est juste. */
const fautes = (id: string, portesDAvant: string[] = []): string[] => {
  const f: string[] = [];
  const bords = bordsDuBalcon(st(), id);
  for (const w of bords) if (!estGardeCorps(w)) f.push(`bord plein ${w.id}`);
  for (const w of murs(id)) if (estGardeCorps(w) && voisines(w, id).length > 0) f.push('garde-corps vers le logement');
  if (!/loggia/i.test(piece(id).name) && bords.length === 0) f.push('aucun garde-corps');
  const accole = murs(id).some((w) => voisines(w, id).length > 0);
  const portes = portesDe(id);
  // Une fenêtre tient déjà tout le mur commun : rien à percer, et le message dit « sans porte ».
  const percable = murs(id).some((w) => voisines(w, id).length > 0 && placesLibres(w, st()).some(([a, b]) => b - a >= 0.7));
  // Une porte du logement relevé donnait déjà là : elle existe, et l'on passe par elle.
  const passe = portesDAvant.length > 0 && portes.includes('porte') && !portesDe(id, portesDAvant).includes('porte');
  if (accole && !passe && (percable || portes.length === 0) && !portes.some((m) => m === 'portefenetre' || m === 'baie2' || m === 'baie3')) f.push(`portes : ${portes.join()}`);
  if (portesDe(id, portesDAvant).includes('porte')) f.push('porte de chambre');
  if (!accole && portes.length > 0) f.push('porte dans le vide');
  if (matieresDesSols([piece(id)])[id] !== 'carrelage') f.push('parquet dehors');
  if (!roomParts(st().walls, st().rooms).find((p) => p.roomId === id)?.surface?.exact) f.push('ouvert');
  return f;
};
/** Au-delà du plan, à droite : un rectangle qui ne touche rien. */
const auLarge = (l: number, p: number) => {
  const x = Math.max(0, ...st().walls.flatMap((w) => [w.a.x, w.b.x])) + 3;
  return [{ x, z: 0 }, { x: x + l, z: 0 }, { x: x + l, z: p }, { x, z: p }];
};
const CHEMINS: Record<string, (nom: string) => string | null> = {
  'sur mesure, ou au tiroir': (nom) => st().poserUnePiece(4, 1.2, nom),
  'sur mesure, petite': (nom) => st().poserUnePiece(1.6, 0.9, nom),
  'glissée au doigt': (nom) => {
    const z = Math.max(...st().walls.flatMap((w) => [w.a.z, w.b.z]));
    return st().poserUnePiece(3, 1.3, nom, { doigt: { x: 2, z: z + 0.8 } });
  },
  'accolée à un mur': (nom) => st().addRoomBox(3, 1.2, nom, null, { auNu: true }),
  libre: (nom) => st().addRoomLibre(3, 1.4, nom, { auNu: true }),
  'tirée au doigt': (nom) => st().addRoomRect(auLarge(3, 1.5)[0], auLarge(3, 1.5)[2], nom),
  tracée: (nom) => st().addRoomPolygone(auLarge(3, 1.5), { nom }),
  'posée puis nommée': (nom) => {
    const id = st().poserUnePiece(4, 1.2, 'Chambre')!;
    st().setRoomName(id, nom);
    return id;
  },
  'tracée puis nommée': (nom) => {
    const id = st().poserLeTrace(auLarge(3, 1.5), { ferme: true })!.roomId!;
    st().setRoomName(id, nom);
    return id;
  },
  copiée: (nom) => st().duplicateRoom(st().poserUnePiece(4, 1.2, nom)!),
  'posée au large, puis accrochée': (nom) => {
    const id = st().addRoomRect(auLarge(3, 1.5)[0], auLarge(3, 1.5)[2], nom)!;
    const x = Math.max(...st().walls.filter((w) => !piece(id).wallIds!.includes(w.id)).flatMap((w) => [w.a.x, w.b.x]));
    st().moveRoom(id, x + 0.05 - Math.min(...murs(id).flatMap((w) => [w.a.x, w.b.x])), 0.8);
    return id;
  },
};
const PLANS: Record<string, () => void> = { ...PRETS, 'plan relevé': () => RELEVES['scanné : t2'](3), 'relevé de travers': () => RELEVES['scanné : t2'](3, 7) };

describe('chaque chemin, chaque plan, chaque nom', () => {
  for (const [plan, poser] of Object.entries(PLANS))
    it.each(Object.keys(CHEMINS))(`${plan} : %s`, (chemin) => {
      const tout: string[] = [];
      for (const nom of ['Balcon', 'Terrasse', 'Loggia']) {
        poser();
        const avant = JSON.stringify([st().walls, st().openings.length]);
        const la = st().openings.map((o) => o.id);
        const id = CHEMINS[chemin](nom);
        if (!id) { tout.push(`${nom} : pas posée`); continue; }
        // La copie se pose à l'écart, sa porte-fenêtre dans son mur de façade : rien d'autre à demander.
        tout.push(...fautes(id, la).filter((f) => chemin !== 'copiée' || (f !== 'porte dans le vide' && murs(id).some(estGardeCorps) && !f.startsWith('bord plein'))).map((f) => `${nom} : ${f}`));
        if (!/puis|copiée/.test(chemin)) {
          st().undo();
          if (JSON.stringify([st().walls, st().openings.length]) !== avant) tout.push(`${nom} : pas un seul « Annuler »`);
          st().redo();
          tout.push(...fautes(id, la).map((f) => `${nom} refait : ${f}`));
        }
      }
      expect(tout).toEqual([]);
    });
});

describe('et toute sa vie', () => {
  const avecBalcon = () => {
    PRETS.Studio();
    return st().poserUnePiece(4, 1.2, 'Balcon')!;
  };

  it('le premier d’un plan vide : des garde-corps, et pas de porte dans le vide', () => {
    st().reset();
    st().commencerAuClavier();
    const id = st().poserUnePiece(3, 1.2, 'Balcon')!;
    expect(murs(id).every(estGardeCorps)).toBe(true);
    expect(st().openings).toEqual([]);
    // Le logement vient ensuite : la cloison commune redevient un mur, avec sa porte-fenêtre.
    st().poserUnePiece(5, 4, 'Séjour');
    expect(fautes(id)).toEqual([]);
  });

  it('une chambre accolée à son flanc : ce bord-là redevient un mur', () => {
    const id = avecBalcon();
    for (const w of murs(id).filter(estGardeCorps)) {
      st().poserUnePiece(2.5, 2.5, 'Chambre', { mur: w.id });
      expect(st().walls.filter((x) => estGardeCorps(x) && st().rooms.some((r) => r.name !== 'Balcon' && r.wallIds?.includes(x.id)))).toEqual([]);
      st().undo();
    }
    expect(fautes(id)).toEqual([]);
  });

  it('décroché, puis raccroché : il reste un balcon', () => {
    const id = avecBalcon();
    const d = { x: 0, z: 0 };
    const m = murs(id).find((w) => voisines(w, id).length > 0)!;
    const c = murs(id).flatMap((w) => [w.a, w.b]).reduce((s, p) => ({ x: s.x + p.x / 8, z: s.z + p.z / 8 }), { x: 0, z: 0 });
    const milieu = { x: (m.a.x + m.b.x) / 2, z: (m.a.z + m.b.z) / 2 };
    d.x = (c.x - milieu.x) * 4;
    d.z = (c.z - milieu.z) * 4;
    st().moveRoom(id, d.x, d.z);
    expect(fautes(id)).toEqual([]);
    expect(murs(id).every(estGardeCorps)).toBe(true);
    st().moveRoom(id, -d.x, -d.z);
    expect(fautes(id)).toEqual([]);
  });

  it('« Garder le mur » tient, même quand on le déplace', () => {
    const id = avecBalcon();
    st().setBordsDuBalcon(murs(id).filter(estGardeCorps).map((w) => w.id), false);
    st().moveRoom(id, 0.3, 0);
    expect(murs(id).some(estGardeCorps)).toBe(false);
  });

  it('renommé « Bureau », il retrouve ses murs et une porte de chambre ; une porte choisie, elle, reste', () => {
    // Sans porte-fenêtre déjà là : celle du logement, un balcon la prend, et elle reste au logement.
    st().reset();
    st().commencerAuClavier();
    st().poserUnePiece(5, 4, 'Séjour');
    const id = st().poserUnePiece(4, 1.2, 'Balcon')!;
    st().setRoomName(id, 'Bureau');
    expect(murs(id).some(estGardeCorps)).toBe(false);
    expect(portesDe(id)).toContain('porte');
    expect(portesDe(id)).not.toContain('portefenetre');
    st().undo();
    expect(fautes(id)).toEqual([]);
    const o = st().openings.find((x) => piece(id).baiesPosees!.some((b) => b.id === x.id))!;
    st().setModeleOuverture(o.id, 'baie2');
    st().setRoomName(id, 'Bureau');
    expect(portesDe(id)).toContain('baie2');
  });

  it('un balcon relevé par le scan ne change pas tout seul', () => {
    RELEVES['scanné : t2'](3);
    // Les identifiants de RoomPlan, pas ceux de l'app.
    const uuid = (id: string) => `0A1B2C3D-0000-4000-8000-${id.replace(/\D/g, '').padStart(12, '0')}`;
    useScanStore.setState({ walls: st().walls.map((w) => ({ ...w, id: uuid(w.id) })), rooms: st().rooms.map((r) => ({ ...r, wallIds: r.wallIds!.map(uuid) })) });
    const r = st().rooms[1];
    const avant = JSON.stringify([st().walls, st().openings]);
    st().setRoomName(r.id, 'Balcon');
    expect(JSON.stringify([st().walls, st().openings]) === avant).toBe(true);
  });

  it('glissé du tiroir, on le voit déjà avec ses garde-corps', () => {
    PRETS.Studio();
    const vu = simuler((s) => void s.poserUnePiece(4, 1.2, 'Balcon'))!;
    expect(vu.walls!.filter(estGardeCorps).length).toBeGreaterThan(0);
  });

  it('la copie ne refait pas la porte de l’original', () => {
    const id = avecBalcon();
    const sienne = piece(id).baiesPosees!.map((b) => b.id);
    const copie = st().duplicateRoom(id)!;
    st().moveRoom(copie, 1, 0);
    expect(sienne.every((b) => st().openings.some((o) => o.id === b))).toBe(true);
  });

  it('le message le dit posé, pas « sans porte »', () => {
    const id = avecBalcon();
    const quoi = ceQuElleA(st(), id);
    expect(quoi.entree).not.toBeNull();
    expect(motDeLaPiece('Balcon', quoi)).toBe('Balcon posé');
    expect(motDeLaPiece('Terrasse', quoi)).toBe('Terrasse posée');
  });
});
