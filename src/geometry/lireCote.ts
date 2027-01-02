/**
 * UNE COTE, LUE COMME ON LA LIT SUR UN CHANTIER.
 *
 * « 3,20 », « 3.20 », « 3,20 m », « 320 », « 320 cm », « 3200 mm »,
 * « 3m20 », « 3 m 20 », « 0,83 ». L'unité écrite est prise au mot ; sans
 * unité, un nombre décimal est en mètres, un entier peut être en mètres, en
 * centimètres ou en millimètres : à qui la demande de trancher.
 */
export function lireCote(texte: string): { valeur: number; unite: 'm' | 'cm' | 'mm' | null; decimal: boolean } | null {
  const t = texte
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[≈~]/g, '')
    .trim();
  /*
    « 3m20 », « 3 m 20 » : des mètres, puis leur fraction. Et « 3m405 » —
    revue « Nadia » : le laser donne le millimètre, et la cote recopiée
    telle quelle était refusée. Ce qui suit le « m » se lit comme des
    décimales : « 3m2 » 3,20, « 3m05 » 3,05, « 3m405 » 3,405.
  */
  const mEtCm = /^(\d+)\s*m\s*(\d{1,3})(?:\s*cm)?$/.exec(t);
  if (mEtCm) {
    return { valeur: Number(`${mEtCm[1]}.${mEtCm[2]}`), unite: 'm', decimal: true };
  }
  const m = /^(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\.?$/.exec(t.replace(/(\d) (\d{3})\b/, '$1$2'));
  if (!m) return null;
  const decimal = /[.,]/.test(m[1]);
  const valeur = Number(m[1].replace(',', '.'));
  if (!Number.isFinite(valeur) || valeur <= 0) return null;
  return { valeur, unite: (m[2] as 'm' | 'cm' | 'mm' | undefined) ?? null, decimal };
}
