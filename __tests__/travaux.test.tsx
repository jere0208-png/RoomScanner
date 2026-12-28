/**
 * LES TRAVAUX — « ce qu'il faut acheter », tiré du relevé.
 *
 * Relevé du patron : « améliore l'app considérablement toujours avec l'idée
 * de plaire à tout le monde qui souhaite scanner son appartement sans y
 * connaître en élec ». Devant le plan de son salon, un particulier se
 * demande combien de pots, de paquets, de plinthes. Ce banc fait les comptes
 * à la main sur des pièces simples, et vérifie que l'app trouve les mêmes.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoomPart, WallSeg } from '../src/geometry/floorplan';
import {
  HAUTEUR_PAR_DEFAUT,
  HYPOTHESES,
  achats,
  baiesDeLaPiece,
  cleHorsTravaux,
  nombre,
  piecesRetenues,
  travauxDesPieces,
} from '../src/geometry/travaux';
import { useReglagesTravaux } from '../src/store/reglagesTravaux';
import { TravauxSheet } from '../src/components/TravauxSheet';
import { ResultScreen } from '../src/screens/ResultScreen';
import { useScanStore } from '../src/store/scanStore';
import { useUsage } from '../src/store/usage';
import {
  SNAPSHOT_OBJECTS,
  SNAPSHOT_OPENINGS,
  SNAPSHOT_ROOMS,
  SNAPSHOT_WALLS,
} from '../src/export/snapshotFixture';
import { Presse } from '../src/components/Presse';

/** Un bouton de l'app : `TouchableOpacity`, ou `Presse` (pastilles, ronds d'en-tête). */
const estUneTouche = (n: { type: unknown }) => n.type === TouchableOpacity || n.type === Presse;

let n = 0;
const mur = (ax: number, az: number, bx: number, bz: number, height = 2.5): WallSeg => ({
  id: `m${n++}`,
  type: 'wall',
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height,
  yCenter: height / 2,
});
const baie = (type: 'door' | 'window' | 'opening', ax: number, az: number, bx: number, bz: number, height: number): WallSeg => ({
  id: `o${n++}`,
  type,
  a: { x: ax, z: az },
  b: { x: bx, z: bz },
  height,
  // Une fenêtre a son allège (90 cm) : partie du sol, ce serait une
  // porte-fenêtre, qui arrête la plinthe.
  yCenter: type === 'window' ? 0.9 + height / 2 : height / 2,
});
/** Une pièce rectangulaire, de (x0,z0) à (x1,z1). */
const piece = (id: string, x0: number, z0: number, x1: number, z1: number, height = 2.5): RoomPart => {
  const walls = [
    mur(x0, z0, x1, z0, height),
    mur(x1, z0, x1, z1, height),
    mur(x1, z1, x0, z1, height),
    mur(x0, z1, x0, z0, height),
  ];
  const pts = [
    { x: x0, z: z0 },
    { x: x1, z: z0 },
    { x: x1, z: z1 },
    { x: x0, z: z1 },
  ];
  return {
    roomId: id,
    walls,
    surface: { pts, area: (x1 - x0) * (z1 - z0), exact: true },
    centroid: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
    labelAt: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
  };
};
const nom = (id: string) => id;
/** Le texte d'un nœud, unités imbriquées comprises (« 3 » + « pots de 2,5 L »). */
const texteDe = (x: TestRenderer.ReactTestInstance): string =>
  x.children.map((e) => (typeof e === 'string' ? e : texteDe(e))).join('');

