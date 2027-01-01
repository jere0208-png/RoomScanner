/**
 * LA PORTE QUI GLISSE LAISSE TOUJOURS PASSER — relevé du patron (01/01/2027),
 * « vérifier dans tous les cas possibles que tout est bien faisable ». Sans
 * assez de mur pour se ranger, ou un meuble contre ce mur, elle restait
 * entrouverte et la visite butait dessus.
 *
 * Le tableau : galandage et coulissante, à un et deux panneaux, rangée d'un
 * côté ou de l'autre, d'un bout à l'autre du mur, mur nu ou meublé. Un vrai
 * visiteur la traverse dans les deux sens, et le panneau dessiné ne sort ni
 * du mur, ni à travers un meuble.
 */
import type { ObjectData } from 'react-native-room-scan';
import { buildScene, type ScenePalette } from '../src/geometry/scene3d';
import { modeleDe as volumeDe, type PoseDeMeuble } from '../src/geometry/modeles3d';
import { deplacer, estLibre, obstaclesDeLaVisite } from '../src/geometry/exploration';
import type { Pt, WallSeg } from '../src/geometry/floorplan';

const PAL = new Proxy({}, { get: () => '#CCCCCC' }) as ScenePalette;
const mur = (id: string, ax: number, az: number, bx: number, bz: number, roomId: string): WallSeg => ({
  id, type: 'wall', a: { x: ax, z: az }, b: { x: bx, z: bz }, height: 2.5, yCenter: 1.25, roomId,
});
/** Deux pièces côte à côte ; la cloison, en x = 4, fait trois mètres. */
const MURS = [
  mur('n', 0, 0, 4, 0, 'r1'), mur('c', 4, 0, 4, 3, 'r1'), mur('s', 4, 3, 0, 3, 'r1'), mur('o', 0, 3, 0, 0, 'r1'),
  mur('n2', 4, 0, 7, 0, 'r2'), mur('e2', 7, 0, 7, 3, 'r2'), mur('s2', 7, 3, 4, 3, 'r2'),
];
const ROOMS = [{ id: 'r1', wallIds: ['n', 'c', 's', 'o'] }, { id: 'r2', wallIds: ['n2', 'e2', 's2', 'c'] }];
const boite = (id: string, cx: number, cz: number, w: number, d: number): ObjectData => ({
  id, category: 'storage', width: w, depth: d, height: 1.8, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cx, 0.9, cz, 1],
});
const attr = (m: PoseDeMeuble, k: string) => (m.attributes ?? []).find((a) => a.startsWith(`${k}:`))?.split(':')[1];
/** Jusqu'où va le panneau, et son rail, de part et d'autre de la baie (m, au-delà de son bord). */
const debords = (p: PoseDeMeuble) => {
  let [g, d] = [0, 0];
  for (const { v, mat } of volumeDe(p).groupes) {
    if (mat !== 'laque' && mat !== 'noir') continue;
    for (let k = 0; k < v.length; k += 8) [g, d] = [Math.max(g, -v[k] - p.width / 2), Math.max(d, v[k] - p.width / 2)];
  }
  return { g, d };
};

