// ESSAI SEULEMENT, jamais fusionné : le deux-pièces, ses lampes déjà choisies, deux groupes par pièce quand une idée en a deux.
import { planFrameAngle, roomParts } from '../../src/geometry/floorplan';
import { avecLaPose, lirePieceAEclairer, poseDeLaProposition } from '../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../src/geometry/propositionsLumiere';
import { LOGEMENTS, planDuBanc } from '../placement-elec/logements';
const p = planDuBanc(LOGEMENTS.find((l) => l.nom.startsWith('05'))!);
let x: any = { fixtures: p.fixtures, ceiling: [] };
let i = 0;
const vu = (): any => ({ ...p, ...x, parts: roomParts(p.walls, p.rooms as never), trame: planFrameAngle(p.walls) });
for (const r of p.rooms) {
  const piece = lirePieceAEclairer(vu(), r.id);
  const idees = piece ? proposerEclairage(piece) : [];
  const idee = idees.find((j) => new Set(j.points.map((t) => t.couche)).size > 1) ?? idees[0];
  if (idee) x = avecLaPose(x, poseDeLaProposition(vu(), r.id, idee, (t) => `ecl-${t}-${++i}`));
}
console.log(JSON.stringify([{ nom: 'lampes', plan: { ...p, ...x } }]));