describe('le métré des travaux, pièce par pièce', () => {
  it('une chambre de 4 × 3, une porte et une fenêtre : les comptes à la main', () => {
    const ch = piece('chambre', 0, 0, 4, 3);
    const porte = baie('door', 1, 3, 1.9, 3, 2.1); // 0,90 × 2,10 sur le mur du bas
    const fenetre = baie('window', 1.4, 0, 2.6, 0, 1.25); // 1,20 × 1,25 sur le mur du haut
    const [p] = travauxDesPieces([ch], [porte, fenetre], nom);
    expect(p.sol).toBeCloseTo(12, 6);
    expect(p.plafond).toBeCloseTo(12, 6);
    expect(p.perimetre).toBeCloseTo(14, 6);
    // 14 × 2,5 = 35 m², moins 1,89 (porte) et 1,5 (fenêtre) = 31,61, au
    // centième comme au métré.
    expect(p.murs).toBeCloseTo(31.61, 6);
    // 14 m de tour, moins la porte (0,9) ; la fenêtre ne coupe pas la plinthe.
    expect(p.plinthes).toBeCloseTo(13.1, 6);
    expect(p.portes).toBe(1);
    expect(p.fenetres).toBe(1);
  });

  it('une porte entre deux pièces se déduit des deux côtés', () => {
    const a = piece('a', 0, 0, 3, 3);
    const b = piece('b', 3, 0, 6, 3);
    const porte = baie('door', 3, 1, 3, 1.8, 2); // sur la cloison commune
    const [pa, pb] = travauxDesPieces([a, b], [porte], nom);
    expect(pa.portes).toBe(1);
    expect(pb.portes).toBe(1);
    expect(pa.plinthes).toBeCloseTo(12 - 0.8, 6);
    expect(pb.plinthes).toBeCloseTo(12 - 0.8, 6);
  });

  it('une baie loin des murs d’une pièce ne la concerne pas', () => {
    const a = piece('a', 0, 0, 3, 3);
    expect(baiesDeLaPiece(a, [baie('door', 8, 8, 9, 8, 2)])).toHaveLength(0);
  });

  it('une baie ne se déduit jamais au-delà de la hauteur du mur', () => {
    const basse = piece('basse', 0, 0, 2, 2, 2);
    const [p] = travauxDesPieces([basse], [baie('opening', 0.5, 0, 1.5, 0, 3)], nom);
    // 8 × 2 = 16, moins 1 × 2 (et non 1 × 3).
    expect(p.murs).toBeCloseTo(14, 6);
  });

  it('sans hauteur relevée, 2,50 m ; sans contour, la pièce est laissée', () => {
    const sansHauteur = piece('h', 0, 0, 2, 2, 0);
    const [p] = travauxDesPieces([sansHauteur], [], nom);
    expect(p.hauteur).toBe(HAUTEUR_PAR_DEFAUT);
    const ouverte: RoomPart = { ...piece('o', 0, 0, 1, 1), surface: null };
    expect(travauxDesPieces([ouverte], [], nom)).toHaveLength(0);
  });
});

describe('ce qu’il faut acheter', () => {
  it('les quantités du chariot, arrondies au-dessus', () => {
    const [p] = travauxDesPieces(
      [piece('chambre', 0, 0, 4, 3)],
      [baie('door', 1, 3, 1.9, 3, 2.1), baie('window', 1.4, 0, 2.6, 0, 1.25)],
      nom,
    );
    const a = achats([p]);
    // 31,6 m² × 2 couches / 10 m²/L = 6,32 L → 3 pots de 2,5 L.
    expect(a.murs.litres).toBeCloseTo(6.3, 6);
    expect(a.murs.pots).toBe(3);
    // 12 m² × 2 / 10 = 2,4 L → 1 pot.
    expect(a.plafonds.pots).toBe(1);
    // 12 m² + 10 % = 13,2 m² → 7 paquets de 2 m².
    expect(a.sol.avecChute).toBeCloseTo(13.2, 6);
    expect(a.sol.paquets).toBe(7);
    // 13,1 m + 10 % de coupes = 14,41 m / 2,4 m = 6,004 → 7 barres.
    expect(a.plinthes.barres).toBe(7);
  });

  it('rien de choisi, rien à acheter — pas un pot fantôme', () => {
    const a = achats([]);
    expect([a.murs.pots, a.plafonds.pots, a.sol.paquets, a.plinthes.barres]).toEqual([0, 0, 0, 0]);
  });

  it('un compte juste ne prend pas un pot de trop', () => {
    // 12,5 m² × 2 / 10 = 2,5 L : un pot pile, pas deux.
    const p = { roomId: 'x', nom: 'x', sol: 0, plafond: 0, perimetre: 0, hauteur: 2.5, murs: 12.5, plinthes: 0, portes: 0, fenetres: 0 };
    expect(achats([p]).murs.pots).toBe(1);
  });

  it('les hypothèses sont celles du rayon', () => {
    expect(HYPOTHESES).toEqual({ couches: 2, rendement: 10, pot: 2.5, chute: 0.1, paquet: 2, barre: 2.4 });
    expect(nombre(12.0)).toBe('12');
    expect(nombre(13.25)).toBe('13,3');
  });
});

