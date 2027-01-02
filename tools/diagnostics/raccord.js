/**
 * DEUX PIÈCES SCANNÉES L'UNE APRÈS L'AUTRE : CE QUI S'EST PASSÉ, en vingt
 * lignes au plus. Lit un diagnostic reçu, par courriel ou filmé. Rien de ce
 * qu'il lit ne se recopie dans ce dépôt.
 *
 *   node tools/diagnostics/raccord.js <fichier.json ou dossier du rapport>
 */
const fs = require('fs'); const path = require('path');

const n = (x, u = '') => `${String(x).replace('.', ',')}${u}`;
const pl = (k, un, des = un + 's') => `${k} ${k > 1 ? des : un}`;
const RELANCES = { relief: 'relief relancé', profondeur: 'profondeur relancée', retrait: 'relief retiré' };
const IPHONE = {
  gardee: 'il a réuni les scans lui-même', refusee: 'Apple a refusé de les réunir', travers: 'sa réunion mettait des murs en travers, écartée',
  biais: 'sa réunion était de biais, écartée', recouvre: 'une pièce en recouvrait une autre, écartée', origines: 'pas la même origine, rien à réunir', etage: 'deux étages, rien à réunir',
};
const ISSUES = {
  retrouve: 'il s’est reconnu', delai: 'il ne s’est pas reconnu à temps', coupe: 'coupé pendant la recherche', saut: 'il s’est reconnu, puis l’origine a bougé', sansCarte: 'aucune carte gardée de la pièce d’avant',
};
const RAISONS = { saut: 'un saut franc', tour: 'un tour franc', trou: 'plus de trois secondes sans image', zero: 'ARKit est reparti de zéro' };
const REFUS = {
  porteSeule: 'une porte seule la tirait de plus de 10 cm : la même, ou le placard d’à côté', contredit: 'ses preuves (portes, murs revus) se contredisent, ou mènent à plus de 30 cm', apresRefus: 'une pièce d’avant attend déjà à côté, et la cloison n’a pas une épaisseur courante',
  doute: 'l’origine a pu glisser, et deux preuves qui se croisent manquent', piecePerdue: 'la réunir faisait perdre une pièce fermée', nomsPerdus: 'une pièce écartée, fondue par l’iPhone avec les autres',
};
const POURQUOI = {
  seule: 'l’iPhone ne l’a pas livrée avec les autres', autrePlan: 'ces scans ne retrouvent pas les murs du plan', corrige: 'un mur corrigé à la main aurait bougé', retire: 'un mur retiré à la main serait revenu',
  pieceDuPlan: 'une pièce du plan se serait perdue', placee: 'une pièce d’avant est posée à la main', vide: 'aucun mur exploitable',
};

/** Rien n'a troublé ce scan : la condition de la règle du placard, retirée le 02/01/2027. */
const calme = (m, x, o) => !x.interrompu && !(x.retours || []).length && !((m.relief || {}).relances > 0) && !((m.suiviLimite || 0) > 2) && !!o && !o.raison && !o.doute && !(o.faits || []).length && o.trou <= 0.1;

/** Les incidents, chacun avec ce qui le suit dans la même image ; un trou dans la seconde et demie d'une relance est pour elle. */
function incidents(faits) {
  const out = []; let relance = null;
  for (const f of faits) {
    if (RELANCES[f.quoi]) { relance = f.a; out.push(`à ${n(f.a)} s, ${RELANCES[f.quoi]}`); continue; }
    const avant = out[out.length - 1];
    // L'app d'avant le 02/01/2027 écrivait le saut à la suite de son trou, sans le reste.
    if (f.quoi !== 'trou' && avant && avant.a === f.a) { if (avant.cm === undefined) avant.plus = `, ${f.quoi} de ${f.vaut}${f.quoi === 'tour' ? '°' : ' cm'}`; continue; }
    const cm = f.cm ?? (f.quoi === 'saut' ? f.vaut : undefined), deg = f.deg ?? (f.quoi === 'tour' ? f.vaut : undefined);
    const ecart = [cm === undefined ? '' : `${cm} cm`, deg === undefined ? '' : `${deg}°`].filter(Boolean).join(' et ');
    out.push({ a: f.a, cm: f.cm, plus: '', suite: relance !== null && f.a - relance <= 1.5, dit: `à ${n(f.a)} s, ${f.quoi === 'trou' ? `${n(f.vaut / 10)} s sans image` : f.quoi}${ecart ? `, décalage ${ecart}${f.quoi === 'trou' ? ' au pire' : ''}` : ''}` });
  }
  return out.map((x) => (typeof x === 'string' ? x : x.dit + x.plus + (x.suite ? ' (après notre relance)' : '')));
}

