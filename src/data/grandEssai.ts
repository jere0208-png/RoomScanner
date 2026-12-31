// ESSAI SEULEMENT : le grand logement de `pipelineperf`, ouvert à la place de l'exemple (`-grand YES`).
import type { ObjectData, SurfaceData } from 'react-native-room-scan';
let graine = 7;
const hasard = () => {
  graine = (graine * 1103515245 + 12345) % 2147483648;
  return graine / 2147483648;
};

/** Un grand logement en grille : cloisons vues des deux côtés, portes, fenêtres, meubles. */
export function grandLogement(cols = 6, rows = 5, taille = 3.2): { surfaces: SurfaceData[]; objects: ObjectData[] } {
  graine = 7;
  const surfaces: SurfaceData[] = [];
  const mur = (id: string, ax: number, az: number, bx: number, bz: number, type: SurfaceData['type'] = 'wall', h = 2.5, y = 1.25) => {
    const L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / L;
    const uz = (bz - az) / L;
    surfaces.push({ id, type, length: L, height: h, transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, y, (az + bz) / 2, 1] });
  };
  const j = () => (hasard() - 0.5) * 0.03;
  let n = 0;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const z = r * taille + j();
      mur(`h${r}-${c}`, c * taille + j(), z, (c + 1) * taille + j(), z + j());
      if (r > 0 && r < rows) mur(`h${r}-${c}-f`, c * taille + j(), z + 0.07, (c + 1) * taille + j(), z + 0.07 + j());
      if (r > 0 && r < rows && c % 2 === 0) mur(`d${n++}`, c * taille + 1, z, c * taille + 1.9, z, 'door', 2.05, 1.025);
      if (r === 0) mur(`f${n++}`, c * taille + 1, z, c * taille + 2.2, z, 'window', 1.2, 1.5);
    }
  }
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = c * taille + j();
      mur(`v${c}-${r}`, x, r * taille + j(), x + j(), (r + 1) * taille + j());
      if (c > 0 && c < cols) mur(`v${c}-${r}-f`, x + 0.07, r * taille + j(), x + 0.07 + j(), (r + 1) * taille + j());
    }
  }
  const cats = ['storage', 'bed', 'sofa', 'table', 'chair', 'chair', 'refrigerator', 'washerDryer'];
  const objects: ObjectData[] = [];
  for (let k = 0; k < 200; k++) {
    const piece = k % (cols * rows);
    const cx = (piece % cols) * taille + 0.6 + hasard() * (taille - 1.2);
    const cz = Math.floor(piece / cols) * taille + 0.6 + hasard() * (taille - 1.2);
    const yaw = Math.floor(hasard() * 4) * (Math.PI / 2) + (hasard() - 0.5) * 0.05;
    const cat = cats[k % cats.length];
    const w = cat === 'chair' ? 0.45 : 0.6 + hasard() * 1.2;
    const d = cat === 'chair' ? 0.45 : 0.4 + hasard() * 0.5;
    const h = 0.5 + hasard() * 1.2;
    objects.push({
      id: `o${k}`,
      category: cat,
      width: w,
      depth: d,
      height: h,
      transform: [Math.cos(yaw), 0, Math.sin(yaw), 0, 0, 1, 0, 0, -Math.sin(yaw), 0, Math.cos(yaw), 0, cx, h / 2, cz, 1],
    } as ObjectData);
  }
  return { surfaces, objects };
}