describe('dans la visite, une porte qui glisse laisse passer', () => {
  it('chaque porte qui glisse, à chaque place, mur nu ou meublé', () => {
    const mal: string[] = [];
    let [vus, serres] = [0, 0];
    for (const modele of ['galandage', 'coulissante'] as const)
      for (const [large, vantaux] of [[0.63, 1], [0.83, 1], [1.2, 1], [0.63, 2], [1.4, 2], [2, 2]] as const)
        for (const pivot of ['a', 'b'] as const)
          for (const part of [0, 0.25, 0.5, 0.75, 1])
            for (const meuble of ['aucun', 'avant', 'après', 'des deux côtés'] as const) {
              const z0 = 0.1 + part * (2.8 - large);
              const o: WallSeg = {
                id: 'p', type: 'door', modele, a: { x: 4, z: z0 }, b: { x: 4, z: z0 + large }, height: 2.04, yCenter: 1.02, roomId: 'r1', pivot,
                ...(vantaux === 2 ? { vantaux: 2 as const } : {}),
              };
              const objets: ObjectData[] = [];
              // Contre le mur, de part et d’autre : son cœur est en 4,07.
              for (const x of [3.79, 4.35]) {
                if ((meuble === 'avant' || meuble === 'des deux côtés') && z0 > 0.5) objets.push(boite(`m${x}`, x, z0 - 0.32, 0.4, 0.4));
                if ((meuble === 'après' || meuble === 'des deux côtés') && z0 + large < 2.5) objets.push(boite(`k${x}`, x, z0 + large + 0.32, 0.4, 0.4));
              }
              const cas = `${modele} ${large} × ${vantaux}, ${pivot}, à ${z0.toFixed(2)}, meuble ${meuble}`;
              const portes = (buildScene(MURS, [o], objets, { palette: PAL, showSurfaces: true, rooms: ROOMS }).meubles ?? []).filter((m) => m.category === 'porte3d');
              const obs = obstaclesDeLaVisite(MURS, [o], objets, ROOMS, portes as never);
              const zm = z0 + large / 2;
              for (const [de, vers] of [[3.3, 4.7], [4.7, 3.3]]) {
                let p: Pt = { x: de, z: zm };
                if (!estLibre(p, obs)) mal.push(`${cas} : départ encombré, l’épreuve ne dit rien`);
                for (let k = 1; k <= 20; k++) p = deplacer(p, { x: de + ((vers - de) * k) / 20, z: zm }, obs);
                if (Math.abs(p.x - vers) > 0.05) mal.push(`${cas} : on ne passe pas (arrêté en ${p.x.toFixed(2)})`);
              }
              // Le panneau s'arrête au coin du mur, et devant le meuble quand il court dessus.
              const { g, d } = debords(portes[0]);
              const [avant, apres] = [z0 - 0.07, 2.93 - z0 - large];
              // Le meuble commence à douze centimètres de la baie.
              const borne = (nu: number, m: boolean) => (modele === 'coulissante' && m ? 0.12 : nu) + 0.06;
              const la = (id: string) => objets.some((x) => x.id.startsWith(id));
              const memeSens = Math.cos(portes[0].yaw - Math.PI / 2) > 0;
              const [dAvant, dApres] = memeSens ? [g, d] : [d, g];
              if (dAvant > borne(avant, la('m')) || dApres > borne(apres, la('k'))) mal.push(`${cas} : le panneau dépasse (${dAvant.toFixed(2)} / ${avant.toFixed(2)}, ${dApres.toFixed(2)} / ${apres.toFixed(2)})`);
              vus++;
              if (Math.min(avant, apres) < large / vantaux) serres++;
              expect(attr(portes[0], 'PorteGlisse')).toBe('92');
            }
    expect(mal).toEqual([]);
    expect(vus).toBe(480);
    expect(serres).toBeGreaterThan(200);
  });

  it('vers le dehors, elle reste fermée', () => {
    const o: WallSeg = { id: 'p', type: 'door', modele: 'coulissante', a: { x: 1, z: 0 }, b: { x: 1.83, z: 0 }, height: 2.04, yCenter: 1.02, roomId: 'r1' };
    const portes = (buildScene(MURS, [o], [], { palette: PAL, showSurfaces: true, rooms: ROOMS }).meubles ?? []).filter((m) => m.category === 'porte3d');
    expect(attr(portes[0], 'PorteGlisse')).toBe('0');
    expect(deplacer({ x: 1.4, z: 0.6 }, { x: 1.4, z: -0.6 }, obstaclesDeLaVisite(MURS, [o], [], ROOMS, portes as never)).z).toBeGreaterThan(0);
  });
});
