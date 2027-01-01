/**
 * LE NOM QUE L'APP DONNE À UN PLAN — planche acceptée par le patron
 * (31/12/2026). « T3 · 31/12 » étonnait deux lecteurs neufs sur deux : la date
 * s'écrit maintenant en lettres, « T3 du 31 déc. ».
 *
 * Les plans d'avant ne sont PAS renommés sur le disque : leur nom se lit
 * seulement autrement à l'écran, le temps que quelqu'un leur en donne un.
 */
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** « 31 déc. », « 1er janv. ». */
export const jourEnLettres = (jour: number, mois: number): string => `${jour === 1 ? '1er' : jour} ${MOIS[mois]}`;

/** Les trois formes d'avant : « T3 · 31/12 », « Scan 31/12 · 21h31 », « Plan 2 du 31/12/2026 ». */
const D_AVANT = [/^(.{1,10}) · (\d\d)\/(\d\d)$/, /^(Scan) (\d\d)\/(\d\d) · \d\dh\d\d$/, /^(Plan(?: \d+)?) du (\d\d)\/(\d\d)\/\d{4}$/];

/** Ce qu'on lit d'un nom : celui de l'app, à l'ancienne forme, prend la date en lettres ; tout autre reste tel quel. */
export function nomEnClair(nom: string): string {
  for (const forme of D_AVANT) {
    const m = forme.exec(nom.trim());
    const [jour, mois] = m ? [Number(m[2]), Number(m[3])] : [0, 0];
    if (m && jour >= 1 && jour <= 31 && mois >= 1 && mois <= 12) return `${m[1]} du ${jourEnLettres(jour, mois - 1)}`;
  }
  return nom;
}

const DE_L_APP = new RegExp(`^(.{1,10}) du ((?:1er|\\d{1,2}) (?:${MOIS.join('|').replace(/\./g, '\\.')}))$`);

/** Un nom que personne n'a choisi : ce qu'il dit du logement et son jour ; `null` pour tout autre. */
export function nomDonneParLApp(nom: string): { quoi: string; jour: string } | null {
  const m = DE_L_APP.exec(nomEnClair(nom).trim());
  return m ? { quoi: m[1], jour: m[2] } : null;
}
