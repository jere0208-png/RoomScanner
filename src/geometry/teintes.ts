/**
 * LES TEINTES DES MEUBLES, leurs tons, et les encres des cadres.
 *
 * Chaque teinte d'une matière est un appel de dessin dans la pièce : un article
 * neuf prend d'abord dans celles qui servent déjà. Aucune dépendance : les
 * modèles s'appellent entre eux, et tous lisent cette table dès leur chargement.
 */
/** La palette de la mise en ambiance, en vraies matières. */
export const TEINTES = {
  /*
    LE MEUBLE NE SE CONFOND PLUS AVEC LE PARQUET — images de référence du
    patron (30/12/2026) : le chêne des meubles était celui du sol, le lin du
    canapé celui du tapis, et la pièce sortait beige sur beige. Le chêne des
    meubles s'éclaircit, un noyer franc le relève, et trois tissus portent la
    couleur : un bleu ardoise, une terre cuite, un écru. Rien de plus.
  */
  chene: '#E2CFB2',
  noyer: '#71503A',
  noyerClair: '#8E6547',
  ardoiseBleue: '#6F8190',
  terreCuite: '#B08069',
  ecru: '#ECE5D8',
  quartz: '#EDEAE3',
  inoxBrosse: '#B9BDBF',
  grisAppareil: '#A3A7AA',
  receveur: '#8C8E8D',
  laineGrise: '#8D877E',
  linge: '#F4F1EB',
  lin: '#CBC1B0',
  lin2: '#DAD1C2',
  beige: '#E2D6C4',
  laque: '#F1F0EC',
  /** Un inox brossé, assez soutenu pour se lire sur un chêne clair comme sur un verre noir. */
  inox: '#8E9396',
  chrome: '#E2E5E8',
  noir: '#2C2D30',
  anthracite: '#4A4D52',
  ceramique: '#F7F7F4',
  /** Un verre clair, vert d'eau : sa tranche polie est la même teinte, plus sombre (voir `vitre`, modeles3d). */
  verre: '#D0E4DD',
  /** Une vitre vue du dehors, sur la maquette : claire, sans le bleu qui faisait dessin animé. */
  vitreClaire: '#EEF2F3',
  /** Le jour dépoli d'une porte d'entrée, un hublot de garage : posé sur un panneau plein, il ne laisse rien voir derrière. */
  depoli: '#BFD0D6',
  /** Le bleu du dehors, quand la scène ne donne pas le sien. */
  ciel: '#BFE3F4',
  hublot: '#3A4650',
  ecran: '#15171B',
  terre: '#BA7150',
  terreau: '#4A3A2E',
  pierre: '#E6E2DB',
  ardoise: '#5A5E63',
  sauge: '#A3AE9B',
  argile: '#CDA58E',
  bleu: '#8E9FAC',
  /** Trois verts, un seul appel de dessin : le deuxième est le premier à l'ombre, le troisième au soleil (voir `tonDe`). */
  vert: ['#4F7B47', '#4F7B47*0.71', '#4F7B47*1.55'],
  livres: ['#ECE5D6', '#8FA08C', '#64788A', '#DCCBA8', '#A8674F'],
} as const;

/**
 * UN TON D'UNE TEINTE DÉJÀ LÀ. Chaque teinte de plus est un appel de dessin de
 * plus dans la pièce ; la même teinte, plus sombre, n'en est pas un : elle part
 * dans le groupe de la première, et le sommet porte sa part de jour. `k` est le
 * rapport des clartés vues (0,8 : un cinquième plus sombre) ; le jour se
 * multiplie en lumière, d'où l'exposant.
 */
export const tonDe = (teinte: string, k: number): string => {
  const [hex, jour] = teinte.split('*');
  return `${hex}*${(Number(jour ?? 1) * Math.pow(k, 2.2)).toFixed(3)}`;
};

/**
 * LES ENCRES DES CADRES : les papiers des livres et le blanc d'une page, chacun
 * avec ses tons, et un ocre. Un mur de six cadres n'ajoute qu'une teinte à une
 * pièce où il y a des livres.
 */
export const ENCRE = {
  papier: TEINTES.livres[0],
  blanc: TEINTES.linge,
  terre: TEINTES.livres[4],
  argile: tonDe(TEINTES.livres[4], 1.12),
  /** La seule encre à elle : sans ce jaune, le soleil et les aplats s'éteignaient. */
  ocre: '#D9A55B',
  bleu: tonDe(TEINTES.livres[2], 1.34),
  sauge: tonDe(TEINTES.livres[1], 1.12),
  sapin: tonDe(TEINTES.livres[1], 0.68),
  gris: tonDe(TEINTES.livres[0], 0.74),
  ardoise: TEINTES.livres[2],
  noir: tonDe(TEINTES.livres[2], 0.58),
} as const;
