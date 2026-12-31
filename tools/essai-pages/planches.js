// ESSAI SEULEMENT, jamais fusionné : des propositions DESSINÉES sur la page ouverte. Rien n'existe dans l'app.
const { ouvrir } = require('../essai-web/iphone');
const [sortie] = process.argv.slice(2);
const OUTILS = `
  const feuilles = () => [...document.querySelectorAll('#app *, body > div *')].filter((e) => !e.closest('[data-apple]') && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const mot = (t) => { const e = feuilles().filter((x) => x.textContent.trim() === t).pop(); if (!e) throw new Error('absent : ' + t); return e; };
  const ecrire = (t, u) => { mot(t).textContent = u; };
  const bouton = (nom) => { const e = [...document.querySelectorAll('[aria-label]')].filter((x) => x.getAttribute('aria-label') === nom).pop(); if (!e) throw new Error('absent : ' + nom); return e; };
`;
const P = [
  ['connexion', { vierge: true }, [1500], `const b = bouton('Découvrir sans compte'), m = mot('Découvrir sans compte'), g = bouton('Continuer avec Google').getBoundingClientRect();
    Object.assign(b.style, { width: g.width + 'px', height: '52px', borderRadius: '14px', backgroundColor: '#E8EEFF', alignItems: 'center', justifyContent: 'center', padding: '0' });
    Object.assign(m.style, { color: '#1F5BFF', textDecorationLine: 'none', fontSize: '16px', fontWeight: '700' }); m.textContent = 'Essayer sans compte';
    const f = feuilles().find((x) => /plan\\s+coté/.test(x.textContent)); if (f) f.textContent = 'Scannez un logement, repartez avec le plan, ses mesures et la 3D — puis entrez dedans.';
    const p = feuilles().find((x) => /^Le Pro|Le Pro envoie/.test(x.textContent)); if (p) p.innerHTML = 'Scanner et dessiner, c’est gratuit et sans limite.<br>L’abonnement Pro envoie vos plans et les garde en ligne.';`],
  ['question', { vierge: true }, [1500, 'Découvrir sans compte', 1200], `bouton('Passer la question').style.visibility = 'hidden'; ecrire('Mesurer et aménager', 'Mesurer et meubler');`],
  ['scan', {}, ['Commencer le scan', 5500], `const l = feuilles().filter((x) => /^(murs?|portes?|fenêtres?)$/.test(x.textContent.trim())); let p = l[0]; while (p && !l.every((x) => p.contains(x))) p = p.parentElement;
    const d = document.createElement('div'); d.textContent = 'Déjà vus'; Object.assign(d.style, { color: 'rgba(244,246,250,.85)', font: '600 11px Inter, sans-serif', alignSelf: 'center', paddingLeft: '5px', paddingRight: '3px' }); p.prepend(d);
    const t = document.querySelector('[aria-label="Allumer la torche"] svg'); t.innerHTML = '<path d="M7 2.5h10v3l-2.4 3.6V20a1.5 1.5 0 0 1-1.5 1.5h-2.2A1.5 1.5 0 0 1 9.4 20V9.1L7 5.5Z" fill="#F4F6FA"/><path d="M12 12v2.6" stroke="#2b2b2b" stroke-width="1.8" stroke-linecap="round"/>';`],
  ['fin', {}, ['Commencer le scan', 7500, 'Terminer', 2500], `for (const x of feuilles().filter((e) => e.textContent.trim() === 'Pièce 4')) x.textContent = 'À nommer'; ecrire('2D', 'Plan');`],
  ['edition-a', { exemple: true }, ['2D', 1200, 'Édition', 1200], `ecrire('Aligner', 'Murs droits');`],
  ['edition-b', { exemple: true }, ['2D', 1200, 'Édition', 1200], `ecrire('Aligner', 'Redresser');`],
  ['visite', { exemple: true }, ['Visiter', 6000], `ecrire('Terminer', 'Retour au plan');`],
];
(async () => { for (const [nom, o, pas, geste] of P) { const t = await ouvrir({ sortie, taille: { width: 393, height: 852 }, nettete: 2, pro: true, ...o });
  try { for (const p of pas) await (typeof p === 'number' ? t.attendre(p) : t.toucher(p, 900));
    await t.page.screenshot({ path: `${sortie}/${nom}-1-avant.png` }); await t.page.evaluate(`(() => { ${OUTILS} ${geste} })()`); await t.attendre(300); await t.page.screenshot({ path: `${sortie}/${nom}-2-propose.png` }); console.log('ok', nom);
  } catch (e) { console.log('RATÉ', nom, String(e).split('\n')[0]); await t.page.screenshot({ path: `${sortie}/${nom}-rate.png` }).catch(() => {}); }
  await t.fermer().catch(() => {}); } })();
