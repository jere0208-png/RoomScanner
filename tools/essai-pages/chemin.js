// ESSAI SEULEMENT, jamais fusionné : le chemin principal, page par page, comme un nouveau.
const { ouvrir } = require('../essai-web/iphone');
const sortie = process.argv[2], taille = { width: 393, height: 852 };
/** Un mot = on le touche ; un nombre = on attend ; [nom] = on photographie. */
const CHEMINS = [
  [{ vierge: true }, 1500, ['01-ouverture'], 'Découvrir sans compte', 1200, ['02-question'], 'Mesurer et aménager', 1200, ['03-accueil-neuf'], 'Commencer le scan', 1200, ['04-scan-debut'], 5500, ['05-scan-en-cours'], 'Terminer', 2500, ['06-fin-de-scan'], 'Continuer avec ce plan', 1200, ['07-plan-message'], 6500, ['08-plan']],
  [{ exemple: true }, 5000, ['10-plan-lecture'], 'Édition', 1200, ['11-edition']],
  [{ exemple: true }, '3D', 6000, ['12-3d'], '2D', 1500, 'Visiter', 6000, ['13-visite']],
  [{ exemple: true }, '2D', 1500, 'Exporter ou imprimer le plan', 1500, ['14-partage']],
  [{ exemple: true }, '2D', 1500, 'Options du plan', 1500, ['15-menu-du-plan']],
  [{ exemple: true }, '2D', 1500, 'Meubler', 1500, ['16-meubler']],
  [{ exemple: true }, '2D', 1500, 'Décorer', 2500, ['17-decorer']],
  [{}, 'Mes plans', 1200, ['20-mes-plans-vide']],
  [{ scan: 't2' }, 'Commencer le scan', 7500, 'Terminer', 2500, 'Continuer avec ce plan', 7000, 'Retour', 2500, ['21-accueil-un-plan'], 'Mes plans', 1200, ['22-mes-plans']],
  [{}, 'Mon compte', 1200, ['23-compte']],
  [{}, 'Dessiner un plan sans scanner', 1500, ['24-dessiner']],
  [{}, 'Décorer', 1500, ['25-decorer-sans-plan']],
  [{ scan: 'vide' }, 'Commencer le scan', 2500, 'Terminer', 2500, ['26-fin-vide']],
  [{ scan: 'ouvert' }, 'Commencer le scan', 7500, 'Terminer', 2500, ['27-fin-incomplet']],
];
(async () => { for (const [o, ...pas] of CHEMINS) {
  const t = await ouvrir({ sortie, taille, nettete: 2, ...o }); let ou = 'ouverture';
  t.photo = async (n) => { await t.page.screenshot({ path: `${sortie}/${n}.png` }); console.log(`\n== ${n}\n${await t.lire()}`); };
  for (const p of pas) try { ou = String(p); await (Array.isArray(p) ? t.photo(p[0]) : typeof p === 'number' ? t.attendre(p) : t.toucher(p, 700)); }
  catch (e) { console.log(`\n== RATÉ à « ${ou} » : ${String(e).split('\n')[0]}`); await t.photo('rate-' + ou.replace(/[^\p{L}\d]+/gu, '_')).catch(() => {}); }
  await t.fermer().catch(() => {});
} })();
