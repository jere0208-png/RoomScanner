/**
 * LES TROIS LOGEMENTS TOUT PRÊTS — on les ouvre pour s'en servir : une porte
 * qui heurte un lit ou une salle de bains sans interrupteur s'y verraient tout
 * de suite. Chaque pièce est contrôlée comme un vrai relevé.
 */
import { createHash } from 'crypto';
import empreintes from '../src/assets/logements/empreintes.json';
import { LOGEMENTS, logementPret, type CleDeLogement } from '../src/data/logements';
import { checkPlan } from '../src/geometry/diagnostics';
import { meublesQuiSeChevauchent, roomParts, solDesMurs, wallQuadsOf } from '../src/geometry/floorplan';
import { facePoint, faceX, wallFace } from '../src/geometry/electrical';
import { checkElectrical, fixturePlacement, plansDeTravailParMur, roomInputsOf, wallToRooms } from '../src/geometry/nfc15100';
import { pieceAMeubler } from '../src/geometry/pieceAMeubler';
import { poserLibre } from '../src/geometry/poser';
import { juger } from '../src/geometry/poseMeubles';
import { volumeAt, volumeVerdict, wetZones, type VolumeVerdict } from '../src/geometry/volumes';

it('ce qu’on lit sur les tuiles', () => {
  expect(LOGEMENTS().map((l) => [l.nom, l.sous])).toEqual([
    ['Studio', '30 m²'],
    ['T2', '1 chambre · 46 m²'],
    ['T3', '2 chambres · 64 m²'],
  ]);
});

it('le T2 a un rangement, pas de bureau', () => {
  expect(logementPret('t2').rooms.map((r) => r.name).sort()).toEqual(['Chambre', 'Entrée', 'Rangement', 'Salle d’eau', 'Séjour-cuisine']);
});

describe.each(['studio', 't2', 't3'] as CleDeLogement[])('%s', (cle) => {
  const plan = logementPret(cle);
  const parts = roomParts(plan.walls, plan.rooms);

  it('toutes ses pièces sont closes et nommées, et le contrôle du plan n’y trouve rien', () => {
    expect(parts.every((p) => p.surface?.exact)).toBe(true);
    expect(plan.rooms.filter((r) => /^Pièce/.test(r.name))).toEqual([]);
    expect(checkPlan(plan.walls, plan.rooms).map((i) => i.message)).toEqual([]);
  });

  it('on entre dans chaque pièce par une porte, et chaque pièce à vivre a sa fenêtre', () => {
    for (const p of parts) {
      const m = pieceAMeubler(plan, p, [], solDesMurs(plan.walls))!;
      const nom = plan.rooms.find((r) => r.id === p.roomId)!.name;
      expect([nom, m.portes.length > 0]).toEqual([nom, true]);
      if (/^(Séjour|Chambre)/.test(nom)) expect([nom, m.fenetres.length > 0]).toEqual([nom, true]);
    }
  });

  it('chaque meuble est à sa place : ni dans un mur, ni sur un autre, ni devant une porte', () => {
    const defauts = plan.objects.flatMap((o) => {
      const p = parts.find((x) => x.roomId === o.roomId);
      if (!p) return [`${o.modele} sans pièce`];
      const t = o.transform;
      const yaw = Math.atan2(t[2], t[0]);
      if (!poserLibre({ x: t[12], z: t[14] }, { width: o.width, depth: o.depth, yaw }, plan.walls).valide) return [`${o.modele} dans un mur`];
      const piece = pieceAMeubler(plan, p, plan.objects.filter((x) => x.roomId === o.roomId), solDesMurs(plan.walls))!;
      return juger(piece, piece.meubles.find((m) => m.id === o.id)!)
        .filter((d) => d.grave)
        .map((d) => `${o.modele} ${d.sorte} ${d.avec ?? ''}`);
    });
    expect(defauts).toEqual([]);
  });

  it('son installation passe le contrôle NF C 15-100 sans une alerte', () => {
    const pieces = roomInputsOf(plan.rooms, parts);
    const quads = wallQuadsOf(plan.walls);
    const zones = wetZones(plan.objects, solDesMurs(plan.walls));
    expect(zones.length).toBeGreaterThan(0);
    const murs = new Map(plan.walls.map((w) => [w.id, w]));
    const volumes = new Map<string, VolumeVerdict>();
    for (const f of plan.fixtures) {
      const face = wallFace(murs.get(f.wallId)!, quads.get(f.wallId), f.side);
      const p = facePoint(face, faceX(face, f.along), 0.05);
      const v = volumeAt({ x: p.x, z: p.z }, f.height, zones);
      if (v !== null) volumes.set(f.id, volumeVerdict(f.kind, v));
    }
    const constats = checkElectrical(pieces, plan.fixtures, wallToRooms(pieces), fixturePlacement(plan.fixtures, plan.walls, pieces), volumes, plansDeTravailParMur(plan.walls, plan.rooms, plan.objects), plan.ceiling, { walls: plan.walls, openings: plan.openings });
    expect(constats.filter((i) => i.severity === 'alerte').map((i) => i.message)).toEqual([]);
    expect(plan.fixtures.filter((f) => f.kind === 'tableau')).toHaveLength(1);
    expect(plan.ceiling.some((c) => c.kind === 'daaf')).toBe(true);
  });

  it('le bouclier de l’app reste vert : aucun meuble n’en touche un autre', () => {
    expect(meublesQuiSeChevauchent(plan.objects.map((o) => ({
      id: o.id, cx: o.transform[12], cz: o.transform[14], width: o.width, depth: o.depth, category: o.category,
      yaw: Math.atan2(o.transform[2], o.transform[0]), y0: o.transform[13] - o.height / 2, y1: o.transform[13] + o.height / 2,
    })))).toEqual([]);
  });

  it('sa vignette est bien la sienne (sinon : tools/essai-web/vignettes-logements.js)', () => {
    const lu = createHash('sha1').update(JSON.stringify([plan.walls, plan.openings, plan.objects])).digest('hex').slice(0, 12);
    expect((empreintes as Record<string, string>)[cle]).toBe(lu);
  });

  it('aucun identifiant en double', () => {
    const ids = [...plan.walls, ...plan.openings, ...plan.rooms, ...plan.objects, ...plan.fixtures, ...plan.ceiling].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
