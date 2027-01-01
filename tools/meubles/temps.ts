import { proposerMeubles } from '../../src/geometry/ideesDeMeubles';
import { lirePieceAVivre } from '../../src/geometry/pieceAVivre';
import { planDuBanc } from '../eclairage/logements';
const lue = lirePieceAVivre(planDuBanc({ nom: 'x', pieces: [] }, { nom: 'Séjour-cuisine', forme: [6.2, 4.4], portes: [[0.4, 4.4, 1.23, 4.4], [6.2, 0.5, 6.2, 1.33]], fenetres: [[0, 1.2, 0, 3]] }), 'piece')!;
const t = performance.now(); proposerMeubles(lue.piece); console.log(performance.now() - t);
