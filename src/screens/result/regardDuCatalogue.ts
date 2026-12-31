/**
 * CE QUE LE CATALOGUE REGARDE, ET QUAND IL TRAVAILLE.
 *
 * Demande du patron : la fluidité passe avant tout. Une vignette en vraie 3D
 * coûte une vingtaine de millisecondes, plusieurs fois plus sur le téléphone :
 * fabriquée pendant que la liste glisse, elle mange des images.
 *
 * Elles se font donc HORS DU GESTE : une à la fois, juste après une image, la
 * plus proche d'abord, en avance dans le sens où l'on défilait. Rien tant que
 * la liste file ou que le doigt la tient ; au pas de la lecture, seules celles
 * qui arrivent à l'écran. Au repos, le reste du catalogue se prépare, et chaque
 * vignette est gardée (`vignette3d`) : le défilement suivant ne coûte rien.
 *
 * Les familles disent où elles sont (`cadres`), le défilement dit ce qu'on
 * regarde : le reste est une règle de trois sur les rangées, sans mesurer
 * chaque tuile.
 */
export interface Place {
  famille: string;
  rang: number;
  rangs: number;
}
type Attente = Place & { fabriquer: () => void; montrer: () => void };

/** Ce qu'on prépare de part et d'autre de ce qui se voit (points). */
const AVANCE = 420;
/** Au-delà, la liste file (points par milliseconde) : on ne fabrique rien. */
const RAPIDE = 0.45;
/** Sans mouvement depuis ce temps, la liste est au repos (ms). */
const REPOS = 140;
/** Loin de l'écran, les vignettes prêtes se montrent par paquets : un seul rendu pour tous. */
const PAR_PAQUET = 12;
/** Entre deux vignettes, quand la liste avance au pas de la lecture (ms). */
const AU_PAS = 90;

const apresUneImage = (cb: () => void) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(cb, 0));
  else setTimeout(cb, 16);
};

export class RegardDuCatalogue {
  haut = 0;
  hauteur = 380;
  /** La hauteur de tout ce qui est monté. */
  contenu = 0;
  cadres = new Map<string, { y: number; h: number }>();
  attentifs = new Set<() => void>();
  private attentes = new Set<Attente>();
  /** Fabriquées, pas encore montrées : elles sont loin. */
  private pretes = new Set<Attente>();
  private enRoute = false;
  private bougeA = 0;
  private vitesse = 0;
  private sens: 1 | -1 = 1;
  private doigt = false;
  private rappel: ReturnType<typeof setTimeout> | null = null;

  /** De combien de points la rangée est loin de l'écran ; zéro si elle s'y voit. Nul tant qu'on ne sait pas où elle est. */
  private distance(p: Place): { points: number; devant: boolean } | null {
    const c = this.cadres.get(p.famille);
    if (!c) return null;
    const y = c.y + (c.h * p.rang) / p.rangs;
    const bas = y + c.h / p.rangs;
    if (bas < this.haut) return { points: this.haut - bas, devant: this.sens < 0 };
    if (y > this.haut + this.hauteur) return { points: y - this.haut - this.hauteur, devant: this.sens > 0 };
    return { points: 0, devant: true };
  }

  proche(p: Place): boolean {
    const d = this.distance(p);
    return d !== null && d.points < AVANCE;
  }

  /** Une famille a pris sa place, la fenêtre a changé de taille. */
  previent() {
    for (const f of [...this.attentifs]) f();
  }

  /** La liste est en haut `y` : on retient son allure et son sens. */
  glisse(y: number) {
    const t = Date.now();
    const dt = t - this.bougeA;
    const dy = y - this.haut;
    if (dy !== 0) this.sens = dy > 0 ? 1 : -1;
    this.vitesse = dt > 0 && dt < REPOS ? Math.abs(dy) / dt : 0;
    this.bougeA = t;
    this.haut = y;
    if (!this.file()) return this.previent();
    // La liste file : même les symboles attendent qu'elle ralentisse.
    if (this.rappel) clearTimeout(this.rappel);
    this.rappel = setTimeout(() => this.previent(), REPOS);
  }

  /**
   * Faut-il attendre pour monter la suite de la liste ? Oui tant qu'elle bouge,
   * sauf si l'on arrive au bout de ce qui est déjà là.
   */
  occupe(): boolean {
    return Date.now() - this.bougeA < REPOS && this.contenu - this.haut - this.hauteur > 2 * this.hauteur;
  }

  /** La liste file-t-elle ? Alors on ne monte ni ne fabrique rien. */
  file(): boolean {
    return this.vitesse > RAPIDE && Date.now() - this.bougeA < REPOS;
  }

  /** Le doigt se pose ou se lève : tant qu'il tient la liste, elle lui répond d'abord. */
  tient(oui: boolean) {
    this.doigt = oui;
    this.bougeA = Date.now();
  }

  enHaut() {
    this.haut = 0;
    this.sens = 1;
    this.vitesse = 0;
  }

  /** Une vignette attend son tour ; rend de quoi l'en retirer. */
  attendre(place: Place, fabriquer: () => void, montrer: () => void): () => void {
    const a = { ...place, fabriquer, montrer };
    this.attentes.add(a);
    this.lancer();
    return () => {
      this.attentes.delete(a);
      this.pretes.delete(a);
    };
  }

  private lancer() {
    if (this.enRoute) return;
    this.enRoute = true;
    apresUneImage(this.tour);
  }

  private tour = () => {
    if (this.attentes.size === 0) {
      this.enRoute = false;
      return;
    }
    const calme = Date.now() - this.bougeA;
    if (this.file() || (this.doigt && calme < REPOS)) {
      setTimeout(this.tour, REPOS - calme + 1);
      return;
    }
    const prochaine = this.choisir();
    // Au pas de la lecture, on ne prend de l'avance que sur ce qui arrive.
    if (calme < REPOS && (prochaine.points > AVANCE || !prochaine.devant)) {
      setTimeout(this.tour, AU_PAS);
      return;
    }
    this.attentes.delete(prochaine.a);
    prochaine.a.fabriquer();
    if (prochaine.points === 0) prochaine.a.montrer();
    else this.pretes.add(prochaine.a);
    // Même quand la dernière faite se voyait : sinon les autres restaient cachées.
    const toutes = this.pretes.size >= PAR_PAQUET || this.attentes.size === 0;
    for (const a of [...this.pretes]) {
      if (!toutes && this.distance(a)?.points !== 0) continue;
      this.pretes.delete(a);
      a.montrer();
    }
    if (calme < REPOS) setTimeout(this.tour, AU_PAS);
    else apresUneImage(this.tour);
  };

  /** Ce qui se voit, puis ce qui vient, puis ce qu'on a dépassé. */
  private choisir() {
    let mieux: { a: Attente; points: number; devant: boolean; rang: number } | null = null;
    for (const a of this.attentes) {
      const d = this.distance(a) ?? { points: a.rang * 100, devant: true };
      const rang = d.points * (d.devant ? 1 : 2.5);
      if (!mieux || rang < mieux.rang) mieux = { a, ...d, rang };
    }
    return mieux!;
  }
}
