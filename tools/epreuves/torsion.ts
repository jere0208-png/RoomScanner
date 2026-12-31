/**
 * CE QUE LE PLAN DOIT TOURNER, compté depuis les doigts seuls.
 *
 * Les bancs du geste recalculent la place du plan d'une image à l'autre, sans
 * rien lire de l'éditeur. La rotation attend désormais un seuil
 * (`TORSION_MIN`) : ce compte-ci le tient à part, image après image, là où
 * l'éditeur part de l'angle de la reprise. Deux chemins, un seul résultat.
 */
import { ECART_DE_TORSION, TORSION_MIN } from '../../src/ui/geste';

export function compterLaTorsion() {
  let poses = 0;
  let cumul = 0;
  let libre = false;
  return {
    /** Le plan prend la main, avec `n` doigts : la rotation est retenue. */
    prise(n: number) {
      poses = n;
      cumul = 0;
      libre = false;
    },
    /** Un doigt de plus ou de moins : un pincement qui (re)commence repasse le seuil. */
    doigts(n: number) {
      if (n < 2 || poses < 2) libre = false;
      poses = n;
      cumul = 0;
    },
    /**
     * La ligne des deux doigts passe de `avant` à `apres` (radians), les voilà à
     * `ecart` points l'un de l'autre : de combien tourne le plan.
     */
    tourner(avant: number, apres: number, ecart: number): number {
      if (ecart < ECART_DE_TORSION) {
        cumul = 0;
        return 0;
      }
      let d = apres - avant;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      if (libre) return d;
      cumul += d;
      if (Math.abs(cumul) <= TORSION_MIN) return 0;
      libre = true;
      return cumul - Math.sign(cumul) * TORSION_MIN;
    },
  };
}
