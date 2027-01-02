/**
 * LE RELIEF EST DEMANDÉ, ET LE SCAN DIT CE QU'IL EN A EU.
 *
 * Relevé du patron : « le lidar manque de fluidité, ne voit pas les retours
 * placo, coffres de volets roulants, alors qu'un lidar est censé voir ça ».
 * Rien n'allumait le maillage du LiDAR, et un capteur éteint donnait le même
 * silence qu'un mur plat. La règle elle-même se déroule en vrai Swift
 * (`tools/essais-swift`) ; ici, son branchement, et ce que l'app en dit.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));
jest.mock('../src/native/account', () => ({
  connexionApple: jest.fn(async () => null),
  lireMarqueur: jest.fn(async () => null),
  ecrireMarqueur: jest.fn(async () => {}),
  produitsPro: jest.fn(async () => []),
}));

import { readFileSync } from 'fs';
import { join } from 'path';
import type { MesuresDuScan } from 'react-native-room-scan';
import { lireLeProfil, type ProfilDessus } from '../src/geometry/coffreLidar';
import { bilanDesReliefs, phrasesDesMesures } from '../src/geometry/reliefs';
import { dernierScanAEnvoyer, usePannes } from '../src/ui/journalPannes';
import { useScanStore } from '../src/store/scanStore';
import { instantané } from '../src/diagnostic/envoi';

/** Le plan ouvert est celui de ce scan : sans lui, le scan ne part pas. */
const cestSonPlan = () => {
  useScanStore.setState({ currentSaveId: 'ce-plan' });
  usePannes.getState().lierLeScan(usePannes.getState().dernierScan!.quand, 'ce-plan');
};

const natif = (f: string) => readFileSync(join(__dirname, '../modules/react-native-room-scan/ios', f), 'utf8');
/** Le corps d'une fonction, de son nom à l'accolade qui la ferme (deux espaces de retrait). */
const corps = (s: string, debut: string) => {
  const i = s.indexOf(debut);
  expect([debut, i >= 0]).toEqual([debut, true]);
  return s.slice(i, s.indexOf('\n  }\n', i));
};

const mesures = (r: Partial<MesuresDuScan['relief']> = {}): MesuresDuScan => ({
  secondes: 60,
  relief: { par: 'echoplan', classe: true, plans: 3, relances: 1, premiereAncre: 2, ancresMax: 24, profondeur: 98, profondeurDemandee: false, ...r },
  images: { affichees: 3500, mediane: 59, perdues: 40, arrets: 1, pireArret: 130, camera: 60, cameraPire: 55, cameraAttendue: 60, nousParImage: 200, nousPire: 3 },
  suiviLimite: 2,
  chaleurPire: 1,
  secondesChaud: 0,
  ecranFilme: false,
  economie: false,
  lecture: {
    murs: 4, mursNonOrientes: 0, carreaux: 900, accord: 2, prises: 80, calcul: 90,
    maillage: { points: 90000, vus: 700, relief: 3, dessusDesBaies: 0, bruit: 6, decalage: 4 },
    profondeur: { points: 60000, vus: 640, relief: 21, dessusDesBaies: 14, bruit: 9, decalage: 5 },
  },
});

const fil = {
  raison: 'muet', departs: 1, pertes: 1, duree: 100, laisse: 80, ancresFin: 0, imageFin: true,
  temps: { image: 4, suivi: 20, configuration: 0, demande: 10, prise: 10, repris: 16, profondeurAvant: 4 },
  sorte: 'ARWorldTrackingConfiguration', avant: { relief: 0, profondeur: true, carte: false },
};