/*
  LA PEINTURE, TEINTE PAR TEINTE — correctif de l'audit : « Décorer » peint
  le séjour en sauge et souligne un mur en terracotta, et « Ce qu'il faut
  acheter » ne donnait qu'un seul nombre de pots. Chaque teinte s'achète à
  part : un pot entamé de sauge ne repeint pas le mur terracotta.
*/
describe('la peinture, teinte par teinte', () => {
  // Une chambre de 4 × 3 (35 m² de murs), un séjour de 4,5 × 3 (37,5 m²).
  const chambre = piece('Chambre', 0, 0, 4, 3);
  const sejour = piece('Séjour', 4, 0, 8.5, 3);
  // Le mur d'accent de la chambre : celui de 3 m, à l'est.
  const decor: Record<string, { peinture?: string; accents?: Record<string, string> }> = {
    Chambre: { peinture: 'sauge', accents: { [chambre.walls[1].id]: 'terracotta' } },
    Séjour: { peinture: 'sauge' },
  };
  const pieces = travauxDesPieces([chambre, sejour], [], nom, (id) => decor[id]);

  it('le mur d’accent se compte à part de la teinte de la pièce', () => {
    // 3 m × 2,50 = 7,5 m² de terracotta ; le reste, 27,5 m², en sauge.
    expect(pieces[0].teintes).toEqual([
      { cle: 'sauge', surface: 27.5 },
      { cle: 'terracotta', surface: 7.5 },
    ]);
    expect(pieces[1].teintes).toEqual([{ cle: 'sauge', surface: 37.5 }]);
  });

  it('chaque teinte a ses pots, achetés à part', () => {
    const a = achats(pieces, HYPOTHESES);
    // Sauge : 65 m² → 13 L → 6 pots de 2,5 L. Terracotta : 7,5 m² → 1,5 L → 1 pot.
    // Et chacune dit où elle va (revue « Lucas »).
    expect(a.murs.parTeinte).toEqual([
      { cle: 'sauge', surface: 65, litres: 13, pots: 6, pieces: ['Chambre', 'Séjour'] },
      { cle: 'terracotta', surface: 7.5, litres: 1.5, pots: 1, pieces: ['Chambre'] },
    ]);
    // Sept pots, quand le compte d'un seul bloc (14,5 L) en donnait six.
    expect(a.murs.pots).toBe(7);
    expect(a.murs.surface).toBeCloseTo(72.5, 1);
  });

  it('une baie sur le mur d’accent se déduit de son accent', () => {
    // Une fenêtre de 1 × 1,25 m sur le mur est de la chambre.
    const fenetre = baie('window', 4, 1, 4, 2, 1.25);
    const [p] = travauxDesPieces([chambre], [fenetre], nom, (id) => decor[id]);
    expect(p.teintes).toEqual([
      { cle: 'sauge', surface: 27.5 },
      { cle: 'terracotta', surface: 6.3 },
    ]);
  });

  it('la feuille dit les pots de chaque teinte', () => {
    let t!: TestRenderer.ReactTestRenderer;
    act(() => {
      t = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
    });
    const vu = () => t.root.findAllByType(Text).map(texteDe).join(' | ');
    expect(vu()).toContain('Vert sauge');
    expect(vu()).toContain('Terracotta');
    // La carte dit les pots ; la mesure qui les justifie est repliée sous
    // « Comment c'est calculé » (diagnostic du patron : trop de texte).
    expect(vu()).toContain('6 pots');
    expect(vu()).not.toContain('13 L pour 65 m²');
    const replie = t.root.findAll((x) => x.props?.accessibilityLabel === 'Comment c’est calculé' && typeof x.props?.onPress === 'function')[0];
    act(() => replie.props.onPress());
    expect(vu()).toContain('6 pots de 2,5 L · 13 L pour 65 m²');
    expect(vu()).toContain('1 pot de 2,5 L · 1,5 L pour 7,5 m²');
    act(() => t.unmount());
  });

  it('le dossier PDF et le tableur aussi', () => {
    const { buildMetreCsv } = require('../src/export/csv');
    const a = achats(pieces, HYPOTHESES);
    const csv: string = buildMetreCsv('Plan', [], null, { achats: a });
    expect(csv).toContain('Peinture des murs — Vert sauge;6;pots;13 L pour 65 m²');
    expect(csv).toContain('Peinture des murs — Terracotta;1;pots;1,5 L pour 7,5 m²');
    const { buildScanPdf } = require('../src/export/pdf');
    const pdf: Uint8Array = buildScanPdf(
      { name: 'Plan', walls: [...chambre.walls, ...sejour.walls], openings: [], objects: [], rooms: [] },
      false,
      { metre: false, achats: { pieces, hypotheses: HYPOTHESES, prix: null } },
    );
    let src = '';
    for (let i = 0; i < pdf.length; i++) src += String.fromCharCode(pdf[i]);
    expect(src).toContain('Vert sauge');
    expect(src).toContain('Terracotta');
  });

  it('sans teinte choisie, un seul compte, comme avant', () => {
    const nues = travauxDesPieces([chambre, sejour], [], nom);
    expect(nues[0].teintes).toBeUndefined();
    const a = achats(nues, HYPOTHESES);
    expect(a.murs.parTeinte).toBeUndefined();
    expect(a.murs.pots).toBe(6);
  });
});

