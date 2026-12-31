/**
 * LE BANC DE PLACEMENT : un logement, son plan, et chaque mur équipé vu de face.
 *   node tools/placement-elec/lancer.mjs <dossier> [filtre]
 *   tools/eclairage/images.sh ou rsvg-convert pour les PNG.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { feuille } from './dessin';
import { fiche } from './fiche';
import { installer } from './installer';
import { LOGEMENTS, planDuBanc } from './logements';

const [dossier, filtre = '', titre = ''] = process.argv.slice(2);
mkdirSync(dossier, { recursive: true });
for (const l of LOGEMENTS) {
  if (filtre && !new RegExp(filtre, 'i').test(l.nom)) continue;
  const plan = planDuBanc(l);
  const t = performance.now();
  const r = installer(plan);
  const ms = performance.now() - t;
  const alertes = r.constats.filter((c) => c.severity === 'alerte').map((c) => c.message);
  console.log(`${l.nom} (${ms.toFixed(0)} ms)\n   ${r.rapport.join('\n   ')}${alertes.length > 0 ? `\n   ALERTES : ${alertes.join(' | ')}` : ''}`);
  const net = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-');
  const chef = `${l.nom}${titre ? ` — ${titre}` : ''}`;
  writeFileSync(`${dossier}/${net(l.nom)}.svg`, feuille(chef, plan, r));
  mkdirSync(`${dossier}/pieces`, { recursive: true });
  for (const p of plan.rooms) writeFileSync(`${dossier}/pieces/${net(`${l.nom} ${p.name}`)}.svg`, fiche(chef, plan, r, p.id));
}