describe('le natif demande le relief', () => {
  const m = natif('RoomScanManager.swift');
  const g = natif('RoomScanRelief.swift');

  it('après le départ de RoomPlan, sur sa configuration, sans rien réinitialiser', () => {
    const depart = corps(m, 'didStartWith configuration: RoomCaptureSession.Configuration');
    expect(depart).toContain('gardien.demarrer(session: session.arSession');
    // Un départ tardif, après « Terminer » ou la croix, rallumerait la caméra.
    expect(depart).toMatch(/!enPause, !abandonne, !sessionEnPanne, stopResolver == nil/);
    expect(g).toContain('config.copy() as? ARWorldTrackingConfiguration');
    expect(g).toContain('voulue.sceneReconstruction = niveau');
    expect(g).not.toMatch(/resetTracking|removeExistingAnchors|resetSceneReconstruction/);
    // La détection de plans est notée, jamais coupée : RoomPlan peut en dépendre.
    expect(g).toContain('planeDetection.rawValue');
    expect(g).not.toMatch(/planeDetection\s*=/);
  });

  it('plus personne ne touche à la session une fois le scan arrêté, quelle que soit la sortie', () => {
    for (const f of ['func pause()', 'func abandonner()', 'private func relacherLaVue()', 'func stop(resolve:']) {
      expect([f, corps(m, f).includes('gardien.arreter()')]).toEqual([f, true]);
    }
    expect(corps(m, 'didEndWith data: CapturedRoomData')).toContain('gardien.sessionTombee()');
    // Les ancres se lisent AVANT que le gardien ne lâche la session.
    const stop = corps(m, 'func stop(resolve:');
    expect(stop.lastIndexOf('gardien.arreter()')).toBeGreaterThan(stop.lastIndexOf('lancerLeMaillage()'));
    expect(stop.lastIndexOf('gardien.arreter()')).toBeLessThan(stop.indexOf('fermerLaSession('));
  });

  it('avant iOS 17, le scan reste celui d’avant', () => {
    expect(g).toMatch(/guard #available\(iOS 17\.0, \*\) else \{ return "ios" \}/);
  });

  it('ni image retenue, ni lecteur de plus pour la profondeur', () => {
    // Chaque lecture de l'image du moment est rendue aussitôt.
    expect(g.match(/currentFrame/g)?.length).toBe(g.match(/autoreleasepool/g)?.length);
    expect(natif('RoomScanTexture.swift').match(/makeTimerSource/g)).toHaveLength(1);
  });

  it('un maillage ne se lit qu’avec les murs de sa session (deux pièces, deux origines)', () => {
    // La géométrie se déroule en vrai Swift : `tools/essais-swift/reperes.swift`.
    const livrer = corps(m, 'private func livrer(\n');
    expect(livrer).not.toMatch(/RoomScanMaillage\.profils/);
    expect(livrer).toContain('Reperes.lire(');
    expect(livrer).toContain('passages: lu.bons');
    // Une vue neuve est une session neuve ; un relevé neuf aussi.
    expect(corps(m, 'func makeCaptureView()')).toContain('repereEnCours &+= 1');
    expect(corps(m, 'func start(fresh: Bool')).toContain('repereEnCours &+= 1');
    expect(natif('RoomScanTexture.swift')).toMatch(/sessionDuNuage !== session \{\s+self\.memoire\.vider\(\)/);
  });

  it('couleurs, nord et photos se posent là où leur scan est posé', () => {
    const livrer = corps(m, 'private func livrer(\n');
    expect(livrer).toContain('Reperes.placer(vus, dans: mursLivres)');
    for (const x of ['couleurs: places', 'Reperes.nord(caps, places: places)', 'floorPayload(places: places)', 'livrer(places: places, murs: mursLivres)']) {
      expect(livrer).toContain(x);
    }
    // Une pièce de plus n'efface plus les couleurs des pièces livrées.
    expect(m.match(/\.reset\(garder: garder\)/g)).toHaveLength(2);
    expect(m.match(/attach\(to: session, repere: repereEnCours\)/g)).toHaveLength(3);
    expect(m.match(/brancherLesReleveurs\((vue|view)\)/g)).toHaveLength(3);
  });

  it('en pause, la chaleur se surveille, sans jamais relancer une session arrêtée', () => {
    // La règle se déroule en vrai Swift : `RegleDuRelief.veiller`.
    expect(corps(m, 'func pause()')).toMatch(/gardien\.arreter\(\)[\s\S]*gardien\.veiller \{ \[weak self\] in self\?\.surveillerLEnergie\(\) \}/);
    const regard = corps(g, 'private func regarderEnPause()');
    expect(regard).toContain('lisible: config != nil && vivante');
    expect(regard).not.toMatch(/session\.run|\.allumer/);
  });

  it('le maillage se range avant qu’on mesure sa surface, et un retard se dit', () => {
    const lancer = corps(m, 'private func lancerLeMaillage()');
    expect(lancer.indexOf('self.sommetsReleves = sommets')).toBeLessThan(lancer.indexOf('surfaceDuMonde(ancres)'));
    expect(m).toContain('aTemps ? "session" : "retard"');
  });

  it('un relevé jeté ou rendu ne garde pas son maillage', () => {
    expect(corps(m, 'func abandonner()')).toContain('oublierLeMaillage()');
    expect(corps(m, 'private func relacherLaVue()')).toContain('gardien.relacher()');
    expect(corps(g, 'func relacher()')).toContain('gardees = []');
  });

  it('les mots du natif sont ceux que l’app sait dire', () => {
    const regle = natif('RoomScanReliefRegle.swift') + g;
    const mots = new Set(
      [...regle.matchAll(/(?:pourquoi = |renonce = |retirer\(|renoncer\(|return )"(\w+)"|\? "(\w+)" : nil|relancesDuPassage > 0 \? "(\w+)" : "(\w+)"/g)]
        .flatMap((x) => x.slice(1).filter(Boolean)),
    );
    for (const m of corps(regle, 'func raison(').matchAll(/"(\w+)"/g)) mots.add(m[1]!);
    for (const horsMots of ['lu', 'prise']) mots.delete(horsMots);
    expect([...mots].sort()).toEqual([
      'appareil', 'attente', 'chaleur', 'configuration', 'court', 'depart', 'ecrase', 'fin', 'image', 'images',
      'inconnue', 'ios', 'memoire', 'muet', 'muetRoomPlan', 'panne', 'perdu', 'plantage', 'raccord', 'refuse', 'relances',
      'repris', 'sansSuivi', 'suivi',
    ]);
    const dits = [...mots].map((mot) => {
      expect(phrasesDesMesures(mesures({ eteint: mot }))[0]).not.toContain(`: ${mot} ·`);
      return phrasesDesMesures(mesures({ fil: { ...fil, raison: mot } }))[1];
    });
    // Chaque panne se lit à part ; seules les deux formes d'« illisible » se disent pareil.
    expect(new Set(dits).size).toBe(dits.length - 1);
  });

  it('le début du scan se regarde cinq fois par seconde, sans donner d’ordre', () => {
    // Les pannes se déroulent en vrai Swift : `tools/essais-swift/main.swift`.
    const guet = corps(g, 'private func guetter()');
    expect(guet).not.toMatch(/session\.run|relancer|\.copy\(\)/);
    expect(corps(g, 'func arreter()')).toContain('guet?.invalidate()');
    expect(corps(g, 'private func battre()').indexOf('guetter()')).toBeLessThan(
      corps(g, 'private func battre()').indexOf('regle.battre('),
    );
    // « Terminer » : la session se regarde une dernière fois avant l'arrêt.
    expect(corps(m, 'private func lancerLeMaillage()')).toContain('gardien.finir(session, ancres: ancres.count)');
  });
});

describe('ce que l’app en dit', () => {
  const profil = (e: (i: number) => number, nombre = 20): ProfilDessus => ({
    pas: 0.02, depuis: -0.1, oriente: true,
    ecarts: Array.from({ length: 50 }, (_, i) => e(i)),
    nombres: Array(50).fill(nombre),
  });

  it('un mur plat, un mur pas vu et un coffre ne se confondent plus', () => {
    expect(lireLeProfil(profil(() => 0)).raison).toBe('plat');
    expect(lireLeProfil(profil(() => 0, 2)).raison).toBe('nonVu');
    expect(lireLeProfil(profil((i) => (i >= 6 && i < 18 ? 15 : 0))).coffre?.saillie).toBeCloseTo(0.15);
    const b = bilanDesReliefs({
      surfaces: ['f1', 'f2', 'f3', 'p1'].map((id) => ({ id, type: 'window' })) as never,
      dessus: { f1: profil(() => 0), f2: profil((i) => (i >= 6 && i < 18 ? 15 : 0)), f3: profil(() => 0, 1) },
    });
    expect(b).toEqual({ baies: 4, coffres: 1, ecartes: { plat: 1, nonVu: 2 } });
  });

  it('les phrases disent qui a allumé, ce qui s’est perdu, et quelle matière voit', () => {
    const p = phrasesDesMesures(mesures(), { baies: 3, coffres: 1, ecartes: { plat: 1, nonVu: 1 } }).join('\n');
    expect(p).toContain('allumé par EchoPlan · première ancre à 2 s · tous les plans · profondeur 98 %');
    expect(p).toContain('40 perdues sur 3540');
    expect(p).toContain('maillage 3 en relief sur 700 vus (0 au-dessus des baies)');
    expect(p).toContain('profondeur 21 en relief sur 640 vus (14 au-dessus des baies)');
    const m = mesures();
    m.lecture!.memoire = { cases: 210000, refus: 0, prises: 80, octets: 17_900_000, confiance: [61, 30, 9] };
    expect(phrasesDesMesures(m)).toContain('Profondeur : 61 % sûre, 30 % moyenne, 9 % douteuse · 80 images · 18 Mo');
    m.lecture!.memoire!.rapides = 34;
    expect(phrasesDesMesures(m)).toContain('Profondeur : 61 % sûre, 30 % moyenne, 9 % douteuse · 80 images (et 34 en tournant trop vite, jetées) · 18 Mo');
    expect(phrasesDesMesures(undefined, { baies: 3, coffres: 1, ecartes: { descend: 1, plat: 1 } })[0]).toBe(
      'Coffres : 1 vu pour 3 baies · 1 avancée non posée · 1 sans saillie retenue',
    );
    // « Aucun coffre vu » n'est jamais « pas de coffre ».
    expect(p).toContain('1 sans saillie retenue · 1 non lue');
    expect(p).not.toMatch(/pas de coffre/);
    expect(phrasesDesMesures(mesures({ par: 'personne', premiereAncre: undefined }))[0]).toContain('aucune ancre reçue');
  });

  it('le haut des murs : ce qui est posé, ce qui ne l’est pas et pourquoi, sans aucune place', () => {
    const p = { etale: 0.004, tremble: 0.0014, deTrop: 0, niveau: 0.01, plis: 0.003, avance: 0.28, hauteur: 0.32, vus: 1, dessous: 300, face: 200, plein: 6.4, milieu: 0.5, large: 3.4 };
    const mur = { longueur: 3.6, cote: 1, place: [1.8, 0, 1, 0] };
    const b = bilanDesReliefs({
      surfaces: [],
      hautsDesMurs: [
        { ...mur, mur: 'NORD', etat: 'coffre', plafond: 0.32, coffre: { de: 0, a: 3.6, avance: 0.28, bas: 0 }, preuves: p },
        { ...mur, mur: 'SUD', etat: 'plafond', plafond: 0.3, raison: 'creux', preuves: { ...p, plein: 2.1 } },
        { ...mur, mur: 'EST', etat: 'pasVu' },
      ],
    });
    expect(phrasesDesMesures(undefined, b)).toEqual(['Haut de 3 murs : 1 coffre · 1 au plafond (non posé : dessous creux) · 1 trop peu vu']);
    expect(b.murs?.mesures[1]).toEqual({ etat: 'plafond', raison: 'creux', plafond: 300, avance: 280, hauteur: 320, plis: 3, etale: 4, tremble: 1.4, deTrop: 0, niveau: 1, vus: 100, milieu: 50, plein: 21, dessous: 300, face: 200 });
    expect(JSON.stringify(b)).not.toMatch(/NORD|SUD|place|longueur/);
  });

  it('un scan de dix secondes sans relief dit pourquoi, et les temps qui le prouvent', async () => {
    const m = mesures({ premiereAncre: undefined, ancresMax: 0, fil });
    const lignes = phrasesDesMesures(m);
    expect(lignes[1]).toBe('Reliefs non lus : demandé et gardé, mais l’iPhone n’a rien rendu');
    expect(lignes[2]).toBe(
      'Scan 10,0 s · image 0,4 s · repérage 2,0 s · relief demandé 1,0 s · repris 1 fois · aucun relief · profondeur sans notre demande',
    );
    const photos = {
      prises: 3, filees: 1, tenuePire: 6, travailPire: 80,
      vues: [{ vu: { x0: 0, x1: 1, y0: 0.13, y1: 1 }, lumiere: 0.42, file: 1.7 }],
    };
    usePannes.getState().noterScan({ secondes: 10 }, { ancres: 0 } as never, { ...m, photos }, { baies: 0, coffres: 0, ecartes: {} });
    cestSonPlan();
    const parti = JSON.stringify(await instantané());
    // De quoi régler les seuils des photos sur de vrais scans, sans la photo.
    expect(parti).toContain('"filees":1');
    expect(parti).toContain('"y0":0.13');
    expect(parti).toContain('"raison":"muet"');
    expect(parti).toContain('"profondeurAvant":4');
  });

  it('le retour après un appel se lit au diagnostic, en clair', async () => {
    const reprises = {
      interrompu: true,
      reunion: 'travers' as const,
      passages: [{ coupe: true, commun: 0.4, travers: 31, memes: 0, contraires: 2 }],
      retours: [
        { cause: 'fond' as const, absence: 42, retrouve: false, saut: 312, suivi: [{ etat: 'relocalise' as const, a: 0.2 }, { etat: 'demarre' as const, a: 4.1 }, { etat: 'normal' as const, a: 5 }] },
        { cause: 'pause' as const, absence: 0, retrouve: false, saut: 6, suivi: [{ etat: 'normal' as const, a: 0 }] },
      ],
    };
    const lignes = phrasesDesMesures({ ...mesures(), reprises });
    expect(lignes).toContain('Retour après 42 s : se cherche 0,2 s, repart de zéro 4,1 s, suivi 5 s · origine déplacée de 312 cm');
    expect(lignes).toContain('Reprise après une pause : suivi 0 s · origine en place (6 cm)');
    expect(lignes).toContain(
      'Passages réunis par l’iPhone : écartés, une pièce en travers · 1 et 2, coupés : 0,4 m de mur commun, 31 % en travers, ouvertures 0 pareille et 2 contraires',
    );
    expect(phrasesDesMesures(mesures()).join()).not.toMatch(/Retour après|Reprise|Passages réunis/);
    // Dans le diagnostic que la personne envoie ; jamais dans la panne qui part seule.
    // Une heure finissant par 312 : elle rougissait l'épreuve une fois sur mille.
    const heure = jest.spyOn(Date, 'now').mockReturnValue(1798808049312);
    usePannes.getState().noterScan({ secondes: 10 }, undefined, { ...mesures(), reprises });
    heure.mockRestore();
    cestSonPlan();
    expect(JSON.stringify(await instantané())).toContain('"saut":312');
    const seul = JSON.stringify(await instantané(true));
    expect(seul).not.toMatch(/reprises|retours|saut|:312\b/);
    expect(seul).toContain('"ancresMax":24');
  });

  it('au diagnostic partent des nombres : ni carte du plafond, ni chemin de fichier', async () => {
    usePannes.getState().noterScan(
      { secondes: 60 },
      { ancres: 24, faces: 9, sommets: 9, classe: true, fichier: '/docs/m.bin', volume: { plafond: [250] } } as never,
      mesures(),
      { baies: 0, coffres: 0, ecartes: {} },
    );
    cestSonPlan();
    const envoye = JSON.stringify(await instantané());
    expect(envoye).toContain('"ancresMax":24');
    expect(envoye).toContain('"plans":3');
    expect(envoye).not.toMatch(/plafond|m\.bin/);
    // Mais le fichier reste partageable depuis l'iPhone.
    expect(usePannes.getState().dernierScan?.maillage?.fichier).toBe('/docs/m.bin');
    expect(JSON.stringify(dernierScanAEnvoyer({ cle: 'ce-plan' }))).not.toContain('m.bin');
  });
});
