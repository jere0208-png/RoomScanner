// ESSAI SEULEMENT, jamais fusionné : les logements du banc, en JSON pour l'app.
import { LOGEMENTS, planDuBanc } from '../placement-elec/logements';
console.log(JSON.stringify(LOGEMENTS.map((l) => ({ nom: l.nom, plan: planDuBanc(l) }))));
