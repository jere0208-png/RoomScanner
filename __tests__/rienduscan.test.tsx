/**
 * UN PLAN DESSINÉ NE PARLE PAS DU SCAN — défaut 10 du débutant (01/01/2027) :
 * « Reconnu par le scan », au-dessus des meubles qu'il venait de poser lui-même.
 * Un meuble ajouté après un scan n'est pas davantage « reconnu » : le titre dit
 * ce qu'on lit, d'où que cela vienne.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn(async () => undefined) }));
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { CLES_DES_LOGEMENTS } from '../src/data/logements';
import { ficheDeLaPiece } from '../src/geometry/fichePiece';
import { roomParts } from '../src/geometry/floorplan';
import { meublesDeLaPiece } from '../src/geometry/volumes';
import { FichePieceSheet } from '../src/screens/result/FichePieceSheet';
import { PeintureSheet } from '../src/screens/result/PeintureSheet';
import { useScanStore } from '../src/store/scanStore';

const st = () => useScanStore.getState();
const textes = (el: React.ReactElement) => {
  let t!: TestRenderer.ReactTestRenderer;
  act(() => { t = TestRenderer.create(el); });
  const dit = t.root.findAllByType(Text).map((n) => [n.props.children].flat(9).join('')).join(' | ');
  act(() => t.unmount());
  return dit;
};

it.each(['exemple', ...CLES_DES_LOGEMENTS] as const)('%s : la fiche de chaque pièce, sans un mot du scan ni du relevé', (cle) => {
  st().reset();
  if (cle === 'exemple') st().ouvrirExemple(); else st().ouvrirLogement(cle);
  const s = st();
  let meublees = 0;
  for (const p of roomParts(s.walls, s.rooms)) {
    const objets = meublesDeLaPiece(s.objects, { id: p.roomId, outline: p.surface!.pts }, []);
    const fiche = ficheDeLaPiece({ surface: p.surface!.area, surfaceExacte: true, contour: p.surface!.pts, centre: p.surface!.pts[0], murs: p.walls, tousLesMurs: s.walls, ouvertures: [], objets, fixtures: [], north: null });
    if (fiche.equipements.length) meublees++;
    expect(textes(<FichePieceSheet visible fiche={fiche} nom="Séjour" onClose={() => {}} onPoser={() => {}} />)).not.toMatch(/scan|relev/i);
  }
  expect(meublees).toBeGreaterThan(0);
});

it('peindre : la couleur ne change rien au plan', () => {
  expect(textes(<PeintureSheet visible nomPiece="Séjour" choisie={null} onClose={() => {}} onChoisir={() => {}} />)).not.toMatch(/scan|relev/i);
});
