/**
 * LE PLAN DU PATRON, LE 01/01/2027 : l'exemple, et un WC poussé à côté de la
 * porte d'entrée. La pièce poussée laissait derrière elle une COUPE dans le mur
 * (à x = 4,57), que rien de réel ne marque. Une pièce neuve ne la fait plus ;
 * les plans déjà enregistrés la gardent, et n'importe quel scan en a : on la
 * refait donc ici, sans compter sur le chemin qui l'avait produite.
 */
import type { useScanStore } from '../../src/store/scanStore';
import { segLength } from '../../src/geometry/floorplan';

const COUPE = 4.57;
const GAUCHE = 4.138;

/** Pose le plan ; rend le bout de mur touché, 43 cm entre la coupe et la cloison. */
export function wcDuPatron(magasin: typeof useScanStore) {
  const st = () => magasin.getState();
  st().ouvrirExemple();
  const avant = new Set(st().openings.map((o) => o.id));
  const wc = st().addRoomLibre(1.4, 1, 'WC', { auNu: true })!;
  st().arreterPiece(wc);
  const siens = () => st().walls.filter((w) => w.id.startsWith('mur-'));
  st().moveRoom(wc, GAUCHE - Math.min(...siens().flatMap((w) => [w.a.x, w.b.x])), 0);
  for (const o of st().openings) if (!avant.has(o.id)) st().removeOpening(o.id);
  const auSud = (w: { a: { x: number; z: number }; b: { x: number; z: number } }) => Math.abs(w.a.z - 6) < 0.01 && Math.abs(w.b.z - 6) < 0.01;
  magasin.setState({
    walls: st().walls.flatMap((w) => {
      const [x0, x1] = [Math.min(w.a.x, w.b.x), Math.max(w.a.x, w.b.x)];
      if (!auSud(w) || x0 > COUPE - 0.01 || x1 < COUPE + 0.01) return [w];
      const coupe = { x: COUPE, z: w.a.z };
      return [{ ...w, b: coupe }, { ...w, id: `${w.id}#coupe`, a: coupe }];
    }),
  });
  const mur = st().walls.find((w) => auSud(w) && Math.min(w.a.x, w.b.x) === COUPE)!;
  if (Math.abs(segLength(mur) - 0.43) > 0.01) throw new Error(`le bout de mur du patron fait 43 cm, pas ${segLength(mur)}`);
  return { wc, mur };
}
