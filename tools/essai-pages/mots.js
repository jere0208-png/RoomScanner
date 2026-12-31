// ESSAI SEULEMENT, jamais fusionné : les premières pages, l'édition, la visite et la torche ; clair, étroit, gros caractères, sombre.
const { ouvrir } = require('../essai-web/iphone');
const [sortie, nom] = process.argv.slice(2);
const apres = nom === 'apres';
const REGLAGES = [['393', { taille: { width: 393, height: 852 } }], ['375', { taille: { width: 375, height: 812 } }], ['se', { taille: { width: 375, height: 667 } }], ['375-gros', { taille: { width: 375, height: 812 }, gros: 2 }], ['se-gros', { taille: { width: 375, height: 667 }, gros: 2 }], ['393-sombre', { taille: { width: 393, height: 852 }, theme: 'dark' }]];
const P = [
  ['connexion', { vierge: true }, [1500]],
  ['question', { vierge: true }, [1500, apres ? 'Essayer sans compte' : 'Découvrir sans compte', 1200]],
  ['edition', { exemple: true }, ['2D', 1200, 'Édition', 1200]],
  ['edition-elec', { exemple: true, elec: true }, ['2D', 1200, 'Édition', 1200, ['un'], apres ? 'Murs droits' : 'Aligner', 700]],
  ['visite', { exemple: true }, ['2D', 1200, 'Visiter', 4500, ['un'], apres ? 'Retour au plan' : 'Terminer la visite', 1500]],
  ['visite-3d', { exemple: true }, ['3D', 5000, 'Visiter', 4500, ['un'], apres ? 'Retour' : 'Terminer la visite', 2500]],
  ['torche', {}, ['Commencer le scan', 3000, ['un'], 'Allumer la torche', 500]],
];
(async () => { for (const [r, reg] of REGLAGES) for (const [page, o, pas] of P) { if (page !== 'edition' && page !== 'edition-elec') continue; if (nom !== 'apres' && /gros|sombre|se/.test(r)) continue; const t = await ouvrir({ sortie, nettete: 2, pro: page !== 'question', ...reg, ...o }); const photo = async (n) => { await t.page.screenshot({ path: `${sortie}/${nom}-${page}-${r}${n}.png` }); console.log(`== ${nom}-${page}-${r}${n}\n${await t.lire()}`); };
  try { for (const p of pas) await (Array.isArray(p) ? photo('-1') : typeof p === 'number' ? t.attendre(p) : t.toucher(p, 300)); await photo('-2'); } catch (e) { console.log('RATÉ', page, r, String(e).split('\n')[0]); await photo('-rate').catch(() => {}); }
  await t.fermer().catch(() => {}); } })();