describe('la feuille', () => {
  let arbre: TestRenderer.ReactTestRenderer | null = null;
  afterEach(() => {
    act(() => arbre?.unmount());
    arbre = null;
    useReglagesTravaux.setState({ horsTravaux: [] });
  });
  const pieces = travauxDesPieces([piece('Chambre', 0, 0, 4, 3), piece('Séjour', 4, 0, 9, 4)], [], nom);
  const textes = (t: TestRenderer.ReactTestRenderer) => t.root.findAllByType(Text).map(texteDe);
  const ouvrirExplications = (t: TestRenderer.ReactTestRenderer) => {
    const b = t.root.findAll((x) => x.props?.accessibilityLabel === 'Comment c’est calculé' && typeof x.props?.onPress === 'function')[0];
    act(() => b.props.onPress());
  };

  it('quatre achats, les hypothèses écrites, une coche par pièce', () => {
    act(() => {
      arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
    });
    const vu = textes(arbre!).join(' | ');
    for (const mot of ['Peinture des murs', 'Peinture des plafonds', 'Sol (carrelage, parquet…)', 'Plinthes']) {
      expect(vu).toContain(mot);
    }
    expect(vu).toContain('Pour tout le logement.');
    // Les hypothèses restent écrites — repliées sous « Comment c'est calculé ».
    ouvrirExplications(arbre!);
    expect(textes(arbre!).join(' | ')).toMatch(/2 couches, 1 litre pour 10 m²/);
    const coches = arbre!.root.findAll((x) => x.props?.accessibilityRole === 'checkbox' && typeof x.props?.onPress === 'function');
    expect(coches.map((x) => x.props.accessibilityLabel)).toEqual(['Chambre', 'Séjour']);
  });

  it('la liste s’envoie, gratuitement, avec la contenance de chaque pot', () => {
    const { Share } = require('react-native');
    const envoi = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    act(() => {
      arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
    });
    const bouton = arbre!.root.findAll((x) => x.props?.accessibilityLabel === 'Envoyer ma liste' && typeof x.props?.onPress === 'function')[0];
    act(() => bouton.props.onPress());
    const message = (envoi.mock.calls[0][0] as { message: string }).message;
    expect(message).toContain('Ma liste d’achats');
    expect(message).toMatch(/Peinture des murs : \d+ pots? de 2,5 L/);
    envoi.mockRestore();
  });

  it('décocher une pièce refait les comptes', () => {
    act(() => {
      arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
    });
    const sol = () => texteDe(arbre!.root.findAll((x) => x.props?.testID === 'carte-sol', { deep: false })[0]);
    const avant = sol();
    const sejour = arbre!.root.findAll((x) => x.props?.accessibilityLabel === 'Séjour' && typeof x.props?.onPress === 'function')[0];
    act(() => sejour.props.onPress());
    expect(sol()).not.toBe(avant);
    // 12 m² + 10 % = 13,2 m² : la chambre seule, en cartons de 2 m².
    expect(sol()).toContain('7 cartons de 2\u00A0m²');
    ouvrirExplications(arbre!);
    expect(textes(arbre!).join(' | ')).toContain('13,2 m², marge des coupes comprise');
    expect(textes(arbre!).join(' | ')).toContain('Pour 1 pièce sur 2.');
  });

  /*
    LA COCHE SUIT JUSQU'AU DOSSIER — correctif de l'audit : les pièces
    décochées comptaient quand même dans le PDF et le tableur. La coche vit
    désormais avec les réglages du calcul, et ne se remet plus à zéro à
    chaque ouverture : ce qu'on voit ici est ce qui part.
  */
  it('la coche tient d’une ouverture à l’autre, et « Tout cocher » la rend', () => {
    act(() => {
      arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
    });
    const sejour = () =>
      arbre!.root.findAll((x) => x.props?.accessibilityLabel === 'Séjour' && typeof x.props?.onPress === 'function')[0];
    act(() => sejour().props.onPress());
    expect(useReglagesTravaux.getState().horsTravaux).toEqual([cleHorsTravaux(null, 'Séjour')]);
    // Refermée, rouverte : la chambre seule, toujours.
    act(() => arbre!.unmount());
    act(() => {
      arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
    });
    expect(textes(arbre!).join(' | ')).toContain('Pour 1 pièce sur 2.');
    const tout = arbre!.root.findAll((x) => x.props?.accessibilityLabel === 'Tout cocher' && typeof x.props?.onPress === 'function')[0];
    act(() => tout.props.onPress());
    expect(textes(arbre!).join(' | ')).toContain('Pour tout le logement.');
    expect(useReglagesTravaux.getState().horsTravaux).toEqual([]);
  });

  it('les pièces retenues : celles qui ne sont pas décochées', () => {
    expect(piecesRetenues(pieces, [cleHorsTravaux(null, 'Séjour')]).map((p) => p.roomId)).toEqual(['Chambre']);
    expect(piecesRetenues(pieces, [])).toHaveLength(2);
  });

  /*
    LA COCHE EST CELLE DU PLAN — revue « Fatou » : décocher la chambre de la
    variante B la retirait aussi des achats de la variante A. Un numéro de
    pièce (`room-1`) se retrouve dans tous les plans : la coche se range
    avec le plan ouvert.
  */
  it('décocher une pièce dans un plan ne la retire pas des autres', () => {
    const avant = useScanStore.getState().currentSaveId;
    try {
      useScanStore.setState({ currentSaveId: 'plan-B' });
      act(() => {
        arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
      });
      const sejour = arbre!.root.findAll(
        (x) => x.props?.accessibilityLabel === 'Séjour' && typeof x.props?.onPress === 'function',
      )[0];
      act(() => sejour.props.onPress());
      expect(textes(arbre!).join(' | ')).toContain('Pour 1 pièce sur 2.');
      const hors = useReglagesTravaux.getState().horsTravaux;
      // Dans B : la chambre seule. Dans A, la même pièce compte toujours.
      expect(piecesRetenues(pieces, hors, 'plan-B').map((p) => p.roomId)).toEqual(['Chambre']);
      expect(piecesRetenues(pieces, hors, 'plan-A')).toHaveLength(2);
      act(() => arbre!.unmount());
      useScanStore.setState({ currentSaveId: 'plan-A' });
      act(() => {
        arbre = TestRenderer.create(<TravauxSheet visible onClose={() => {}} pieces={pieces} />);
      });
      expect(textes(arbre!).join(' | ')).toContain('Pour tout le logement.');
    } finally {
      act(() => useScanStore.setState({ currentSaveId: avant }));
    }
  });

  /*
    SUR PLUSIEURS NIVEAUX, LA FEUILLE NE PARLE QUE DE CELUI QU'ON REGARDE —
    correctif de l'audit : « Pour tout le logement » quand l'étage n'était
    pas compté.
  */
  it('sur plusieurs niveaux, elle dit lequel elle compte', () => {
    act(() => {
      arbre = TestRenderer.create(
        <TravauxSheet visible onClose={() => {}} pieces={pieces} niveau="Étage 1" />,
      );
    });
    const vu = textes(arbre!).join(' | ');
    expect(vu).not.toContain('Pour tout le logement.');
    expect(vu).toContain('Pour tout le niveau « Étage 1 ».');
  });
});

