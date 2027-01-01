jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

/**
 * UN GESTE, UN NOM, partout dans l'app.
 *
 * Relevé du patron : « des incohérences dans l'UI de l'app (…) simple de
 * compréhension ». La même promenade s'appelait « Visiter » à l'accueil et
 * « Explorer » sur le plan ; le même envoi, « Envoyer » puis « Exporter » ; la
 * même réalité augmentée, « Sur la table » puis « Chez moi ». Chaque écran,
 * pris seul, était juste : c'est l'app entière qu'il faut relire. Ce banc lit
 * donc les mots AFFICHÉS de toutes les sources, et non ceux d'un écran.
 */
import fs from 'fs';
import path from 'path';
import { GESTES } from '../src/ui/mots';
import { nomDuJour } from '../src/store/scanStore';

const SRC = path.join(__dirname, '../src');
const fichiers = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    return e.isDirectory() ? fichiers(f) : /\.tsx?$/.test(e.name) ? [f] : [];
  });
/** Le code seul : un commentaire raconte l'ancien mot, et il en a le droit. */
const sansCommentaires = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const sources = fichiers(SRC).map((f) => ({ f: path.relative(SRC, f), code: sansCommentaires(fs.readFileSync(f, 'utf8')) }));
/** Où ce mot s'affiche-t-il encore ? */
const ou = (mot: RegExp) => sources.filter((s) => mot.test(s.code)).map((s) => s.f);

describe('un geste porte le même nom sur tous les écrans', () => {
  it('l’instrument sait voir un mot', () => {
    expect(ou(/Voir un exemple/)).toContain('screens/HomeScreen.tsx');
  });

  it('entrer dans le logement : « Visiter », jamais « Explorer »', () => {
    expect(GESTES.visiter).toBe('Visiter');
    expect(ou(/['"`>]\s*Explorer\s*['"`<]|l’exploration|, explorer|et explorer/)).toEqual([]);
  });

  it('sortir le plan du téléphone : « Exporter », jamais « Envoyer le plan »', () => {
    expect(ou(/Envoyer le plan|`Envoyer \$\{dernier/)).toEqual([]);
  });

  it('la réalité augmentée porte son nom, ni « Chez moi » ni « Sur la table »', () => {
    expect(GESTES.realiteAugmentee).toBe('Réalité augmentée');
    expect(ou(/['"`>]\s*(Chez moi|Sur la table)\s*['"`<]/)).toEqual([]);
  });

  it('écrire au service client : « Poser une question », à l’accueil comme au profil', () => {
    expect(ou(/Écrire au service client/)).toEqual([]);
  });

  it('un plan est un plan : dessiné, il n’a pas de scan à nommer', () => {
    expect(ou(/Nom du scan|Ce que le scan en a appris/)).toEqual([]);
  });

  it('« mode Électricité » s’écrit d’une seule façon', () => {
    expect(ou(/[Mm]ode électricité/)).toEqual([]);
  });
});

describe('un geste porte la même icône sur tous les écrans', () => {
  const app = sources.map((s) => s.code).join('\n');
  /** Les icônes des choix de menu dont le libellé commence ainsi. */
  const icones = (mot: string) => [
    ...new Set([...app.matchAll(new RegExp(`label: '${mot}[^\\n]*\\n(?:(?!label:)[\\s\\S]){0,400}?icon: '(\\w+)'`, 'g'))].map((m) => m[1])),
  ];
  // « Mes plans » dupliquait avec des ciseaux, et renommait d'un crayon ce que
  // le plan renommait d'une étiquette.
  it('« Dupliquer » et « Renommer » n’ont chacun qu’un dessin', () => {
    expect(icones('Dupliquer')).toEqual(['dupliquer']);
    expect(icones('Renommer')).toEqual(['etiquette']);
  });
  it('« Tout poser automatiquement » : la tuile commune dans « … », et le même nom en tête du bouclier', () => {
    expect(app).toMatch(/label: TOUT_POSER,\n(?:(?!label:)[\s\S]){0,400}?icon: 'normes'/);
    expect(app).toMatch(/<Bouton label=\{TOUT_POSER\}/);
    expect(app).not.toContain("'Normes auto'");
  });
});

describe('un nom coupé dit encore l’essentiel', () => {
  it('deux plans du même jour se distinguent dès les premiers mots', () => {
    const jour = '29/12/2026';
    expect(nomDuJour(jour, [])).toBe('Plan du 29/12/2026');
    expect(nomDuJour(jour, ['Plan du 29/12/2026'])).toBe('Plan 2 du 29/12/2026');
    expect(nomDuJour(jour, ['plan du 29/12/2026', 'Plan 2 du 29/12/2026'])).toBe('Plan 3 du 29/12/2026');
  });

  // MIS À JOUR (tour 5) : le menu les disait encore, « 35 élec. » ; il ne les dit plus non plus.
  it('ni l’en-tête du plan ni son menu n’écrivent « élec. »', () => {
    const ecran = sources.find((s) => s.f === 'screens/ResultScreen.tsx')!.code;
    const chiffres = ecran.slice(ecran.indexOf('const chiffres = '), ecran.indexOf('const detailDuPlan'));
    expect(chiffres).toContain("m.label !== 'élec.'");
    const menu = ecran.slice(ecran.indexOf('const detailDuPlan'), ecran.indexOf('const detailDuPlan') + 200);
    expect(menu).toContain("m.label !== 'élec.'");
  });
});