/** Le diagnostic, raconté ligne à ligne. */
function raconter(j) {
  const envoi = j.journal || j.instant || j, d = envoi.dernierScan;
  if (!d && envoi.sansScan) return [`${envoi.sansScan} Le dernier scan de cet iPhone n’est pas celui de ce plan, ou il n’y en a pas.`];
  if (!d || !d.mesures) return ['Aucune mesure de scan dans ce diagnostic : rien à lire.'];
  const m = d.mesures, x = m.reprises || {}, r = x.raccord || {}, o = r.origine, p = r.plan;
  if (!x.raccord) return ['Ce scan n’est pas celui d’une pièce ajoutée à la suite : le diagnostic ne garde que le dernier scan.'];
  const L = [], dire = (titre, t) => L.push(`${titre} : ${t}.`);

  dire('Le scan', `${p && p.scan ? `pièce ${p.scan} du logement, ` : ''}${n(Math.round(d.secondes))} s`);
  dire('L’iPhone dans la pièce d’avant', `${ISSUES[r.issue] || 'rien de noté'}${r.attente === undefined ? '' : `, en ${n(r.attente)} s`}${r.points ? `, carte de ${r.points} points` : ''}`);
  for (const t of (x.retours || []).slice(-3)) dire('Sorti de l’app', `${n(t.absence)} s (${t.cause === 'pause' ? 'pause' : 'autre app'}), ${t.retrouve ? 'retrouvé' : 'pas retrouvé'}, plus grand pas ${n(t.saut)} cm`);
  if (!o) dire('L’origine', 'pas surveillée pendant ce scan');
  else {
    dire('L’origine', `surveillée ${n(o.duree)} s ; pire écart d’une image à l’autre ${o.saut} cm et ${o.tour}°, plus long trou ${n(o.trou)} s. ${o.raison ? `Perdue : ${RAISONS[o.raison] || o.raison}` : o.doute ? 'Doute : la main bougeait pendant un trou ou un petit saut' : 'Aucun doute'}`);
    const faits = incidents(o.faits || []);
    dire('Relances, trous et sauts', faits.length ? `${faits.slice(0, 8).join(' ; ')}${faits.length > 8 ? ` ; et ${faits.length - 8} autres` : ''}${(o.faits || []).length >= 24 ? ' (liste pleine, la suite manque)' : ''}` : 'aucun');
  }
  const passage = (x.passages || [])[(x.passages || []).length - 1];
  dire('L’iPhone', `${IPHONE[x.reunion] || 'n’a rien dit de la réunion'}${x.ensemble ? ', livrés ensemble quand même' : ''}${x.erreur ? ` (${x.erreur})` : ''}${x.mondes > 1 ? `, ${x.mondes} origines` : ''}${passage && passage.porte ? ` ; porte commune glissée de ${passage.porte[0]} cm, épaisseur lue ${passage.porte[1]} cm` : ''}`);

  if (!p) { dire('Le plan', 'sa décision n’est pas dans ce diagnostic, envoyé par une version d’avant le 02/01/2027'); return L; }
  const v = p.vu, s = v && v.porteSeule;
  const pourquoi = p.pourquoi === 'regles' ? (p.refus || []).map((k) => REFUS[k] || k).join(' ; ') || 'aucune règle ne le dit' : POURQUOI[p.pourquoi];
  dire('RÉSULTAT', `${{ reunie: 'réunie au plan', contreLeMur: 'posée contre le plan corrigé, qui n’a pas bougé', aCote: 'POSÉE À CÔTÉ' }[p.issue]}${p.issue === 'aCote' && pourquoi ? ` : ${pourquoi}` : ''}`);
  if (p.choix) dire('La pose', { remise: 'remise en place avant de se réunir', telle: 'laissée où l’iPhone l’avait mise', coins: 'réunie, un coin refermé' }[p.choix]);
  if (p.scan) {
    dire('Remise en place', v ? `${v.decalage} cm et ${n(v.tour)}° demandés, par ${pl(v.portes, 'porte commune', 'portes communes')} et ${pl(v.revus, 'mur revu', 'murs revus')}` : 'aucun mur en face assez long pour juger');
    dire('Porte seule', s ? `la porte ${s.porte} tire de ${s.glisse} cm${s.cloison === undefined ? '' : `, et laisserait une cloison de ${s.cloison} cm`} : refus` : 'rien à redire');
    dire('Doute et pièces en attente', `${p.doute ? `doute né ${p.doute === 'ici' ? 'dans ce scan' : 'dans un scan refusé avant'}, preuve ${p.refus.includes('doute') ? 'manquante' : p.issue === 'aCote' ? 'pas jugée seule' : 'faite'}` : 'pas de doute'} ; ${p.attendent ? `${p.attendent} en attente` : 'aucune en attente'}`);
    dire('Porte passée à pied (éteinte)', !s ? 'n’avait rien à dire' : !s.passee ? 'la porte n’a pas été passée à pied pendant ce scan : à côté aussi'
      : p.franchie === 'reunie' ? `AURAIT RÉUNI la pièce, glissée de ${v.decalage} cm : chemin à travers la porte ${s.porte}, cloison de ${s.cloison} cm`
        : `passée à pied, mais ${v.franchie ? 'une autre règle la refusait' : 'la cloison restante n’est pas courante'} : à côté aussi`);
    const loin = s && s.glisse > 20 && v.tour === 0;
    dire('Règle du placard (retirée)', !s ? 'n’avait rien à dire' : loin && calme(m, x, o) ? 'aurait laissé la pièce où l’iPhone l’avait mise, et l’aurait réunie, si les scans d’avant étaient calmes aussi'
      : `ne jouait pas : ${!loin ? (v.tour ? 'la pièce avait tourné' : 'la porte est à 20 cm ou moins') : 'le scan n’était pas calme'}`);
  }
  const e = p.ecarts;
  if (e) dire(p.issue === 'aCote' ? 'Murs partagés, s’il l’avait laissée là' : 'Murs partagés, à la fin',
    `${e.murs.length ? e.murs.slice(0, 4).map(([c, t, k]) => `cloison de ${c} cm, ${n(t)}° de travers sur ${n(k)} m`).join(' ; ') : 'aucune cloison vue des deux côtés'}${e.portes.length ? ` ; porte à ${e.portes.join(', ')} cm` : ''}${e.revus.length ? ` ; mur revu à ${e.revus.join(', ')} cm` : ''}`);
  const b = p.rebaptises;
  if (b) dire('Rebaptisé par l’iPhone', b.murs + b.baies ? `${pl(b.murs, 'mur')} et ${pl(b.baies, 'baie')}${b.perdues ? ', dont une baie jamais retrouvée' : ', tous retrouvés'}` : 'rien');
  const c = p.corriges;
  dire('Corrigé à la main', c ? `${pl(c.murs, 'mur')} et ${pl(c.baies, 'baie')} ; ${c.bouge > 2 ? `ÇA A BOUGÉ de ${n(c.bouge)} mm au pire` : 'rien n’a bougé'}` : 'rien avant ce scan');
  return L;
}

module.exports = { raconter };
if (require.main === module) {
  let f = process.argv[2];
  if (!f || !fs.existsSync(f)) { console.log('Usage : node tools/diagnostics/raccord.js <fichier.json ou dossier du rapport>'); process.exit(1); }
  if (fs.statSync(f).isDirectory()) f = path.join(f, 'journal.json');
  console.log(raconter(JSON.parse(fs.readFileSync(f, 'utf8'))).join('\n'));
}