describe('le dossier et le tableur suivent la coche', () => {
  it('le tableur ne chiffre que les pièces retenues', () => {
    const src = readFileSync(join(__dirname, '..', 'src', 'screens', 'ResultScreen.tsx'), 'utf8');
    const csv = src.slice(src.indexOf('const shareCsv = async'), src.indexOf('metreFilename(scanName)'));
    // Et la faïence murale des pièces d'eau, réglée dans la même feuille.
    expect(csv.replace(/\s+/g, ' ')).toMatch(
      /piecesRetenues\( ?piecesTravaux, reglages\.horsTravaux, useScanStore\.getState\(\)\.currentSaveId, reglages\.faienceMurale,? ?\)/,
    );
  });
});

describe('dans l’écran du plan', () => {
  let arbre: TestRenderer.ReactTestRenderer | null = null;
  beforeAll(() => jest.useFakeTimers());
  afterAll(() => jest.useRealTimers());
  afterEach(() => {
    act(() => arbre?.unmount());
    arbre = null;
    act(() => useUsage.setState({ modeElec: true, choisi: true }));
  });

  const monter = (modeElec: boolean) => {
    act(() => {
      useUsage.setState({ charge: true, modeElec, choisi: true });
      useScanStore.getState().reset();
      useScanStore.setState({
        screen: 'result',
        scanName: 'Appartement',
        walls: SNAPSHOT_WALLS,
        openings: SNAPSHOT_OPENINGS,
        objects: SNAPSHOT_OBJECTS,
        rooms: SNAPSHOT_ROOMS.map((r, i) => ({ id: r.id, name: `Pièce ${i + 1}`, floor: null, wallIds: r.wallIds })),
        fixtures: [],
        ceiling: [],
        photos: [],
      });
      arbre = TestRenderer.create(<ResultScreen />);
    });
    act(() => {
      for (const v of arbre!.root.findAllByType(View)) {
        if (typeof v.props.onLayout === 'function') {
          v.props.onLayout({ nativeEvent: { layout: { width: 390, height: 520 } } });
        }
      }
    });
    act(() => jest.advanceTimersByTime(400));
    return arbre!;
  };
  const pastille = (t: TestRenderer.ReactTestRenderer) =>
    t.root.findAll(estUneTouche).find((x) => x.props.accessibilityLabel === 'Liste d’achats');

  /*
    MIS À JOUR — revue des « découvreurs » : la pastille « Liste d'achats »
    a quitté la rangée du haut (deux appels s'y disputaient le regard). La
    liste s'ouvre depuis le menu du plan — et depuis « Décorer ».
  */
  const ligneDuMenu = (t: TestRenderer.ReactTestRenderer, mot: string) =>
    t.root
      .findAll((n) => typeof n.props?.onPress === 'function')
      .filter((n) => n.findAllByType(Text).some((x) => x.props.children === mot))
      .pop();

  it('le grand public ouvre la liste depuis le menu du plan, avec ses pièces', () => {
    const t = monter(false);
    expect(pastille(t)).toBeUndefined();
    const plus = t.root.findAll(estUneTouche).find((x) => x.props.accessibilityLabel === 'Options du plan')!;
    act(() => plus.props.onPress());
    act(() => jest.advanceTimersByTime(400));
    expect(t.root.findAllByType(TravauxSheet)[0].props.visible).toBe(false);
    const ligne = ligneDuMenu(t, 'Liste d’achats');
    expect(ligne).toBeDefined();
    act(() => ligne!.props.onPress());
    act(() => jest.advanceTimersByTime(600));
    const feuille = t.root.findAllByType(TravauxSheet)[0];
    expect(feuille.props.visible).toBe(true);
    expect(feuille.props.pieces.length).toBeGreaterThan(0);
  });

  it('l’électricien garde son prix et son contrôle à cette place', () => {
    const t = monter(true);
    expect(pastille(t)).toBeUndefined();
  });

  /*
    MIS À JOUR : en tête du menu pour le grand public ; l'électricien voit
    d'abord son métier (revue des « découvreurs »), la liste juste après.
  */
  it('et le grand public la trouve en tête du menu « Plus »', () => {
    const t = monter(false);
    const plus = t.root.findAll(estUneTouche).find((x) => x.props.accessibilityLabel === 'Options du plan')!;
    act(() => plus.props.onPress());
    act(() => jest.advanceTimersByTime(400));
    const mots = t.root.findAllByType(Text).map((x) => [].concat(x.props.children ?? []).join(''));
    const premiere = mots.findIndex((m) => m === 'Votre projet');
    expect(premiere).toBeGreaterThanOrEqual(0);
    expect(mots.slice(premiere + 1).find((m) => m.length > 0)).toBe('Liste d’achats');
  });
});
