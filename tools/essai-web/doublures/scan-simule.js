/**
 * UN SCAN SIMULÉ : les murs arrivent un à un, puis le relevé complet, au format
 * que rend RoomPlan. Géométries inventées, avec le bruit d'un vrai relevé.
 *   ?scan=t2 (défaut) | studio | l | coffres (le t2, deux coffres de volet vus) | plein (nombres à deux chiffres) | absent | refus | echec
 */
const H = 2.5;
const LOGEMENTS = {
  t2: { murs: [[0, 0, 8, 0], [8, 0, 8, 6], [8, 6, 0, 6], [0, 6, 0, 0], [5, 0, 5, 6], [0, 4.2, 5, 4.2], [2.6, 4.2, 2.6, 6], [5, 3.6, 8, 3.6]],
    ouv: [['window', 0, 1.3, 1.3, 1.2], ['window', 0, 6.4, 1.2, 1.2], ['door', 2, 4.0, 0.9, 2.05], ['door', 4, 2.7, 0.83, 2.05], ['door', 4, 4.9, 0.83, 2.05], ['door', 6, 0.6, 0.83, 2.05], ['window', 3, 1.0, 1.0, 1.2]],
    obj: [['sofa', 4.4, 1.6, 2.0, 0.8, 0.9, -Math.PI / 2], ['table', 1.6, 2.4, 1.5, 0.74, 0.85, 0], ['bed', 6.9, 2.2, 1.5, 0.5, 2.0, 0], ['toilet', 7.6, 5.4, 0.4, 0.75, 0.6, 0]] },
  studio: { murs: [[0, 0, 5.2, 0], [5.2, 0, 5.2, 4.1], [5.2, 4.1, 0, 4.1], [0, 4.1, 0, 0], [3.6, 2.2, 3.6, 4.1], [3.6, 2.2, 5.2, 2.2]],
    ouv: [['window', 0, 2.6, 1.8, 2.1], ['door', 2, 3.6, 0.9, 2.05], ['door', 4, 0.7, 0.73, 2.05]],
    obj: [['bed', 1.0, 1.1, 1.4, 0.5, 1.9, 0], ['toilet', 4.9, 3.6, 0.4, 0.75, 0.6, 0]] },
  l: { murs: [[0, 0, 6, 0], [6, 0, 6, 3], [6, 3, 3.5, 3], [3.5, 3, 3.5, 6], [3.5, 6, 0, 6], [0, 6, 0, 0]],
    ouv: [['window', 0, 3, 1.6, 1.2], ['door', 4, 1.7, 0.9, 2.05]], obj: [['sofa', 1.2, 4.4, 2.0, 0.8, 0.9, 0]] },
};
let graine = 7;
const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
const mat = (ang, x, y, z) => { const c = Math.cos(ang), s = Math.sin(ang); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, x, y, z, 1]; };
function releve(nom) {
  const L = LOGEMENTS[nom] || LOGEMENTS.t2; graine = 7;
  const b = () => alea() * 0.008;
  const murs = L.murs.map(([ax, az, bx, bz], i) => {
    const A = { x: ax + b(), z: az + b() }, B = { x: bx + b(), z: bz + b() };
    const l = Math.hypot(B.x - A.x, B.z - A.z), a = Math.atan2(B.z - A.z, B.x - A.x);
    return { id: `mur-${i}`, type: 'wall', length: l, height: H, confidence: 'high', completedEdges: ['top', 'bottom', 'left', 'right'],
      transform: mat(a, (A.x + B.x) / 2, H / 2, (A.z + B.z) / 2), ax: A.x, az: A.z, bx: B.x, bz: B.z, _a: a, _A: A };
  });
  const ouv = L.ouv.map(([type, m, t, larg, haut], i) => {
    const w = murs[m], y = type === 'door' ? haut / 2 : haut > 2 ? haut / 2 : 0.95 + haut / 2;
    return { id: `ouv-${i}`, type, length: larg + b(), height: haut, parentId: w.id, confidence: 'high',
      transform: mat(w._a, w._A.x + Math.cos(w._a) * t, y, w._A.z + Math.sin(w._a) * t) };
  });
  const objects = L.obj.map(([category, x, z, width, height, depth, ang], i) => ({ id: `obj-${i}`, category, width, height, depth, confidence: 'high', transform: mat(ang, x, height / 2, z) }));
  return { surfaces: [...murs, ...ouv].map(({ _a, _A, ...s }) => s), objects };
}
/** Un coffre de 24 cm de haut au-dessus des deux premières fenêtres, tel que le mesure `profilsAuDessus`. */
function coffres({ surfaces }) {
  const profil = (cm) => { const ecarts = Array.from({ length: 50 }, (_, i) => (i < 5 ? -12 : i < 17 ? cm : 0)); return { pas: 0.02, depuis: -0.1, oriente: true, ecarts, nombres: ecarts.map(() => 12) }; };
  return Object.fromEntries(surfaces.filter((s) => s.type === 'window').slice(0, 2).map((s, i) => [s.id, profil(14 + 4 * i)]));
}
export function scanner(bus, q) {
  const cas = q.get('scan') || 't2'; let n = 0, minuterie = null, pause = false;
  const jouer = () => {
    clearInterval(minuterie); n = 0; const r = releve(cas); const murs = r.surfaces.filter((s) => s.type === 'wall'), reste = r.surfaces.filter((s) => s.type !== 'wall');
    minuterie = setInterval(() => {
      if (pause) return; n = Math.min(n + 1, murs.length);
      const vus = [...murs.slice(0, n), ...reste.filter((o) => murs.slice(0, n).some((m) => m.id === o.parentId))];
      bus.dire('onInstruction', { instruction: ['normal', 'moveCloseToWall', 'slowDown', 'normal', 'normal'][n % 5] });
      bus.dire('onScanUpdate', { wallCount: n, objectCount: n > 3 ? r.objects.length : 0, doorCount: vus.filter((s) => s.type === 'door').length, windowCount: vus.filter((s) => s.type === 'window').length, surfaces: vus, ...(cas === 'plein' ? { wallCount: 12, doorCount: 5, windowCount: 6, objectCount: 14 } : {}) });
      if (cas === 'echec' && n === 4) { clearInterval(minuterie); bus.dire('onScanError', { message: 'Le suivi a été perdu.' }); }
    }, 700);
  };
  return {
    isSupported: async () => cas !== 'absent',
    cameraStatus: async () => (cas === 'refus' ? 'denied' : 'granted'), requestCamera: async () => cas !== 'refus',
    startRoomScan: async () => { pause = false; jouer(); }, startAdditionalScan: async () => { pause = false; jouer(); },
    pauseRoomScan() { pause = true; }, resumeRoomScan() { pause = false; }, abandonRoomScan() { clearInterval(minuterie); },
    stopRoomScan: async () => { clearInterval(minuterie); await new Promise((f) => setTimeout(f, 900)); const r = releve(cas);
      return { ...r, ...(cas === 'coffres' ? { dessus: coffres(r) } : {}), modelPath: '', passages: 1, energie: { secondes: 48, batterie: 0.02, thermique: 'frais' } }; },
    setTorch: async (on) => on,
  };
}
