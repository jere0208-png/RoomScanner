/*
  LE JOUR DE LA VISITE, CUIT UNE FOIS — relevé du patron (30/12/2026) : « la
  visite n'est pas aussi réaliste que sur le modèle 3D ». Murs, sols et plafonds
  y étaient des aplats : aucune ombre, aucun dégradé.

  Le plafond bouche le ciel de la maquette : dedans, le jour entre par les
  baies, rebondit sur les murs, et s'éteint dans les angles, sous les meubles,
  derrière une colonne de four. Tout cela ne dépend pas de l'œil : on le calcule
  UNE fois, à l'ouverture, sur la file du chantier, et la carte graphique n'a
  plus qu'une image à lire. Marcher ne coûte rien de plus — moins, même : les
  murs n'ont plus de lampe à calculer.

  1. Tout ce qui est posé (murs, sols, plafonds, vrais meubles) se range dans
     une grille de petits cubes de cinq centimètres.
  2. Chaque face reçoit sa part d'une grande image : un point tous les douze
     centimètres. Un même endroit donne toujours la même valeur : deux pans
     d'un mur se raccordent sans couture.
  3. De chaque point, on regarde les baies (le jour direct, avec les ombres des
     meubles), puis la pièce autour (les creux, et ce que les murs renvoient).
  4. Les meubles lisent le même jour, sur une grille lâche, sommet par sommet.

  DU C, ET RIEN D'AUTRE : ni iOS, ni bibliothèque. Le même fichier se compile et
  s'éprouve sur n'importe quelle machine (voir `__tests__/jourvisite.test.ts`), et
  le banc web montre ses vrais nombres. L'appel est dans `RoomScanVisite.swift`.
*/
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#define PAS_IMAGE 0.125f   /* un point de jour tous les douze centimètres et demi */
#define LARGE_IMAGE 512
#define COTE_MAX 120       /* points au plus sur un côté de face : au-delà, ils s'écartent */
#define FINESSE 3          /* un sol, un mur au soleil se peignent trois fois plus fin : la flaque a un bord */
#define RAYONS 64
#define PAS_LACHE 0.30f    /* la grille lâche des meubles */
#define PAS_REBOND 0.25f
#define PORTEE 9.0f
#define NOMBRES_BAIE 8
#define NOMBRES_FOYER 12
#define FINESSE_LAMPE 2    /* un mur se peint deux fois plus fin quand des lampes l'éclairent */

/*
  LA PIÈCE A DE LA PROFONDEUR (01/01/2027, « un vrai rendu pour se projeter »). Un fond de lumière
  égal partout, et un blanc atteint trop tôt : murs et plafonds ne faisaient qu'une feuille. Le jour
  vient d'abord des baies et de ce que la pièce renvoie ; le fond ne fait que déboucher les ombres.
*/
#define FOND 0.14f         /* le jour de fond */
#define FOND_CLOS 0.30f    /* ce qu'il gagne dans une pièce sans fenêtre : l'œil s'y fait, elle ne noircit pas */
#define SANS_JOUR 0.03f     /* le renvoi sous lequel une pièce est dite sans jour */
#define DIRECT 2.8f        /* le jour des baies */
#define SOL_DEHORS 0.70f   /* le sol du dehors, à côté du ciel : c'est lui qui éclaire le plafond près des baies */
#define RENVOI 1.2f        /* ce que la pièce renvoie */
#define SOLEIL 0.85f
#define REBOND_SOLEIL 0.80f /* ce que la tache de soleil renvoie autour d'elle */
/* La courbe : à `QUART` des points, du plus sombre au plus clair, un blanc est blanc (voir `exposer`). */
#define QUART 0.72f
#define PENTE 2.3f
#define COURBE 1.4f        /* au-dessus de 1, les ombres se creusent sans toucher aux blancs */
#define CREUX_VU 0.45f     /* l'assombrissement d'un angle, du pied d'un meuble */
#define CREUX_PLAFOND 0.10f /* un plafond moins : au-dessus d'une hotte, d'une armoire, ce serait de la suie */
#define CREUX_LAQUE 0.4f   /* une porte blanche, une vasque n'en prennent que cette part : elles restent blanches */
#define MODELE 1.2f        /* un meuble se creuse un peu plus qu'un mur : un dessus, un devant, un côté */
#define MODELE_LAQUE 0.6f /* le blanc d'une porte, d'une façade laquée : il reste blanc à côté d'un mur à l'ombre */
#define REBOND_COLORE 0.8f /* un parquet réchauffe le bas des murs, un mur vert verdit son voisin */
#define OMBRE_CHAUDE 0.07f /* l'ombre d'une pièce tire au chaud, jamais au gris */
/* L'or d'une lampe : ce qu'elle retire de vert et de bleu (les mêmes parts dans `jourDesSommets`). */
#define OR_VERT 0.14f
#define OR_BLEU 0.34f
#define OR_AU_PLUS 0.5f    /* dans un coin d'ombre, la lampe seule : doré, pas jaune */
#define CLOISON 0.35f      /* l'intérieur d'une cloison, dans la fente d'un angle (voir `jour_finir`) */
/* Un lux de lampe, dans la même unité. Les lampes s'ajoutent au jour (voir `melanger`). */
#define LAMPE 0.0024f
/* Dans une pièce allumée, le jour laisse de la place aux lampes (voir `melanger`) : un rien plus bas, plus creusé. */
#define PLACE_AUX_LAMPES 0.04f       /* un mur blanc : il doit rester blanc */
#define PLACE_SUR_LES_TEINTES 0.38f  /* un sol, un plateau : là se lisent les flaques */
#define CREUSE 0.25f
#define RENVOI_LAMPE 0.9f  /* moins que le jour (`RENVOI`) : une flaque garde un bord, la pièce ne se remplit pas */
#define PIECE_ALLUMEE 0.012f /* ce qu'une pièce renvoie de ses lampes, quand on la dit allumée */
#define CRETE_SOL 1.24f    /* un sol, un plateau ne sont pas blancs : sous une lampe, ils ont de la marge */
#define CRETE_MEUBLE 1.45f
#define CRETE 1.10f        /* le plus clair qu'une lampe rende une surface : sa teinte, et dix pour cent */
/* Sous une lampe, un plateau a une flaque : le fort monte plus vite que le faible. */
#define FLAQUE 0.30f
/*
  LE SOIR SE LIT D'UN COUP D'ŒIL (02/01/2027, `jour_soir`). Les lampes s'ajoutaient au plein jour : allumées
  ou non, c'était la même image. Le soir, le jour n'est plus qu'un reste bleuté, qui garde les creux et
  laisse lisible une pièce sans lampe ; tout le reste vient des lampes, et l'œil, fait à la pénombre, les voit
  plus fortes. Rien ne se calcule de plus : c'est la même cuisson, sans le soleil.
*/
#define NUIT_BAS 0.050f
#define NUIT_HAUT 0.085f
#define NUIT_LAMPE 8.5f    /* ce que l'œil gagne, à la place des 2,3 du jour (voir `melanger`) */
#define NUIT_ROUGE 0.92f   /* le reste de jour est bleu : ce qu'il a de rouge, de bleu, pour un de vert */
#define NUIT_BLEU 1.14f
#define NUIT_DORE 1.60f   /* sans jour à côté, une lampe se voit plus dorée */
#define NUIT_CLOISON 0.010f /* la fente d'un angle, le soir : ni fil noir, ni fil clair (voir `CLOISON`) */
/* L'ombre des meubles au sol : le trait sombre au contact (m, force), et le voile sous un plateau. */
#define CONTACT 0.11f
#define FORCE_CONTACT 0.40f
#define OMBRE_PEINTE 0.55f   /* l'ombre que la visite peint déjà sous un meuble (`RENDU.ombre`, RoomScanVisite.swift) */
/*
  L'ANGLE DU PLAFOND. Un blanc contre un blanc : dans une pièce claire, le mur et le
  plafond ne faisaient qu'une nappe. En vrai, le creux de l'angle reçoit moins. Un
  point tous les douze centimètres ne le voit pas : on le lui dit, des deux côtés.
*/
#define PRES_DE_L_ANGLE 0.08f
#define FORCE_ANGLE 0.13f
#define PORTEE_VOILE 1.0f
#define FORCE_VOILE 1.1f
/* Sous cette part de ciel, un mur ou un plafond est caché par un meuble. */
#define CACHE 0.42f
#define LUX_NEGLIGEABLE 0.6f
/* L'image va au-delà du blanc : une flaque de soleil est plus claire que la teinte du sol. */
#define MARGE 1.25f

typedef struct { float x, y, z; } P3;
static inline P3 plus(P3 a, P3 b, float k) { P3 r = {a.x + b.x * k, a.y + b.y * k, a.z + b.z * k}; return r; }
static inline P3 moins(P3 a, P3 b) { P3 r = {a.x - b.x, a.y - b.y, a.z - b.z}; return r; }
static inline float scal(P3 a, P3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline P3 croix(P3 a, P3 b) { P3 r = {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; return r; }
static inline float norme(P3 a) { return sqrtf(scal(a, a)); }

/* Une face, et sa place dans l'image. */
typedef struct {
  P3 n, u, v, o;
  float pu, pv;      /* l'écart réel entre deux points */
  int nu, nv, x, y;  /* sa taille et son coin, en points d'image */
  int premier;       /* le rang de son premier point */
  int fin;           /* combien de points d'image par point de jour (les sols : `FINESSE`) */
  float *flaque;     /* le soleil, à cette finesse */
  float *lampe;      /* les lampes, à cette finesse, et leur part dorée ; -1 : point caché */
  float *dore;
  float *poids;      /* sols : l'ombre des meubles qui s'y posent, de 0 à 1 (voir `poidsDesMeubles`) */
  float u1, v1;
} Face;

typedef struct {
  /* la grille */
  float h, pasL;
  P3 o;
  int nx, ny, nz;
  uint8_t *plein;    /* 1 : bâti, 2 : meuble, 4 : air où l'on circule, 8 : le trou d'une baie */
  uint8_t *garni;    /* vu de dessus : un meuble est assez près pour peser sur ce bout de sol */
  float *peinte;     /* vu de dessus : l'ombre déjà peinte sous les meubles (code 9), de 0 à 1 */
  uint8_t *clair;    /* ce que le cube renvoie de lumière, 0 à 255 */
  uint8_t *teinte;   /* et de quelle couleur : sa part de rouge, sa part de bleu (voir `rangerLaTeinte`) */
  /* les baies */
  float *baies; int nBaies;
  /* les foyers des luminaires (voir `foyersDeLaScene`) : place, sens, force, bords, partout, rayon, chaleur */
  float *foyers; int nFoyers;
  /* les faces et leurs points */
  Face *faces; int nFaces;
  int nTriM, nTriS;
  int *faceDe;       /* la face de chaque triangle : bâti, puis sols */
  int largeur, hauteur;
  int nPts;          /* points des faces, puis nœuds de la grille lâche */
  int nPtsFaces;
  P3 *pos, *nor;
  uint8_t *bon;
  uint8_t *angle;    /* ce point borde l'angle d'un mur et du plafond */
  float *rouge, *bleu; /* par point : ce que la pièce lui renvoie de rouge, de bleu, en plus ou en moins d'un blanc */
  float *ombre;      /* par point : le creux où il est, 0 à l'air libre */
  float *direct, *total, *plat; /* plat : la tache de soleil */
  P3 soleil;
  /* le renvoi */
  int rx, ry, rz;
  float *rSomme; int *rCompte;
  float *rLampe, *rDore; /* ce que les lampes y posent */
  float *lampe, *dore;   /* par point de jour : direct, puis avec ce que la pièce renvoie */
  float *rendu;          /* ce que la pièce renvoie des lampes, seul : dit si elle est allumée */
  /* le dessus des meubles : la flaque d'une lampe s'y lit sommet par sommet */
  int nDessus;
  P3 *dPos, *dNor;
  float *dLampe, *dDore; /* -1 : sommet caché, il lit la grille lâche */
  float moyen;
  float pas;         /* l'écart de deux points de jour : `PAS_IMAGE`, plus large dans une grande maison */
  float pose;        /* l'exposition : voir `exposer` */
  int soir;          /* voir `jour_soir` */
  /* la grille lâche */
  int lx, ly, lz;
  int *noeud;        /* le rang du point de chaque nœud et de chaque sens, ou −1 */
  P3 rayons[RAYONS];
} Jour;

static inline int caseDe(const Jour *j, P3 p, int *x, int *y, int *z) {
  *x = (int)floorf((p.x - j->o.x) / j->h);
  *y = (int)floorf((p.y - j->o.y) / j->h);
  *z = (int)floorf((p.z - j->o.z) / j->h);
  return *x >= 0 && *y >= 0 && *z >= 0 && *x < j->nx && *y < j->ny && *z < j->nz;
}
static inline size_t rang(const Jour *j, int x, int y, int z) { return ((size_t)z * j->ny + y) * j->nx + x; }

/*
  CE QU'UN MUR RENVOIE A SA COULEUR : un parquet réchauffe le bas des murs, un mur vert
  verdit son voisin. Un octet par cube : la part de rouge et la part de bleu, sur quinze
  pas ; sept vaut un blanc.
*/
static uint8_t rangerLaTeinte(float r, float v, float b, float *clair) {
  r = powf(fmaxf(0, r), 2.2f); v = powf(fmaxf(0, v), 2.2f); b = powf(fmaxf(0, b), 2.2f);
  float l = *clair = 0.3f * r + 0.6f * v + 0.1f * b;
  if (l < 1e-3f) return 0x77;
  int pr = (int)(r / l * 7 + 0.5f), pb = (int)(b / l * 7 + 0.5f);
  return (uint8_t)((pr > 15 ? 15 : pr) << 4 | (pb > 15 ? 15 : pb));
}

/*
  UN TUBE N'ARRÊTE PAS UNE LAMPE. Une barre de chrome de deux centimètres remplit un cube de cinq : l'ombre d'un
  rail de douche faisait une guirlande de pâtés sur la faïence. Une vraie ampoule est plus large que lui, son
  ombre se fond : ce qui est de métal et mince ne porte pas la marque `FRANC`, seule lue par les lampes.
*/
#define FRANC 16
#define MINCE 0.03f
static int estMince(P3 a, P3 b, P3 c) {
  P3 ab = moins(b, a), ac = moins(c, a), bc = moins(c, b);
  float L = fmaxf(norme(ab), fmaxf(norme(ac), norme(bc)));
  return L < 1e-6f || norme(croix(ab, ac)) / L < MINCE;
}

/* Un carreau émaillé luit : sa face porte 2 de plus dans son rouge (`LUISANT`, visite3d.ts). */
static inline float sansLustre(float r) { return r >= 2 ? r - 2 : r; }

static void poserTriangle(Jour *j, P3 a, P3 b, P3 c, uint8_t quoi, float clair, uint8_t teinte) {
  P3 ab = moins(b, a), ac = moins(c, a), bc = moins(c, b);
  float L = fmaxf(norme(ab), fmaxf(norme(ac), norme(bc)));
  if (!(L < 200)) return;
  int n = (int)ceilf(L / (j->h * 0.7f));
  if (n < 1) n = 1;
  uint8_t k = (uint8_t)(fminf(1, fmaxf(0, clair)) * 255);
  for (int s = 0; s <= n; s++) for (int t = 0; t <= n - s; t++) {
    P3 p = plus(plus(a, ab, (float)s / n), ac, (float)t / n);
    int x, y, z;
    if (!caseDe(j, p, &x, &y, &z)) continue;
    size_t r = rang(j, x, y, z);
    j->plein[r] |= quoi;
    j->clair[r] = k;
    j->teinte[r] = teinte;
  }
}

/* Marche de cube en cube jusqu'au premier plein. Rend la distance, ou `max` si rien n'arrête. */
static float marcher(const Jour *j, P3 p, P3 d, float max, uint8_t arrete, size_t *touche) {
  int x, y, z;
  *touche = SIZE_MAX;
  if (!caseDe(j, p, &x, &y, &z)) return max;
  const float h = j->h;
  int sx = d.x > 0 ? 1 : -1, sy = d.y > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
  float ix = 1 / fmaxf(1e-6f, fabsf(d.x)), iy = 1 / fmaxf(1e-6f, fabsf(d.y)), iz = 1 / fmaxf(1e-6f, fabsf(d.z));
  /* Jamais négatif : un point posé juste entre deux cubes tombait, d'un arrondi, « derrière » lui-même. */
  float fx = fmaxf(0, p.x - j->o.x - x * h), fy = fmaxf(0, p.y - j->o.y - y * h), fz = fmaxf(0, p.z - j->o.z - z * h);
  float tx = (sx > 0 ? h - fx : fx) * ix, ty = (sy > 0 ? h - fy : fy) * iy, tz = (sz > 0 ? h - fz : fz) * iz;
  float dx = h * ix, dy = h * iy, dz = h * iz, t = 0;
  long r = (long)rang(j, x, y, z);
  long px = sx, py = (long)sy * j->nx, pz = (long)sz * j->nx * j->ny;
  for (;;) {
    if (j->plein[r] & arrete) { *touche = (size_t)r; return t; }
    if (tx < ty && tx < tz) { t = tx; tx += dx; x += sx; r += px; if (x < 0 || x >= j->nx) return max; }
    else if (ty < tz) { t = ty; ty += dy; y += sy; r += py; if (y < 0 || y >= j->ny) return max; }
    else { t = tz; tz += dz; z += sz; r += pz; if (z < 0 || z >= j->nz) return max; }
    if (t >= max) return max;
  }
}

static inline int air(const Jour *j, P3 p) {
  int x, y, z;
  return caseDe(j, p, &x, &y, &z) && (j->plein[rang(j, x, y, z)] & 4);
}

/* Le tableau d'une baie, dans l'épaisseur du mur, et le cadre qu'il porte : la lumière les rase tous. Rend la baie, à partir d'un. */
static int dansLeTableau(const Jour *j, P3 p) {
  for (int b = 0; b < j->nBaies; b++) {
    const float *w = j->baies + b * NOMBRES_BAIE;
    float dx = p.x - w[0], dz = p.z - w[2], demi = fmaxf(0.05f, sqrtf(w[3] * w[3] + w[4] * w[4])), fond = dx * w[6] + dz * w[7];
    if (fond > -0.6f && fond < 0.1f && fabsf(p.y - w[1]) < fabsf(w[5]) + 0.12f && fabsf(dx * w[3] + dz * w[4]) / demi < demi + 0.12f) return b + 1;
  }
  return 0;
}

/* L'air où l'on circule, de proche en proche : l'intérieur d'un mur ou d'un meuble n'en est pas. */
static void remplirDAir(Jour *j, const float *sols, int nSols) {
  size_t total = (size_t)j->nx * j->ny * j->nz;
  uint32_t *pile = malloc(total * sizeof(uint32_t));
  if (!pile) return;
  size_t n = 0;
  /* On ne sort pas par les fenêtres : la façade ne se voit pas d'ici, et fausserait la pose. */
  for (int b = 0; b < j->nBaies; b++) {
    const float *w = j->baies + b * NOMBRES_BAIE;
    float demi = sqrtf(w[3] * w[3] + w[4] * w[4]), pas = j->h * 0.4f;
    if (demi < 0.05f || demi > 20 || w[5] > 10) continue;
    for (float a = -demi - 0.1f; a <= demi + 0.1f; a += pas) for (float y = -w[5] - 0.1f; y <= w[5] + 0.1f; y += pas) for (int e = 0; e < 2; e++) {
      P3 p = {w[0] + w[3] / demi * a - w[6] * e * j->h * 0.7f, w[1] + y, w[2] + w[4] / demi * a - w[7] * e * j->h * 0.7f};
      int x, yy, z;
      if (caseDe(j, p, &x, &yy, &z)) j->plein[rang(j, x, yy, z)] |= 8;
    }
  }
  for (int i = 0; i + 6 <= nSols;) {
    int t = (int)sols[i + 5];
    i += 6;
    if (t <= 0 || i + t * 9 > nSols) break;
    for (int k = 0; k < t; k++, i += 9) {
      /* Un point au-dessus de chaque triangle de sol, assez haut pour passer les meubles. */
      P3 c = {(sols[i] + sols[i + 3] + sols[i + 6]) / 3, sols[i + 1], (sols[i + 2] + sols[i + 5] + sols[i + 8]) / 3};
      for (float y = 0.3f; y < 2.3f; y += 0.3f) {
        int x, yy, z;
        P3 p = {c.x, c.y + y, c.z};
        if (!caseDe(j, p, &x, &yy, &z)) continue;
        size_t r = rang(j, x, yy, z);
        if (!j->plein[r]) { j->plein[r] = 4; pile[n++] = (uint32_t)r; }
      }
    }
  }
  const long pas[6] = {1, -1, j->nx, -j->nx, (long)j->nx * j->ny, -(long)j->nx * j->ny};
  while (n > 0) {
    long r = pile[--n];
    int x = (int)(r % j->nx), y = (int)((r / j->nx) % j->ny), z = (int)(r / ((long)j->nx * j->ny));
    for (int k = 0; k < 6; k++) {
      if ((k == 0 && x + 1 >= j->nx) || (k == 1 && x == 0) || (k == 2 && y + 1 >= j->ny) || (k == 3 && y == 0) || (k == 4 && z + 1 >= j->nz) || (k == 5 && z == 0)) continue;
      long q = r + pas[k];
      if (j->plein[q]) continue;
      j->plein[q] = 4;
      pile[n++] = (uint32_t)q;
    }
  }
  free(pile);
}

static P3 pt(const float *v) { P3 p = {v[0], v[1], v[2]}; return p; }
static int fini(const float *v, int n) { for (int i = 0; i < n; i++) if (!isfinite(v[i])) return 0; return 1; }

/* Les triangles qui se suivent dans un même plan, et se touchent, font une seule face. */
static void rangerEnFaces(Jour *j, P3 (*tris)[3], int n) {
  j->faces = calloc(n > 0 ? n : 1, sizeof(Face));
  j->faceDe = malloc((n > 0 ? n : 1) * sizeof(int));
  int debut = 0;
  float u0 = 0, v0 = 0;
  for (int t = 0; t < n; t++) {
    P3 *q = tris[t];
    P3 nr = croix(moins(q[1], q[0]), moins(q[2], q[0]));
    float l = norme(nr);
    if (l > 1e-9f) { nr.x /= l; nr.y /= l; nr.z /= l; } else { nr.x = 0; nr.y = 1; nr.z = 0; }
    Face *f = j->nFaces > 0 ? &j->faces[j->nFaces - 1] : NULL;
    int suite = 0;
    if (f && t != j->nTriM && scal(f->n, nr) > 0.999f && fabsf(scal(moins(q[0], f->o), nr)) < 0.003f) {
      for (int k = debut; k < t && !suite; k++) for (int a = 0; a < 3 && !suite; a++) for (int b = 0; b < 3; b++)
        if (norme(moins(tris[k][a], q[b])) < 0.002f) { suite = 1; break; }
    }
    if (!suite) {
      f = &j->faces[j->nFaces++];
      debut = t;
      f->n = nr; f->o = q[0];
      if (fabsf(nr.y) > 0.9f) { P3 u = {1, 0, 0}, v = {0, 0, 1}; f->u = u; f->v = v; }
      else { P3 haut = {0, 1, 0}; P3 u = croix(haut, nr); float m = norme(u); u.x /= m; u.y /= m; u.z /= m; f->u = u; f->v = croix(nr, u); }
      f->pu = f->pv = 0; f->u1 = f->v1 = 0;
      u0 = v0 = 0;
    }
    for (int a = 0; a < 3; a++) {
      P3 d = moins(q[a], f->o);
      float u = scal(d, f->u), v = scal(d, f->v);
      /* Pendant le rangement : pu, pv tiennent le coin bas. */
      if (u < u0) u0 = u;
      if (v < v0) v0 = v;
      if (u > f->u1) f->u1 = u;
      if (v > f->v1) f->v1 = v;
    }
    f->pu = u0; f->pv = v0;
    j->faceDe[t] = j->nFaces - 1;
  }
}

static int cote(const Jour *j, float long_) {
  int n = (int)ceilf(long_ / j->pas) + 1;
  return n < 2 ? 2 : n > COTE_MAX ? COTE_MAX : n;
}

/* La taille d'une face dans l'image. */
static inline int large(const Face *f) { return (f->nu - 1) * f->fin + 1; }
static inline int haute(const Face *f) { return (f->nv - 1) * f->fin + 1; }

/*
  UNE LUCARNE N'A PAS DE FLAQUE. Sous soixante-dix centimètres, il ne reste entre ses montants qu'une
  fente : son soleil faisait sur le mur, derrière les toilettes, une traînée que rien n'expliquait.
  Elle donne son jour, et c'est tout.
*/
#define PETITE_BAIE 0.35f
static inline int sansFlaque(const float *w) { return w[5] < PETITE_BAIE || w[3] * w[3] + w[4] * w[4] < PETITE_BAIE * PETITE_BAIE; }

/* Le soleil d'une baie peut-il toucher ce mur ? Sans regarder ce qui l'arrête en chemin. */
static int auSoleil(const Jour *j, const Face *f) {
  float face = scal(f->n, j->soleil);
  if (face <= 0.02f) return 0;
  for (int b = 0; b < j->nBaies; b++) {
    const float *w = j->baies + b * NOMBRES_BAIE;
    P3 nin = {w[6], 0, w[7]};
    if (-scal(j->soleil, nin) < 0.15f || sansFlaque(w)) continue;
    /* La baie, projetée sur le plan du mur : ses quatre coins, et leur cadre. */
    float a0 = 1e9f, a1 = -1e9f, b0 = 1e9f, b1 = -1e9f, devant = 0;
    for (int k = 0; k < 4; k++) {
      float s = k & 1 ? 1 : -1;
      P3 c = {w[0] + s * w[3], w[1] + (k & 2 ? w[5] : -w[5]), w[2] + s * w[4]};
      float t = scal(moins(c, f->o), f->n) / face;
      P3 q = moins(plus(c, j->soleil, -t), f->o);
      float a = scal(q, f->u), e = scal(q, f->v);
      devant = fmaxf(devant, t);
      a0 = fminf(a0, a); a1 = fmaxf(a1, a); b0 = fminf(b0, e); b1 = fmaxf(b1, e);
    }
    if (devant > 0.05f && a1 > 0 && b1 > 0 && a0 < f->pu * (f->nu - 1) && b0 < f->pv * (f->nv - 1)) return 1;
  }
  return 0;
}

/* Chaque face prend sa place dans l'image, rangée par rangée, les plus hautes d'abord. */
static void placerLesFaces(Jour *j) {
  for (int i = 0; i < j->nFaces; i++) {
    Face *f = &j->faces[i];
    float L = f->u1 - f->pu, H = f->v1 - f->pv;
    f->o = plus(plus(f->o, f->u, f->pu), f->v, f->pv);
    f->nu = cote(j, L); f->nv = cote(j, H);
    f->pu = L / (f->nu - 1); f->pv = H / (f->nv - 1);
    int grande = L > 0.5f && H > 0.5f, aSoleil = j->soleil.y > 0;
    /* Sur un mur aussi, le soleil d'une fenêtre a un bord : peint au pas large, il n'est qu'une traînée. */
    f->fin = grande && aSoleil && (f->n.y > 0.9f || auSoleil(j, f)) ? FINESSE : grande && j->nFoyers > 0 ? FINESSE_LAMPE : 1;
    size_t n = (size_t)large(f) * haute(f);
    if (f->fin == FINESSE) f->flaque = calloc(n, sizeof(float));
    if (grande && f->n.y > 0.9f) f->poids = calloc(n, sizeof(float));
    if (j->nFoyers > 0) { f->lampe = calloc(n, sizeof(float)); f->dore = calloc(n, sizeof(float)); }
  }
  /* Un tri par seaux sur la hauteur. */
  int x = 0, y = 0, etage = 0;
  j->largeur = LARGE_IMAGE;
  for (int h = COTE_MAX * FINESSE; h >= 2; h--) for (int i = 0; i < j->nFaces; i++) {
    Face *f = &j->faces[i];
    if (haute(f) != h) continue;
    if (x + large(f) + 2 > LARGE_IMAGE) { x = 0; y += etage; etage = 0; }
    f->x = x + 1; f->y = y + 1;
    x += large(f) + 2;
    if (h + 2 > etage) etage = h + 2;
  }
  j->hauteur = y + etage > 0 ? y + etage : 1;
}

/* Le départ d'un point : décollé de sa face, et poussé hors du mur ou du meuble qu'il touche. */
static int decoller(const Jour *j, const Face *f, P3 p, P3 *out) {
  static const float pousse[4] = {0, 1.0f, 1.7f, 2.6f};
  P3 c = plus(plus(f->o, f->u, f->pu * (f->nu - 1) / 2), f->v, f->pv * (f->nv - 1) / 2);
  P3 vers = moins(c, p);
  float su = scal(vers, f->u) >= 0 ? j->h : -j->h, sv = scal(vers, f->v) >= 0 ? j->h : -j->h;
  for (int somme = 0; somme <= 6; somme++) for (int a = 0; a < 4; a++) {
    int b = somme - a;
    if (b < 0 || b > 3) continue;
    P3 q = plus(plus(plus(p, f->n, j->h * 1.05f), f->u, su * pousse[a]), f->v, sv * pousse[b]);
    if (air(j, q)) { *out = q; return 1; }
  }
  return 0;
}

/*
  UNE BAIE ÉTEINTE, de demi-hauteur négative (`baiesEteintes`, jourvisite.ts) : en maquette, le soir, elle ne donne ni jour
  ni soleil. Elle dit seulement où est son tableau, qui prend alors les lampes au lieu d'un fil noir (`dansLeTableau`).
*/
static float jourDirect(const Jour *j, P3 p, P3 n) {
  float somme = 0;
  for (int b = 0; b < j->nBaies; b++) {
    const float *w = j->baies + b * NOMBRES_BAIE;
    P3 c = {w[0], w[1], w[2]}, u = {w[3], 0, w[4]}, nin = {w[6], 0, w[7]};
    float hh = w[5], demi = sqrtf(w[3] * w[3] + w[4] * w[4]);
    P3 vc = moins(p, c);
    if (scal(vc, nin) < 0.01f) continue;                       /* derrière la baie */
    float loin2 = scal(vc, vc), aire = 4 * demi * hh;
    if (aire / (3.1416f * (loin2 + 0.1f)) < 0.003f) continue;  /* trop loin pour compter */
    /* De loin, une fenêtre se lit en moins de morceaux. */
    float grain = fmaxf(0.28f, 0.13f * sqrtf(loin2));
    int nu = (int)ceilf(2 * demi / grain), nv = (int)ceilf(2 * hh / grain);
    nu = nu < 3 ? 3 : nu > 8 ? 8 : nu; nv = nv < 3 ? 3 : nv > 8 ? 8 : nv;
    float dA = aire / (nu * nv);
    for (int a = 0; a < nu; a++) for (int e = 0; e < nv; e++) {
      P3 q = plus(c, u, (a + 0.5f) / nu * 2 - 1);
      q.y += hh * ((e + 0.5f) / nv * 2 - 1);
      P3 d = moins(q, p);
      float l2 = scal(d, d), l = sqrtf(l2);
      if (l < 1e-3f) continue;
      d.x /= l; d.y /= l; d.z /= l;
      float cp = scal(d, n), cb = -scal(d, nin);
      if (cp <= 0 || cb <= 0) continue;
      /* Le ciel est clair, le sol du dehors l'est moins. */
      float m = d.y * 4 + 0.5f;
      float clarte = SOL_DEHORS + (1 - SOL_DEHORS) * fminf(1, fmaxf(0, m));
      float part = clarte * cp * cb * dA / (3.1416f * (l2 + 0.06f));
      if (part < 2e-5f) continue;
      size_t t;
      if (marcher(j, p, d, l, 3, &t) >= l) somme += part;
    }
  }
  return somme;
}

/*
  LA FLAQUE DE SOLEIL — ce que le patron aime de la maquette : un soleil bas, et
  une ombre franche. Dedans, il entre par la plus grande baie, de biais, et se
  pose au sol ; un meuble y fait son ombre. Seize lectures autour du point : le
  bord est doux, comme celui d'un vrai soleil à quelques mètres d'une fenêtre.
*/
static float jourDuSoleil(const Jour *j, P3 p, P3 n, float ecart) {
  float face = scal(n, j->soleil);
  if (face <= 0.02f) return 0;
  P3 u = fabsf(n.y) > 0.9f ? (P3){1, 0, 0} : (P3){-n.z, 0, n.x};
  P3 v = croix(n, u);
  float recu = 0;
  for (int b = 0; b < j->nBaies; b++) {
    const float *w = j->baies + b * NOMBRES_BAIE;
    P3 c = {w[0], w[1], w[2]}, nin = {w[6], 0, w[7]};
    float entre = -scal(j->soleil, nin), demi = sqrtf(w[3] * w[3] + w[4] * w[4]);
    float t = scal(moins(p, c), nin) / fmaxf(1e-4f, entre);
    if (entre < 0.15f || t <= 0 || sansFlaque(w)) continue;
    P3 q = moins(plus(p, j->soleil, t), c);
    if (fabsf(q.y) > w[5] + 0.3f || fabsf(q.x * w[3] + q.z * w[4]) / demi > demi + 0.3f) continue;
    for (int k = 0; k < 16; k++) {
      P3 o = plus(plus(p, u, ((k & 3) - 1.5f) * ecart * 0.3f), v, ((k >> 2) - 1.5f) * ecart * 0.3f);
      float l = scal(moins(o, c), nin) / entre;
      q = moins(plus(o, j->soleil, l), c);
      if (l <= 0 || fabsf(q.y) > w[5] || fabsf(q.x * w[3] + q.z * w[4]) / demi > demi) continue;
      size_t touche;
      l += 0.18f;  /* jusque dans l'épaisseur du mur : les montants de la fenêtre font leur ombre */
      if (marcher(j, o, j->soleil, l, 3, &touche) >= l) recu += 1.0f / 16;
    }
  }
  return fminf(1, recu);
}

/*
  LES LUMINAIRES — demande du patron (31/12/2026) : « refais entièrement le système
  d'éclairage, allume-les par défaut lors de la visite ». Chaque foyer éclaire selon
  son faisceau, s'éteint avec la distance, et s'arrête au premier obstacle : une
  cloison ne laisse rien passer, une table fait son ombre. Un foyer large se lit en
  quatre points : son ombre est douce. Tout se fait ici, une fois : la carte graphique
  n'a pas une lampe à calculer.
*/
static float lampesDirectes(const Jour *j, P3 p, P3 n, float *dore) {
  float somme = 0, chaud = 0;
  for (int k = 0; k < j->nFoyers; k++) {
    const float *w = j->foyers + k * NOMBRES_FOYER;
    P3 c = {w[0], w[1], w[2]};
    P3 d = moins(c, p);
    float l2 = scal(d, d);
    if (w[6] / (l2 + 0.02f) < LUX_NEGLIGEABLE) continue;
    float l = sqrtf(l2);
    if (l < 1e-3f) continue;
    float cp = scal(d, n) / l;
    if (cp <= 0) continue;
    float axe = -(d.x * w[3] + d.y * w[4] + d.z * w[5]) / l;
    float t = fminf(1, fmaxf(0, (axe - w[7]) / fmaxf(0.01f, w[8] - w[7])));
    float force = w[9] + (1 - w[9]) * t * t * (3 - 2 * t);
    /* Tout contre la lampe, un mur ne brûle pas : elle a une taille. */
    float lux = w[6] * force * cp / (l2 + 0.03f + w[10] * w[10]);
    if (lux < LUX_NEGLIGEABLE) continue;
    P3 u = fabsf(d.y) > 0.9f * l ? (P3){1, 0, 0} : (P3){-d.z, 0, d.x};
    float m = norme(u); u.x /= m; u.y /= m; u.z /= m;
    P3 v = croix(d, u); v.x /= l; v.y /= l; v.z /= l;
    int sur = w[10] > 0.045f ? 4 : 1, vus = 0;
    for (int s = 0; s < sur; s++) {
      P3 q = c;
      float r = fminf(0.12f, w[10] * 0.7f);
      if (sur > 1) q = plus(plus(c, u, (s & 1) ? r : -r), v, (s & 2) ? r : -r);
      P3 e = moins(q, p);
      float le = norme(e);
      e.x /= le; e.y /= le; e.z /= le;
      size_t touche;
      /* Les deux derniers cubes ne comptent pas : c'est la paroi qui porte la lampe. */
      float loin = le - 2.2f * j->h;
      if (loin <= 0 || marcher(j, p, e, loin, 1 | FRANC, &touche) >= loin) vus++;
    }
    lux *= (float)vus / sur;
    somme += lux;
    chaud += lux * w[11];
  }
  *dore = chaud * LAMPE;
  return somme * LAMPE;
}

static size_t caseRenvoi(const Jour *j, P3 p) {
  int x = (int)((p.x - j->o.x) / PAS_REBOND), y = (int)((p.y - j->o.y) / PAS_REBOND), z = (int)((p.z - j->o.z) / PAS_REBOND);
  x = x < 0 ? 0 : x >= j->rx ? j->rx - 1 : x; y = y < 0 ? 0 : y >= j->ry ? j->ry - 1 : y; z = z < 0 ? 0 : z >= j->rz ? j->rz - 1 : z;
  return ((size_t)z * j->ry + y) * j->rx + x;
}

/* Ce qu'une baie reçoit des lampes de sa pièce : son tableau, trop étroit pour avoir ses propres points, le soir
   restait noir, un fil d'encre autour de chaque fenêtre. */
static float lampesALaBaie(const Jour *j, int b, float *dore) {
  const float *w = j->baies + b * NOMBRES_BAIE;
  const P3 n = {w[6], 0, w[7]}, c = {w[0], w[1], w[2]};
  float s = 0, d = 0, k;
  for (int y = -1; y <= 1; y++) { s += lampesDirectes(j, plus(plus(c, n, 0.25f), (P3){0, 1, 0}, y * 0.8f * w[5]), n, &k); d += k; }
  *dore = d / 3;
  return s / 3;
}

/* Les creux et le renvoi : la pièce, vue du point. */
static void jourAutour(const Jour *j, P3 p, P3 n, float *creux, float *renvoi, float *rouge, float *bleu, float *lampe, float *dore) {
  P3 u = fabsf(n.y) > 0.9f ? (P3){1, 0, 0} : (P3){-n.z, 0, n.x};
  float l = norme(u); u.x /= l; u.y /= l; u.z /= l;
  P3 v = croix(n, u);
  float c = 0, r = 0, rr = 0, rb = 0, la = 0, ld = 0;
  for (int k = 0; k < RAYONS; k++) {
    P3 e = j->rayons[k];
    P3 d = {u.x * e.x + v.x * e.y + n.x * e.z, u.y * e.x + v.y * e.y + n.y * e.z, u.z * e.x + v.z * e.y + n.z * e.z};
    size_t t;
    float loin = marcher(j, p, d, PORTEE, 3, &t);
    c += 1 - expf(-loin / 0.55f);
    if (t == SIZE_MAX) continue;
    size_t q = caseRenvoi(j, plus(p, d, loin));
    float recu = j->rCompte[q] > 0 ? j->rSomme[q] / j->rCompte[q] : j->moyen * 0.7f;
    recu *= j->clair[t] / 255.0f;
    r += recu;
    rr += recu * ((j->teinte[t] >> 4) - 7); rb += recu * ((j->teinte[t] & 15) - 7);
    if (j->nFoyers > 0 && j->rCompte[q] > 0) {
      float part = j->clair[t] / 255.0f / j->rCompte[q];
      la += j->rLampe[q] * part; ld += j->rDore[q] * part;
    }
  }
  *creux = c / RAYONS;
  *renvoi = r / RAYONS;
  *rouge = rr / (7 * RAYONS);
  *bleu = rb / (7 * RAYONS);
  *lampe = la / RAYONS;
  *dore = ld / RAYONS;
}

/* ------------------------------------------------------------------ l'appel */

void jour_liberer(void *poignee) {
  Jour *j = poignee;
  if (!j) return;
  for (int i = 0; i < j->nFaces; i++) { free(j->faces[i].flaque); free(j->faces[i].lampe); free(j->faces[i].dore); free(j->faces[i].poids); }
  free(j->plein); free(j->clair); free(j->teinte); free(j->rouge); free(j->bleu); free(j->ombre); free(j->garni); free(j->peinte); free(j->baies); free(j->faces); free(j->faceDe); free(j->pos); free(j->nor);
  free(j->bon); free(j->angle); free(j->direct); free(j->total); free(j->plat); free(j->rSomme); free(j->rCompte); free(j->noeud);
  free(j->foyers); free(j->rLampe); free(j->rDore); free(j->lampe); free(j->dore); free(j->rendu);
  free(j->dPos); free(j->dNor); free(j->dLampe); free(j->dDore); free(j);
}

/* Le dessus d'un meuble : ce qu'une lampe éclaire d'abord. */
static int estUnDessus(const float *v) { return fini(v, 7) && v[4] > 0.8f; }

/* L'ombre, le verre, le vitrage n'ont pas de jour ; ce qui éclaire non plus : il le donne. */
static int codeEclaire(int brut) { int c = brut % 100; return c != 9 && c != 3 && c != 6 && c != 5; }

static void reperer(Jour *j);
static void lireLOmbrePeinte(Jour *j, const float *v, const float *i, int s, int n);

/*
  Range la scène et prépare les points. Les trois tableaux sont ceux de la vue
  (voir `maillage`, `sols`, `meubles`) ; `baies` : huit nombres par baie — son
  centre, sa demi-largeur (x, z), sa demi-hauteur, et vers où est la pièce (x, z).
  `foyers` : douze nombres par foyer de luminaire (voir `lumieres.ts`), ou rien.
  Rend une poignée, ou NULL si la scène ne s'y prête pas.
*/
void *jour_ouvrir(const float *maillage, int32_t nM, const float *sols, int32_t nS, const float *meubles, int32_t nF, const float *baies, int32_t nB, const float *foyers, int32_t nE) {
  int nTriM = nM / 12, nTriS = 0;
  for (int i = 0; i + 6 <= nS;) { int t = (int)sols[i + 5]; i += 6; if (t <= 0 || i + t * 9 > nS) break; nTriS += t; i += t * 9; }
  if (nTriM + nTriS < 1 || nTriS < 1 || !fini(maillage, nM) || !fini(sols, nS) || !fini(baies, nB)) return NULL;
  Jour *j = calloc(1, sizeof(Jour));
  P3 (*tris)[3] = malloc((nTriM + nTriS) * sizeof(*tris));
  float *clairs = malloc((nTriM + nTriS) * sizeof(float));
  uint8_t *teintes = malloc(nTriM + nTriS);
  if (!j || !tris || !clairs || !teintes) { free(j); free(tris); free(clairs); free(teintes); return NULL; }
  j->nTriM = nTriM; j->nTriS = nTriS;
  for (int t = 0; t < nTriM; t++) {
    const float *v = maillage + t * 12;
    for (int k = 0; k < 3; k++) tris[t][k] = pt(v + k * 3);
    teintes[t] = rangerLaTeinte(sansLustre(v[9]), v[10], v[11], &clairs[t]);
  }
  for (int i = 0, t = nTriM; i + 6 <= nS && t < nTriM + nTriS;) {
    int n = (int)sols[i + 5];
    float c;
    uint8_t teinte = rangerLaTeinte(sols[i + 2], sols[i + 3], sols[i + 4], &c);
    i += 6;
    for (int k = 0; k < n; k++, t++, i += 9) { for (int a = 0; a < 3; a++) tris[t][a] = pt(sols + i + a * 3); clairs[t] = c; teintes[t] = teinte; }
  }
  P3 bas = {1e9f, 1e9f, 1e9f}, haut = {-1e9f, -1e9f, -1e9f};
  for (int t = 0; t < nTriM + nTriS; t++) for (int k = 0; k < 3; k++) {
    P3 p = tris[t][k];
    bas.x = fminf(bas.x, p.x); bas.y = fminf(bas.y, p.y); bas.z = fminf(bas.z, p.z);
    haut.x = fmaxf(haut.x, p.x); haut.y = fmaxf(haut.y, p.y); haut.z = fmaxf(haut.z, p.z);
  }
  float ex = haut.x - bas.x + 0.6f, ey = haut.y - bas.y, ez = haut.z - bas.z + 0.6f;
  if (ex > 150 || ez > 150 || ey > 30) { free(j); free(tris); free(clairs); free(teintes); return NULL; }
  j->h = fmaxf(0.05f, cbrtf(ex * (ey + 0.1f) * ez / 7e6f));
  j->o.x = bas.x - 0.3f; j->o.y = bas.y - j->h * 0.5f; j->o.z = bas.z - 0.3f;
  j->nx = (int)(ex / j->h) + 1; j->ny = (int)(ey / j->h + 0.5f) + 1; j->nz = (int)(ez / j->h) + 1;
  size_t total = (size_t)j->nx * j->ny * j->nz;
  j->plein = calloc(total, 1); j->clair = calloc(total, 1); j->teinte = calloc(total, 1);
  j->peinte = calloc((size_t)j->nx * j->nz, sizeof(float));
  for (int t = 0; t < nTriM + nTriS; t++) poserTriangle(j, tris[t][0], tris[t][1], tris[t][2], 1, clairs[t], teintes[t]);
  for (int32_t k = 0; k + 8 <= nF;) {
    const float *e = meubles + k;
    int brut = (int)e[0], s = (int)e[6], n = (int)e[7];
    k += 8;
    if (s <= 0 || n <= 0 || (int64_t)k + (int64_t)s * 8 + n > nF) break;
    const float *v = meubles + k, *i = v + s * 8;
    float c;
    uint8_t teinte = rangerLaTeinte(e[1], e[2], e[3], &c);
    if (brut == 9) lireLOmbrePeinte(j, v, i, s, n);
    if (codeEclaire(brut) && brut < 100) for (int t = 0; t + 2 < n; t += 3) {
      int a = (int)i[t], b = (int)i[t + 1], d = (int)i[t + 2];
      if (a < 0 || b < 0 || d < 0 || a >= s || b >= s || d >= s) continue;
      if (!fini(v + a * 8, 3) || !fini(v + b * 8, 3) || !fini(v + d * 8, 3)) continue;
      const P3 pa = pt(v + a * 8), pb = pt(v + b * 8), pd = pt(v + d * 8);
      poserTriangle(j, pa, pb, pd, e[5] > 0.3f && estMince(pa, pb, pd) ? 2 : 2 | FRANC, c, teinte);
    }
    k += s * 8 + n;
  }
  j->nBaies = nB / NOMBRES_BAIE;
  j->baies = malloc((nB > 0 ? nB : 1) * sizeof(float));
  if (nB > 0) memcpy(j->baies, baies, nB * sizeof(float));
  j->nFoyers = nE > 0 && fini(foyers, nE) ? nE / NOMBRES_FOYER : 0;
  j->foyers = malloc((j->nFoyers + 1) * NOMBRES_FOYER * sizeof(float));
  if (j->nFoyers > 0) memcpy(j->foyers, foyers, j->nFoyers * NOMBRES_FOYER * sizeof(float));
  remplirDAir(j, sols, nS);
  reperer(j);
  /* Le soleil entre par la plus grande baie, d'un peu de côté, à quarante degrés. */
  float large = 0;
  for (int b = 0; b < j->nBaies; b++) {
    const float *w = j->baies + b * NOMBRES_BAIE;
    float aire = sqrtf(w[3] * w[3] + w[4] * w[4]) * w[5];
    if (aire <= large) continue;
    large = aire;
    float c = cosf(0.62f), si = sinf(0.62f), he = 0.70f;
    P3 d = {(-w[6] * c + w[7] * si) * cosf(he), sinf(he), (-w[7] * c - w[6] * si) * cosf(he)};
    j->soleil = d;
  }
  /* Une grande maison se lit un peu plus large : l'attente, à l'ouverture, ne grandit pas avec elle. */
  float aire = 0;
  for (int t = 0; t < nTriM + nTriS; t++) aire += norme(croix(moins(tris[t][1], tris[t][0]), moins(tris[t][2], tris[t][0]))) * 0.5f;
  j->pas = PAS_IMAGE * fminf(1.6f, sqrtf(fmaxf(1, aire / 600)));
  rangerEnFaces(j, tris, nTriM + nTriS);
  placerLesFaces(j);
  free(tris); free(clairs); free(teintes);
  for (int i = 0; i < j->nFaces; i++) { j->faces[i].premier = j->nPtsFaces; j->nPtsFaces += j->faces[i].nu * j->faces[i].nv; }

  /* La grille lâche des meubles : seuls servent les nœuds qui entourent un sommet. */
  j->lx = (int)(ex / PAS_LACHE) + 3; j->ly = (int)(ey / PAS_LACHE) + 3; j->lz = (int)(ez / PAS_LACHE) + 3;
  size_t nL = (size_t)j->lx * j->ly * j->lz * 6;
  j->noeud = malloc(nL * sizeof(int));
  memset(j->noeud, 0xff, nL * sizeof(int));
  int nN = 0;
  for (int32_t k = 0; k + 8 <= nF;) {
    int brut = (int)meubles[k], s = (int)meubles[k + 6], n = (int)meubles[k + 7];
    k += 8;
    if (s <= 0 || n <= 0 || (int64_t)k + (int64_t)s * 8 + n > nF) break;
    if (codeEclaire(brut)) for (int i = 0; i < s; i++) {
      const float *v = meubles + k + i * 8;
      if (estUnDessus(v)) j->nDessus++;
      if (!fini(v, 6)) continue;
      int g[3] = {(int)floorf((v[0] + v[3] * 0.12f - j->o.x) / PAS_LACHE), (int)floorf((v[1] + v[4] * 0.12f - j->o.y) / PAS_LACHE), (int)floorf((v[2] + v[5] * 0.12f - j->o.z) / PAS_LACHE)};
      if (g[0] < 0 || g[1] < 0 || g[2] < 0 || g[0] + 1 >= j->lx || g[1] + 1 >= j->ly || g[2] + 1 >= j->lz) continue;
      for (int c = 0; c < 8; c++) for (int a = 0; a < 3; a++) {
        if (v[3 + a] * v[3 + a] < 0.02f) continue;
        size_t r = ((((size_t)(g[2] + (c >> 2)) * j->ly + g[1] + ((c >> 1) & 1)) * j->lx) + g[0] + (c & 1)) * 6 + a * 2 + (v[3 + a] < 0);
        if (j->noeud[r] < 0) j->noeud[r] = j->nPtsFaces + nN++;
      }
    }
    k += s * 8 + n;
  }
  j->nPts = j->nPtsFaces + nN;
  j->pos = calloc(j->nPts, sizeof(P3)); j->nor = calloc(j->nPts, sizeof(P3)); j->bon = calloc(j->nPts, 1); j->angle = calloc(j->nPts, 1);
  j->lampe = calloc(j->nPts, sizeof(float)); j->dore = calloc(j->nPts, sizeof(float));
  j->rouge = calloc(j->nPts, sizeof(float)); j->bleu = calloc(j->nPts, sizeof(float)); j->ombre = calloc(j->nPts, sizeof(float));
  j->direct = calloc(j->nPts, sizeof(float)); j->total = calloc(j->nPts, sizeof(float)); j->plat = calloc(j->nPts, sizeof(float));
  for (int i = 0; i < j->nFaces; i++) {
    Face *f = &j->faces[i];
    for (int b = 0, r = f->premier; b < f->nv; b++) for (int a = 0; a < f->nu; a++, r++) {
      P3 p = plus(plus(f->o, f->u, f->pu * a), f->v, f->pv * b);
      j->nor[r] = f->n;
      j->bon[r] = (uint8_t)decoller(j, f, p, &j->pos[r]);
    }
  }
  j->rendu = calloc(j->nPts, sizeof(float));
  if (j->nFoyers == 0) j->nDessus = 0;
  j->dPos = malloc((j->nDessus + 1) * sizeof(P3)); j->dNor = malloc((j->nDessus + 1) * sizeof(P3));
  j->dLampe = malloc((j->nDessus + 1) * sizeof(float)); j->dDore = calloc(j->nDessus + 1, sizeof(float));
  int d = 0;
  for (int32_t k = 0; j->nDessus > 0 && k + 8 <= nF;) {
    int brut = (int)meubles[k], s = (int)meubles[k + 6], n = (int)meubles[k + 7];
    k += 8;
    if (s <= 0 || n <= 0 || (int64_t)k + (int64_t)s * 8 + n > nF) break;
    if (codeEclaire(brut)) for (int i = 0; i < s; i++) {
      const float *v = meubles + k + i * 8;
      if (!estUnDessus(v)) continue;
      j->dPos[d] = pt(v); j->dNor[d] = pt(v + 3); j->dLampe[d++] = -1;
    }
    k += s * 8 + n;
  }
  for (size_t r = 0; r < nL; r++) if (j->noeud[r] >= 0) {
    int q = j->noeud[r], a = (int)(r % 6);
    size_t c = r / 6;
    P3 p = {j->o.x + (c % j->lx) * PAS_LACHE, j->o.y + ((c / j->lx) % j->ly) * PAS_LACHE, j->o.z + (c / ((size_t)j->lx * j->ly)) * PAS_LACHE};
    P3 n = {0, 0, 0};
    float s = a % 2 ? -1 : 1;
    if (a / 2 == 0) n.x = s; else if (a / 2 == 1) n.y = s; else n.z = s;
    j->pos[q] = p; j->nor[q] = n; j->bon[q] = (uint8_t)air(j, p);
  }
  j->rx = (int)(ex / PAS_REBOND) + 2; j->ry = (int)(ey / PAS_REBOND) + 2; j->rz = (int)(ez / PAS_REBOND) + 2;
  size_t nR = (size_t)j->rx * j->ry * j->rz;
  j->rLampe = calloc(nR, sizeof(float)); j->rDore = calloc(nR, sizeof(float));
  j->rSomme = calloc(nR, sizeof(float)); j->rCompte = calloc(nR, sizeof(int));
  /* Des directions toujours les mêmes, serrées autour de la normale : aucun grain. */
  for (int k = 0; k < RAYONS; k++) {
    float r2 = (k + 0.5f) / RAYONS, a = k * 2.39996323f, r = sqrtf(r2);
    P3 d = {r * cosf(a), r * sinf(a), sqrtf(1 - r2)};
    j->rayons[k] = d;
  }
  return j;
}

/* Ce point, décollé de son mur ou de son plafond, touche-t-il l'autre ? */
static int auPlafond(const Jour *j, P3 p, P3 n) {
  static const P3 sens[5] = {{0, 1, 0}, {1, 0, 0}, {-1, 0, 0}, {0, 0, 1}, {0, 0, -1}};
  if (n.y > 0.3f || (n.y < -0.3f && n.y > -0.9f)) return 0;
  const int mur = n.y > -0.3f;
  for (int k = mur ? 0 : 1; k < (mur ? 1 : 5); k++) {
    size_t t;
    marcher(j, p, sens[k], PRES_DE_L_ANGLE, 1, &t);
    if (t != SIZE_MAX) return 1;
  }
  return 0;
}

/* La flaque de soleil d'un sol, une ligne sur `sur`. */
static void peindreLaFlaque(const Jour *j, const Face *f, int part, int sur) {
  int L = large(f), H = haute(f);
  float pu = f->pu / f->fin, pv = f->pv / f->fin;
  for (int b = part; b < H; b += sur) for (int a = 0; a < L; a++) {
    P3 p = plus(plus(plus(f->o, f->n, j->h * 1.05f), f->u, pu * a), f->v, pv * b);
    f->flaque[b * L + a] = jourDuSoleil(j, p, f->n, pu);
  }
}

/* Les lampes sur une face, à sa finesse, une ligne sur `sur`. */
static void peindreLesLampes(const Jour *j, const Face *f, int part, int sur) {
  int L = large(f), H = haute(f);
  float pu = f->pu / f->fin, pv = f->pv / f->fin;
  for (int b = part; b < H; b += sur) for (int a = 0; a < L; a++) {
    P3 q, p = plus(plus(f->o, f->u, pu * a), f->v, pv * b);
    int k = b * L + a;
    if (decoller(j, f, p, &q)) f->lampe[k] = lampesDirectes(j, q, f->n, &f->dore[k]);
    else f->lampe[k] = -1;
  }
}

/* Un meuble plein a déjà son ombre, peinte sous lui (voir `lireLOmbrePeinte`). */
static inline int dejaPeint(const Jour *j, int x, int z) { return j->peinte && j->peinte[z * j->nx + x] > 0.02f; }

/*
  UN MEUBLE PÈSE SUR LE SOL. Un point de jour tous les douze centimètres voit à
  peine un pied de chaise : table et chaises semblaient flotter. À la finesse du
  sol, chaque point regarde donc les meubles seuls : ce qui le touche, un trait
  sombre au pied ; ce qui le couvre, un voile large et doux sous un plateau. Loin
  de tout meuble, il ne regarde rien : un sol vide ne coûte pas.
*/
static float poidsDesMeubles(const Jour *j, P3 p) {
  int x, y, z;
  if (!caseDe(j, p, &x, &y, &z) || !j->garni || !j->garni[z * j->nx + x]) return 0;
  if (j->plein[rang(j, x, y, z)] & 2) return dejaPeint(j, x, z) ? -1 : FORCE_CONTACT;
  const float h = j->h;
  int tour = (int)(CONTACT / h) + 1;
  float pres = CONTACT;
  for (int c = z - tour; c <= z + tour; c++) for (int a = x - tour; a <= x + tour; a++) {
    if (a < 0 || c < 0 || a >= j->nx || c >= j->nz || !(j->plein[rang(j, a, y, c)] & 2) || dejaPeint(j, a, c)) continue;
    /* Au plus près du cube, un quart rentré : un pied de quatre centimètres ne remplit pas le sien. */
    float dx = fmaxf(0, fabsf(p.x - j->o.x - (a + 0.5f) * h) - 0.25f * h), dz = fmaxf(0, fabsf(p.z - j->o.z - (c + 0.5f) * h) - 0.25f * h);
    pres = fminf(pres, sqrtf(dx * dx + dz * dz));
  }
  float contact = 1 - pres / CONTACT, voile = 0;
  for (int k = 0; k < RAYONS; k += 2) {
    P3 e = j->rayons[k];
    size_t t;
    float loin = marcher(j, p, (P3){e.x, e.z, e.y}, PORTEE_VOILE, 3, &t);
    if (t != SIZE_MAX && (j->plein[t] & 2)) voile += expf(-loin / 0.55f);
  }
  return 1 - (1 - FORCE_CONTACT * contact * contact) * (1 - fminf(0.5f, FORCE_VOILE * voile * 2 / RAYONS));
}

/*
  JAMAIS DEUX OMBRES L'UNE SUR L'AUTRE. Sous un meuble plein, la visite peint déjà
  la sienne ; les deux ensemble faisaient, au pied des toilettes, une tache noire.
  Le sol lit donc ce qui est peint, et n'ajoute que ce qui manque : le trait de
  contact ne sert qu'aux pieds.
*/
static void lireLOmbrePeinte(Jour *j, const float *v, const float *i, int s, int n) {
  for (int t = 0; j->peinte && t + 2 < n; t += 3) {
    const float *q[3];
    int bon = 1;
    for (int k = 0; k < 3; k++) { int a = (int)i[t + k]; if (a < 0 || a >= s || !fini(v + a * 8, 8)) { bon = 0; break; } q[k] = v + a * 8; }
    if (!bon) continue;
    /* Seule compte l'ombre franche d'un meuble plein : elle va d'un bord à l'autre de l'image. Un voile, un pied n'en lisent que le milieu. */
    if (fabsf(q[0][7] - q[1][7]) + fabsf(q[1][7] - q[2][7]) < 0.5f) continue;
    float x0 = fminf(q[0][0], fminf(q[1][0], q[2][0])), x1 = fmaxf(q[0][0], fmaxf(q[1][0], q[2][0]));
    float z0 = fminf(q[0][2], fminf(q[1][2], q[2][2])), z1 = fmaxf(q[0][2], fmaxf(q[1][2], q[2][2]));
    float det = (q[1][2] - q[2][2]) * (q[0][0] - q[2][0]) + (q[2][0] - q[1][0]) * (q[0][2] - q[2][2]);
    if (!(fmaxf(x1 - x0, z1 - z0) < 50) || fabsf(det) < 1e-6f) continue;
    int a0 = (int)((x0 - j->o.x) / j->h), a1 = (int)((x1 - j->o.x) / j->h), c0 = (int)((z0 - j->o.z) / j->h), c1 = (int)((z1 - j->o.z) / j->h);
    for (int c = c0 < 0 ? 0 : c0; c <= c1 && c < j->nz; c++) for (int a = a0 < 0 ? 0 : a0; a <= a1 && a < j->nx; a++) {
      float x = j->o.x + (a + 0.5f) * j->h - q[2][0], z = j->o.z + (c + 0.5f) * j->h - q[2][2];
      float w0 = ((q[1][2] - q[2][2]) * x + (q[2][0] - q[1][0]) * z) / det, w1 = ((q[2][2] - q[0][2]) * x + (q[0][0] - q[2][0]) * z) / det, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      /* Le dégradé de `imageDOmbre` : plein au cœur, éteint au bord. */
      float du = fabsf((w0 * q[0][6] + w1 * q[1][6] + w2 * q[2][6]) * 2 - 1), dw = fabsf((w0 * q[0][7] + w1 * q[1][7] + w2 * q[2][7]) * 2 - 1);
      float d = powf(du * du * du * du + dw * dw * dw * dw, 0.25f);
      float *p = j->peinte + (size_t)c * j->nx + a;
      *p = fmaxf(*p, OMBRE_PEINTE * powf(fminf(1, fmaxf(0, (1 - d) / 0.25f)), 1.6f));
    }
  }
}

/* L'ombre peinte en ce point du sol, lue entre quatre cases. */
static float ombrePeinte(const Jour *j, P3 p) {
  float x = (p.x - j->o.x) / j->h - 0.5f, z = (p.z - j->o.z) / j->h - 0.5f;
  int a = (int)floorf(x), c = (int)floorf(z);
  if (!j->peinte || a < 0 || c < 0 || a + 1 >= j->nx || c + 1 >= j->nz) return 0;
  const float *q = j->peinte + (size_t)c * j->nx + a;
  x -= a; z -= c;
  return (q[0] * (1 - x) + q[1] * x) * (1 - z) + (q[j->nx] * (1 - x) + q[j->nx + 1] * x) * z;
}

/* Où un meuble est assez près pour peser : vu de dessus, chaque meuble élargi de la portée du voile. */
static void reperer(Jour *j) {
  int nx = j->nx, nz = j->nz, loin = (int)(PORTEE_VOILE / j->h) + 1;
  uint8_t *t = calloc((size_t)nx * nz, 1);
  j->garni = calloc((size_t)nx * nz, 1);
  if (!t || !j->garni) { free(t); return; }
  for (int z = 0; z < nz; z++) for (int y = 0; y < j->ny; y++) for (int x = 0; x < nx; x++) if (j->plein[rang(j, x, y, z)] & 2) t[z * nx + x] = 1;
  for (int z = 0; z < nz; z++) for (int x = 0; x < nx; x++) if (t[z * nx + x] & 1)
    for (int a = x > loin ? x - loin : 0; a < nx && a <= x + loin; a++) t[z * nx + a] |= 2;
  for (int z = 0; z < nz; z++) for (int x = 0; x < nx; x++) if (t[z * nx + x] & 2)
    for (int c = z > loin ? z - loin : 0; c < nz && c <= z + loin; c++) j->garni[c * nx + x] = 1;
  free(t);
}

/* Le poids des meubles sur un sol, une ligne sur `sur`. */
static void peindreLePoids(const Jour *j, const Face *f, int part, int sur) {
  int L = large(f), H = haute(f);
  float pu = f->pu / f->fin, pv = f->pv / f->fin;
  for (int b = part; b < H; b += sur) for (int a = 0; a < L; a++) f->poids[b * L + a] = poidsDesMeubles(j, plus(plus(plus(f->o, f->n, j->h * 1.05f), f->u, pu * a), f->v, pv * b));
}

/* Le travail se partage en `sur` parts égales, à faire dans n'importe quel ordre : d'abord les
   baies (étape 0), puis `jour_relier`, puis la pièce (étape 1). */
void jour_part(void *poignee, int32_t etape, int32_t part, int32_t sur) {
  Jour *j = poignee;
  if (etape == 0) for (int i = 0; i < j->nFaces; i++) {
    if (j->faces[i].flaque && !j->soir) peindreLaFlaque(j, &j->faces[i], part, sur);
    if (j->faces[i].lampe) peindreLesLampes(j, &j->faces[i], part, sur);
    if (j->faces[i].poids) peindreLePoids(j, &j->faces[i], part, sur);
  }
  if (etape == 0) for (int d = part; d < j->nDessus; d += sur) {
    /* On part du cube d'air le plus proche, au-dessus du plateau : il ne se fait pas d'ombre. Un
       plateau collé au mur a son bord dans le mur : ce bord lit la lumière un pas plus loin. */
    static const float cotes[8][2] = {{0, 1}, {0, -1}, {1, 0}, {-1, 0}, {0.7f, 0.7f}, {0.7f, -0.7f}, {-0.7f, 0.7f}, {-0.7f, -0.7f}};
    static const float ecarts[4] = {0, 1.0f, 1.7f, 2.6f};
    for (int c = 0, vu = 0; c < 4 && !vu; c++) for (float e = 1.05f; e < 3 && !vu; e += 0.65f) for (int d8 = 0; d8 < (c ? 8 : 1) && !vu; d8++) {
      P3 base = plus(j->dPos[d], (P3){cotes[d8][0], 0, cotes[d8][1]}, j->h * ecarts[c]);
      P3 q = plus(base, (P3){0, 1, 0}, j->h * e);
      if (!air(j, q)) continue;
      j->dLampe[d] = lampesDirectes(j, q, j->dNor[d], &j->dDore[d]);
      j->dPos[d] = base;
      vu = 1;
    }
  }
  /* Un point sur `sur` : les parts pèsent toutes le même poids. */
  for (int r = part; r < j->nPts; r += sur) {
    if (!j->bon[r]) continue;
    if (etape == 0) {
      j->direct[r] = jourDirect(j, j->pos[r], j->nor[r]);
      if (j->nFoyers > 0) j->lampe[r] = lampesDirectes(j, j->pos[r], j->nor[r], &j->dore[r]);
      if (r < j->nPtsFaces && !j->soir) j->plat[r] = jourDuSoleil(j, j->pos[r], j->nor[r], j->pas);
      continue;
    }
    float creux, renvoi, rouge, bleu, lampe, dore;
    jourAutour(j, j->pos[r], j->nor[r], &creux, &renvoi, &rouge, &bleu, &lampe, &dore);
    /* Le mur derrière une colonne ou un frigo, le plafond juste au-dessus d'une hotte : caché, il prend le
       jour d'à côté (voir `jour_finir`). Sans quoi son noir déborde autour du meuble, comme de la suie. */
    if (r < j->nPtsFaces && j->nor[r].y < 0.5f && creux < CACHE) { j->bon[r] = 0; continue; }
    const float somme = (FOND + FOND_CLOS * expf(-renvoi / SANS_JOUR)) * creux + DIRECT * j->direct[r] + RENVOI * renvoi;
    j->total[r] = somme;
    j->ombre[r] = 1 - creux;
    j->rouge[r] = REBOND_COLORE * RENVOI * rouge / fmaxf(1e-4f, somme);
    j->bleu[r] = REBOND_COLORE * RENVOI * bleu / fmaxf(1e-4f, somme);
    j->rendu[r] = RENVOI_LAMPE * lampe;
    /* Sur une face, le direct est déjà peint, plus fin ; un meuble n'a que ce point. */
    j->lampe[r] = (r < j->nPtsFaces ? 0 : j->lampe[r]) + RENVOI_LAMPE * lampe;
    j->dore[r] = (r < j->nPtsFaces ? 0 : j->dore[r]) + RENVOI_LAMPE * dore;
  }
}

void jour_relier(void *poignee) {
  Jour *j = poignee;
  double s = 0;
  int n = 0;
  for (int r = 0; r < j->nPtsFaces; r++) if (j->bon[r]) {
    size_t c = caseRenvoi(j, j->pos[r]);
    float d = j->direct[r] + REBOND_SOLEIL * SOLEIL * fmaxf(0, scal(j->nor[r], j->soleil)) * j->plat[r];
    j->rSomme[c] += d; j->rCompte[c]++;
    j->rLampe[c] += j->lampe[r]; j->rDore[c] += j->dore[r];
    s += d; n++;
  }
  j->moyen = n > 0 ? (float)(s / n) : 0;
}

/*
  UN BLANC RESTE BLANC — relevé du patron : « en visite, le plus blanc donne un
  gris ». Comme un photographe, on règle la pose sur les murs du logement : le
  quart le mieux éclairé rend sa teinte presque entière, qu'il ait une baie
  vitrée ou une lucarne. La courbe s'aplatit vers le blanc, sans le brûler.
*/
static float exposer(const Jour *j, float e) { return 1 - expf(-PENTE * powf(fmaxf(0, e) / j->pose, COURBE)); }

/* Ce qu'il reste du jour, le soir. */
static inline float resteDuJour(const Jour *j, float l) { return j->soir ? NUIT_BAS + NUIT_HAUT * l : l; }

/* Le soir : à dire entre `jour_ouvrir` et la première part. */
void jour_soir(void *poignee) { ((Jour *)poignee)->soir = 1; }

static int croissant(const void *a, const void *b) {
  float x = *(const float *)a, y = *(const float *)b;
  return (x > y) - (x < y);
}

static void reglerLaPose(Jour *j) {
  float *v = malloc((j->nPtsFaces > 0 ? j->nPtsFaces : 1) * sizeof(float));
  int n = 0;
  if (v) for (int r = 0; r < j->nPtsFaces; r++) if (j->bon[r]) v[n++] = j->total[r];
  if (n > 0) qsort(v, n, sizeof(float), croissant);
  j->pose = n > 0 ? fmaxf(0.05f, v[(int)(n * QUART)]) : 1;
  free(v);
}

int32_t jour_largeur(void *poignee) { return ((Jour *)poignee)->largeur; }
int32_t jour_hauteur(void *poignee) { return ((Jour *)poignee)->hauteur; }
int32_t jour_points(void *poignee) { return ((Jour *)poignee)->nPts; }

static uint8_t ecran(float l) {
  l = fminf(1, fmaxf(0, l));
  float s = l <= 0.0031308f ? l * 12.92f : 1.055f * powf(l, 1 / 2.4f) - 0.055f;
  return (uint8_t)(s * 255 + 0.5f);
}

/*
  Un voile de lissage : soixante-quatre regards laissent de fines marches. Le bord
  d'une face ne se lisse que le long de lui-même : son voisin fait pareil, et la
  couture reste invisible.
*/
static void lisser(float *t, int nu, int nv) {
  float av[COTE_MAX + 1], ap[COTE_MAX + 1];
  for (int tour = 0; tour < 2; tour++) {
    for (int b = 0; b < nv; b++) {
      float *l = t + b * nu, g = l[0];
      for (int a = 1; a + 1 < nu; a++) { float c = l[a]; l[a] = 0.25f * g + 0.5f * c + 0.25f * l[a + 1]; g = c; }
    }
    memcpy(av, t, nu * sizeof(float));
    for (int b = 1; b + 1 < nv; b++) {
      memcpy(ap, t + b * nu, nu * sizeof(float));
      for (int a = 0; a < nu; a++) t[b * nu + a] = 0.25f * av[a] + 0.5f * ap[a] + 0.25f * t[(b + 1) * nu + a];
      memcpy(av, ap, nu * sizeof(float));
    }
  }
}

/* Un point sans valeur prend celle de ses voisins, de proche en proche. `bon` n'est pas touché. */
static void boucher(float *t, const uint8_t *bon, int nu, int nv) {
  int n = nu * nv, connus = 0;
  uint8_t *su = malloc(n);
  if (!su) return;
  for (int k = 0; k < n; k++) { su[k] = bon[k] ? 1 : 0; connus += su[k]; }
  while (connus > 0 && connus < n) {
    int avant = connus;
    for (int b = 0; b < nv; b++) for (int a = 0; a < nu; a++) {
      int k = b * nu + a;
      if (su[k]) continue;
      float s = 0; int m = 0;
      for (int db = -1; db <= 1; db++) for (int da = -1; da <= 1; da++) {
        int x = a + da, y = b + db;
        if (x < 0 || y < 0 || x >= nu || y >= nv || su[y * nu + x] != 1) continue;
        s += t[y * nu + x]; m++;
      }
      if (m > 0) { t[k] = s / m; su[k] = 2; connus++; }
    }
    for (int k = 0; k < n; k++) if (su[k] == 2) su[k] = 1;
    if (connus == avant) break;
  }
  free(su);
}

/* Les lampes peintes sur une face : les points cachés y prennent la lumière d'à côté. */
static void boucherLesLampes(Face *f) {
  int L = large(f), H = haute(f);
  uint8_t *su = malloc((size_t)L * H);
  if (!su) return;
  for (int k = 0; k < L * H; k++) { su[k] = f->lampe[k] >= 0; if (!su[k]) f->lampe[k] = f->dore[k] = 0; }
  boucher(f->lampe, su, L, H);
  boucher(f->dore, su, L, H);
  free(su);
}

/* Le poids des meubles : sous un meuble plein, un point prend celui d'à côté ; puis on retire ce qui est déjà peint. */
static void finirLePoids(const Jour *j, Face *f) {
  int L = large(f), H = haute(f);
  float pu = f->pu / f->fin, pv = f->pv / f->fin;
  uint8_t *su = malloc((size_t)L * H);
  if (!su) return;
  for (int k = 0; k < L * H; k++) { su[k] = f->poids[k] >= 0; if (!su[k]) f->poids[k] = 0; }
  boucher(f->poids, su, L, H);
  free(su);
  for (int b = 0; b < H; b++) for (int a = 0; a < L; a++) {
    float *p = f->poids + b * L + a;
    if (*p > 0) *p = fmaxf(0, 1 - (1 - *p) / (1 - ombrePeinte(j, plus(plus(f->o, f->u, pu * a), f->v, pv * b))));
  }
}

/*
  LES LAMPES S'AJOUTENT AU JOUR, SANS LE BRÛLER. Elles comblent ce qui manque
  jusqu'au blanc, et à peine plus. Mais sur un mur déjà blanc, une lampe ne se
  voit pas : dans une pièce allumée, le jour descend donc un peu et se creuse,
  comme l'œil le fait. `rendu`, ce que la pièce renvoie de ses lampes, le dose
  sans couture ; une pièce sans luminaire garde son jour entier. `ambre` : ce que
  la lampe a de doré, pour ce qu'elle ajoute seulement — le blanc reste blanc.
*/
static float melanger(int soir, float l, float lampe, float dore, float rendu, float crete, float *ambre) {
  if (soir) {
    float ajout = fmaxf(0, crete - l) * (1 - expf(-NUIT_LAMPE * lampe * (crete > CRETE ? 1 + lampe : 1)));
    *ambre = lampe > 1e-6f ? ajout * fminf(1, NUIT_DORE * dore / lampe) : 0;
    return l + ajout;
  }
  float allumee = 1 - expf(-rendu / PIECE_ALLUMEE);
  l *= 1 - allumee * ((crete > CRETE ? PLACE_SUR_LES_TEINTES : PLACE_AUX_LAMPES) + CREUSE * fmaxf(0, 1 - l));
  float vif = crete > CRETE ? lampe * (1 + lampe / FLAQUE) : lampe;
  float ajout = fmaxf(0, crete - l) * (1 - expf(-2.3f * vif));
  *ambre = lampe > 1e-6f ? ajout * fminf(1, dore / lampe) : 0;
  *ambre = fminf(*ambre, OR_AU_PLUS * (l + ajout));
  return l + ajout;
}

/*
  Rend l'image du jour (RVBA, `largeur` × `hauteur`), la place de chaque sommet
  dans cette image — deux nombres par sommet, bâti puis sols —, et multiplie le
  jour des meubles (le septième nombre de chaque sommet) par celui de leur coin.
  `ambres` : par sommet de meuble, dans l'ordre, la part dorée de sa lumière.
*/
void jour_finir(void *poignee, uint8_t *pixels, float *uvMaillage, const float *maillage, float *uvSols, const float *sols, float *meubles, int32_t nF, float *ambres) {
  Jour *j = poignee;
  int W = j->largeur, H = j->hauteur;
  for (size_t k = 0; k < (size_t)W * H; k++) { pixels[k * 4] = pixels[k * 4 + 1] = pixels[k * 4 + 2] = 255; pixels[k * 4 + 3] = 0; }
  reglerLaPose(j);
  for (int i = 0; i < j->nFaces; i++) {
    Face *f = &j->faces[i];
    float *t = j->total + f->premier;
    uint8_t *bon = j->bon + f->premier;
    int n = f->nu * f->nv, connus = 0;
    float *la = j->lampe + f->premier, *ld = j->dore + f->premier;
    for (int k = 0; k < n; k++) connus += bon[k] ? 1 : 0;
    /* Un point caché dans un mur ou derrière un meuble prend le jour de ses voisins. */
    if (j->nFoyers > 0) { boucher(la, bon, f->nu, f->nv); boucher(ld, bon, f->nu, f->nv); lisser(la, f->nu, f->nv); lisser(ld, f->nu, f->nv); }
    float *cr = j->rouge + f->premier, *cb = j->bleu + f->premier, *om = j->ombre + f->premier;
    boucher(t, bon, f->nu, f->nv); boucher(cr, bon, f->nu, f->nv); boucher(cb, bon, f->nu, f->nv); boucher(om, bon, f->nu, f->nv);
    if (connus > 0) { lisser(t, f->nu, f->nv); lisser(cr, f->nu, f->nv); lisser(cb, f->nu, f->nv); lisser(om, f->nu, f->nv); }
    if (connus == 0) {
      /* Le tableau d'une fenêtre est en plein jour. L'intérieur d'une cloison ne paraît que
         dans la fente d'un angle : clair, il y ferait un fil lumineux. */
      P3 m = plus(plus(plus(f->o, f->u, f->pu * (f->nu - 1) * 0.5f), f->v, f->pv * (f->nv - 1) * 0.5f), f->n, j->h * 0.6f);
      const float seul = dansLeTableau(j, m) ? j->pose : CLOISON * j->pose;
      for (int k = 0; k < n; k++) { t[k] = seul; if (j->soir) { la[k] = NUIT_CLOISON; ld[k] = NUIT_CLOISON * 0.6f; } }
    }
    if (f->lampe) boucherLesLampes(f);
    if (j->soir && f->lampe && fminf(f->pu * (f->nu - 1), f->pv * (f->nv - 1)) < 0.6f) {
      const int baie = dansLeTableau(j, plus(plus(f->o, f->u, f->pu * (f->nu - 1) * 0.5f), f->v, f->pv * (f->nv - 1) * 0.5f));
      float or, lux = baie ? lampesALaBaie(j, baie - 1, &or) : 0;
      if (baie) for (int k = large(f) * haute(f) - 1; k >= 0; k--) if (f->lampe[k] < lux) { f->lampe[k] = lux; f->dore[k] = or; }
    }
    if (f->poids) finirLePoids(j, f);
    uint8_t *an = j->angle + f->premier;
    const float sommet = f->o.y + fmaxf(0, f->u.y * f->pu * (f->nu - 1)) + fmaxf(0, f->v.y * f->pv * (f->nv - 1));
    if (f->pu * (f->nu - 1) > 0.15f && f->pv * (f->nv - 1) > 0.15f) for (int tour = 0; tour < 2; tour++) for (int b = 0; b < f->nv; b++) for (int a = 0; a < f->nu; a++) {
      const int auBordA = a == 0 || a + 1 == f->nu, auBordB = b == 0 || b + 1 == f->nv, k = b * f->nu + a;
      if (bon[k] ? tour == 1 : tour == 0) continue;
      const int ia = a == 0 ? 1 : -1, ib = (b == 0 ? 1 : -1) * f->nu;
      /* Seuls les bords peuvent toucher l'angle. Un point caché fait comme ses voisins : du coin, les deux le disent. */
      const int enHaut = fabsf(f->n.y) > 0.9f || f->o.y + f->u.y * f->pu * a + f->v.y * f->pv * b > sommet - 0.01f;
      if (bon[k]) an[k] = (uint8_t)((auBordA || auBordB) && enHaut && auPlafond(j, j->pos[f->premier + k], f->n));
      else if (auBordA && auBordB) an[k] = an[k + ia] | an[k + ib];
      else if (auBordA || auBordB) an[k] = auBordA ? an[k + ia] : an[k + ib];
    }
    int L = large(f), Ha = haute(f);
    const float *so = j->plat + f->premier;
    for (int b = -1; b <= Ha; b++) for (int a = -1; a <= L; a++) {
      int x = a < 0 ? 0 : a >= L ? L - 1 : a, y = b < 0 ? 0 : b >= Ha ? Ha - 1 : b;
      int x0 = x / f->fin, y0 = y / f->fin, x1 = x0 + 1 < f->nu ? x0 + 1 : x0, y1 = y0 + 1 < f->nv ? y0 + 1 : y0;
      float kx = (float)(x % f->fin) / f->fin, ky = (float)(y % f->fin) / f->fin;
      float e = (t[y0 * f->nu + x0] * (1 - kx) + t[y0 * f->nu + x1] * kx) * (1 - ky) + (t[y1 * f->nu + x0] * (1 - kx) + t[y1 * f->nu + x1] * kx) * ky;
      const int q[4] = {y0 * f->nu + x0, y0 * f->nu + x1, y1 * f->nu + x0, y1 * f->nu + x1};
      const float w[4] = {(1 - kx) * (1 - ky), kx * (1 - ky), (1 - kx) * ky, kx * ky};
      float l = resteDuJour(j, exposer(j, e)), rayon = 0, ambre = 0;
      const float nuit = j->soir ? l : 0;
      /* Une petite face garde sa mesure large : entre deux points, le soleil s'y fond. */
      if (f->flaque) rayon = f->flaque[y * L + x];
      else for (int c = 0; c < 4; c++) rayon += w[c] * so[q[c]];
      if (f->lampe) {
        float k = 0, d = 0;
        for (int c = 0; c < 4; c++) { k += w[c] * la[q[c]]; d += w[c] * ld[q[c]]; }
        l = melanger(j->soir, l, k + f->lampe[y * L + x], d + f->dore[y * L + x], k, f->n.y > 0.9f ? CRETE_SOL : CRETE, &ambre);
      }
      float rr = 0, rb = 0, creux = 0;
      for (int c = 0; c < 4; c++) { rr += w[c] * cr[q[c]]; rb += w[c] * cb[q[c]]; creux += w[c] * om[q[c]]; }
      const float libre = l;
      l *= 1 - (f->n.y < -0.9f ? CREUX_PLAFOND : CREUX_VU) * creux;
      const float rv = -(0.3f * rr + 0.1f * rb) / 0.6f;
      if (f->poids) l *= 1 - f->poids[y * L + x];
      l *= 1 - FORCE_ANGLE * (w[0] * an[q[0]] + w[1] * an[q[1]] + w[2] * an[q[2]] + w[3] * an[q[3]]);
      /* L'ombre éteint l'or avec la clarté : gardé entier, il faisait des taches orange au pied des meubles. */
      if (libre > 1e-4f) ambre *= l / libre;
      uint8_t *p = pixels + ((size_t)(f->y + b) * W + f->x + a) * 4;
      /* L'ombre d'une pièce est un rien plus chaude que son jour, et le soleil plus encore. */
      if (j->soir) {
        /* La part du jour est bleue, celle des lampes dorée ; les murs renvoient leur couleur aux deux. */
        const float q = l > 1e-4f ? nuit / l : 1;
        p[0] = ecran(l * (1 + rr) * (1 + (NUIT_ROUGE - 1) * q) / MARGE);
        p[1] = ecran((l * (1 + rv) - OR_VERT * ambre) / MARGE);
        p[2] = ecran((l * (1 + rb) * (1 + (NUIT_BLEU - 1) * q) - OR_BLEU * ambre) / MARGE);
        p[3] = 0;
        continue;
      }
      p[0] = ecran(l * (1 + rr) * (1 + OMBRE_CHAUDE * fmaxf(0, 1 - l)) / MARGE);
      p[1] = ecran((l * (1 + rv) - OR_VERT * ambre) / MARGE);
      p[2] = ecran((l * (1 + rb) * (1 - 2 * OMBRE_CHAUDE * fmaxf(0, 1 - l)) - OR_BLEU * ambre) / MARGE);
      p[3] = (uint8_t)(fminf(1, rayon) * 255 + 0.5f);
    }
  }
  for (int t = 0, i = 0, dansSol = 0; t < j->nTriM + j->nTriS; t++) {
    const float *v;
    float *uv;
    if (t < j->nTriM) { v = maillage + t * 12; uv = uvMaillage + t * 6; }
    else {
      if (dansSol == 0) { dansSol = (int)sols[i + 5]; i += 6; }
      v = sols + i; i += 9; dansSol--;
      uv = uvSols + (t - j->nTriM) * 6;
    }
    const Face *f = &j->faces[j->faceDe[t]];
    for (int k = 0; k < 3; k++) {
      P3 d = moins(pt(v + k * 3), f->o);
      float a = f->pu > 1e-6f ? scal(d, f->u) / f->pu : 0, b = f->pv > 1e-6f ? scal(d, f->v) / f->pv : 0;
      uv[k * 2] = (f->x + a * f->fin + 0.5f) / W;
      uv[k * 2 + 1] = (f->y + b * f->fin + 0.5f) / H;
    }
  }
  int d1 = 0;
  for (int32_t k = 0; k + 8 <= nF;) {
    int brut = (int)meubles[k], s = (int)meubles[k + 6], n = (int)meubles[k + 7];
    k += 8;
    if (s <= 0 || n <= 0 || (int64_t)k + (int64_t)s * 8 + n > nF) break;
    float *or = ambres;
    const int laque = brut % 100 == 8;
    ambres += s;
    /* Un plan de travail blanc est déjà au plus clair ; un chêne, un tissu ont de la marge. */
    float crete = fminf(CRETE_MEUBLE, fmaxf(CRETE, 0.95f / fmaxf(0.05f, powf(0.3f * meubles[k - 7] + 0.6f * meubles[k - 6] + 0.1f * meubles[k - 5], 2.2f))));
    /*
      JAMAIS PLUS CLAIR QUE LE BLANC. Sous quatre lampes, un drap écru passait au jaune citron :
      son rouge et son vert butaient au plus clair avant son bleu. Il s'en approche, sans l'atteindre.
    */
    float franc = powf(fminf(0.84f, fmaxf(0.1f, fmaxf(meubles[k - 7], fmaxf(meubles[k - 6], meubles[k - 5])))), 2.2f);
    float butoir = fminf(CRETE_MEUBLE * 1.12f, 0.90f / franc), epaule = 0.8f * butoir;
    if (codeEclaire(brut)) for (int i = 0; i < s; i++) {
      float *v = meubles + k + i * 8;
      int dessus = j->nDessus > 0 && estUnDessus(v) ? d1++ : -1;
      if (!fini(v, 7)) continue;
      P3 p = {v[0] + v[3] * 0.12f, v[1] + v[4] * 0.12f, v[2] + v[5] * 0.12f};
      if (dessus >= 0) { p.x += j->dPos[dessus].x - v[0]; p.z += j->dPos[dessus].z - v[2]; }
      float q[3] = {(p.x - j->o.x) / PAS_LACHE, (p.y - j->o.y) / PAS_LACHE, (p.z - j->o.z) / PAS_LACHE};
      int g[3] = {(int)floorf(q[0]), (int)floorf(q[1]), (int)floorf(q[2])};
      if (g[0] < 0 || g[1] < 0 || g[2] < 0 || g[0] + 1 >= j->lx || g[1] + 1 >= j->ly || g[2] + 1 >= j->lz) continue;
      float somme = 0, poids = 0, lampe = 0, dore = 0, rendu = 0, ambre = 0, creux = 0, bleu = 0;
      for (int c = 0; c < 8; c++) {
        int d[3] = {c & 1, (c >> 1) & 1, c >> 2};
        float w = 1;
        for (int a = 0; a < 3; a++) { float r = q[a] - g[a]; w *= d[a] ? r : 1 - r; }
        w += 0.001f;
        size_t base = (((size_t)(g[2] + d[2]) * j->ly + g[1] + d[1]) * j->lx + g[0] + d[0]) * 6;
        int vu = -1;
        for (int a = 0; a < 3; a++) {
          float na = v[3 + a] * v[3 + a];
          int r = na < 0.02f ? -1 : j->noeud[base + a * 2 + (v[3 + a] < 0)];
          if (r < 0 || !j->bon[r]) continue;
          if (vu < 0) {
            /* Un nœud de l'autre côté d'une cloison n'éclaire pas ce meuble. */
            P3 e = moins(j->pos[r], p);
            float l = norme(e);
            size_t t;
            vu = l < 0.01f || marcher(j, p, (P3){e.x / l, e.y / l, e.z / l}, l, 1, &t) >= l;
          }
          if (!vu) break;
          somme += w * na * j->total[r]; poids += w * na; lampe += w * na * j->lampe[r]; dore += w * na * j->dore[r]; rendu += w * na * j->rendu[r]; creux += w * na * j->ombre[r]; bleu += w * na * j->bleu[r];
        }
      }
      float l = resteDuJour(j, poids > 1e-5f ? exposer(j, somme / poids) : 0.6f);
      if (j->nFoyers > 0 && poids > 1e-5f) {
        lampe /= poids; dore /= poids; rendu /= poids;
        /* Sous une lampe, la flaque a un bord : ce sommet l'a lue pour lui seul. */
        if (dessus >= 0 && j->dLampe[dessus] >= 0) {
          dore = j->dDore[dessus] + (lampe > 1e-6f ? rendu * fminf(1, dore / lampe) : 0);
          lampe = j->dLampe[dessus] + rendu;
        }
        l = melanger(j->soir, l, lampe, dore, rendu, dessus >= 0 ? crete : CRETE, &ambre);
        or[i] = l > 1e-3f ? fminf(1, ambre / l) : 0;
      }
      if (poids > 1e-5f) { l *= 1 - CREUX_VU * (laque ? CREUX_LAQUE : 1) * creux / poids; or[i] = fminf(1, or[i] + fmaxf(0, -bleu / poids) / 0.28f); }
      if (!j->soir) l = powf(fmaxf(0, l), laque ? MODELE_LAQUE : MODELE);
      const int baie = !j->soir || j->nFoyers > 0 ? dansLeTableau(j, p) : 0;
      if (baie && !j->soir) l = fmaxf(l, 0.88f);
      if (baie && j->soir) {
        /* Le chant d'un cadre, enfoui dans le mur : il prend les lampes de sa pièce, comme le tableau. */
        float d, am = 0, k2 = lampesALaBaie(j, baie - 1, &d), l2 = melanger(1, resteDuJour(j, 0.6f), k2, d, k2, CRETE, &am);
        if (l < 0.85f * l2) { l = 0.85f * l2; or[i] = fminf(1, am / l2); }
      }
      l *= 1.12f;
      if (j->nFoyers > 0 && l > epaule) l = epaule + (butoir - epaule) * (1 - expf((epaule - l) / (butoir - epaule)));
      v[6] *= fmaxf(j->soir ? (laque ? 0.26f : 0.15f) : 0.35f, j->nFoyers > 0 ? l : fminf(1.05f, l));
    }
    k += s * 8 + n;
  }
}

/*
  CE QU'UN MIROIR, UN CARREAU ÉMAILLÉ VOIENT (02/01/2027). Le miroir montrait une pièce inventée, avec une fenêtre
  que la pièce n'a pas. Chaque sol dit ici sa vraie pièce, en quinze nombres : son cadre (x, z, puis x, z), ses deux
  hauteurs, et la couleur moyenne, lumière comprise, de ses murs, de son sol, de son plafond. Rien ne se rend une
  seconde fois : le nuanceur suit son rayon dans cette boîte (`laVraiePiece`, RoomScanJourVisite.swift).
*/
#define NOMBRES_SALLE 15
static float lumineux(uint8_t c) { float s = c / 255.0f; return s <= 0.04045f ? s / 12.92f : powf((s + 0.055f) / 1.055f, 2.4f); }

/* La couleur d'un triangle sous sa lumière, ajoutée à `somme` au poids de son aire. */
static void verser(const Jour *j, const uint8_t *pixels, const float *v, const float *uv, const float *teinte, float *somme, float *poids) {
  P3 n = croix(moins(pt(v + 3), pt(v)), moins(pt(v + 6), pt(v)));
  float aire = norme(n);
  /* Au milieu, et près de chaque coin : un mur a un côté clair et un côté sombre. */
  for (int k = 0; k < 4; k++) {
    float w[3] = {1 / 3.0f, 1 / 3.0f, 1 / 3.0f};
    if (k < 3) { w[0] = w[1] = w[2] = 0.15f; w[k] = 0.70f; }
    int x = (int)((uv[0] * w[0] + uv[2] * w[1] + uv[4] * w[2]) * j->largeur), y = (int)((uv[1] * w[0] + uv[3] * w[1] + uv[5] * w[2]) * j->hauteur);
    if (x < 0 || y < 0 || x >= j->largeur || y >= j->hauteur) continue;
    const uint8_t *p = pixels + ((size_t)y * j->largeur + x) * 4;
    for (int c = 0; c < 3; c++) {
      float t = fmaxf(0, teinte[c]);
      somme[c] += aire * (t <= 0.04045f ? t / 12.92f : powf((t + 0.055f) / 1.055f, 2.4f)) * lumineux(p[c]) * MARGE;
    }
    *poids += aire;
  }
}

/* Quinze nombres par sol, dans l'ordre des sols ; rend combien. `uvMaillage`, `uvSols` : ceux de `jour_finir`. */
int32_t jour_salles(void *poignee, const uint8_t *pixels, const float *maillage, const float *uvMaillage, const float *sols, int32_t nS, const float *uvSols, float *salles) {
  const Jour *j = poignee;
  int combien = 0;
  for (int i = 0, rangSol = 0; i + 6 <= nS;) {
    int n = (int)sols[i + 5];
    const float *teinte = sols + i + 2;
    i += 6;
    if (n <= 0 || i + n * 9 > nS) break;
    float *q = salles + combien++ * NOMBRES_SALLE;
    q[0] = q[1] = 1e9f; q[2] = q[3] = -1e9f; q[4] = sols[i + 1]; q[5] = q[4] + 0.5f;
    for (int k = 6; k < NOMBRES_SALLE; k++) q[k] = 0;
    float poids[3] = {0, 0, 0};
    for (int k = 0; k < n; k++) {
      const float *v = sols + i + k * 9;
      for (int a = 0; a < 3; a++) {
        q[0] = fminf(q[0], v[a * 3]); q[1] = fminf(q[1], v[a * 3 + 2]);
        q[2] = fmaxf(q[2], v[a * 3]); q[3] = fmaxf(q[3], v[a * 3 + 2]);
      }
      verser(j, pixels, v, uvSols + (rangSol + k) * 6, teinte, q + 9, &poids[1]);
    }
    rangSol += n;
    i += n * 9;
    for (int t = 0; t < j->nTriM; t++) {
      const float *v = maillage + t * 12;
      float x = (v[0] + v[3] + v[6]) / 3, y = (v[1] + v[4] + v[7]) / 3, z = (v[2] + v[5] + v[8]) / 3;
      if (x < q[0] - 0.06f || x > q[2] + 0.06f || z < q[1] - 0.06f || z > q[3] + 0.06f || y < q[4]) continue;
      P3 nr = j->faces[j->faceDe[t]].n;
      if (fabsf(nr.y) > 0.9f) {
        if (y - q[4] < 1.6f || v[9] >= 2) continue;
        q[5] = fmaxf(q[5], y);
        verser(j, pixels, v, uvMaillage + t * 6, v + 9, q + 12, &poids[2]);
      } else if (v[9] < 2 && nr.x * ((q[0] + q[2]) / 2 - x) + nr.z * ((q[1] + q[3]) / 2 - z) > 0) verser(j, pixels, v, uvMaillage + t * 6, v + 9, q + 6, &poids[0]);
    }
    for (int k = 0; k < 3; k++) for (int c = 0; c < 3; c++) q[6 + k * 3 + c] = poids[k] > 0 ? q[6 + k * 3 + c] / poids[k] : 0.6f;
    if (q[5] < q[4] + 1.6f) q[5] = q[4] + 2.5f;
  }
  return combien;
}

/*
  CE QU'UN MIROIR VOIT DES MEUBLES (02/01/2027). Une seule image avec sa profondeur, suivie pas à pas par le nuanceur, se
  déchirait partout où l'œil de départ n'avait rien vu : débris, dents de scie, fenêtre en double. Ici chaque meuble a la
  sienne : il est peint seul, lissé, d'un œil posé derrière la glace, et se tient dans sa boîte, à sa vraie place. Le
  nuanceur croise le rayon et la boîte, s'avance jusqu'au relief du meuble, puis lit la couleur à cet endroit
  (`lesMeublesVus`, RoomScanJourVisite.swift). Ce relief est lissé et plein : il s'étire, il ne se déchire pas. Le meuble sous la glace, trop près, est omis ; la fenêtre est celle de la pièce.

  Un cadre, vingt nombres : centre de la glace et pas de l'image ; normale et combien de boîtes ; côté et recul de l'œil ;
  montant et rang du sol ; l'œil dans le plan, largeur et hauteur de l'image.
  Une boîte vue (`lieux`), douze : centre, côté (x, z) ; demi-largeur, demi-profondeur, bas, haut ; où lire son image, et son relief (-10 000 : aucun).
  Une emprise reçue, neuf : centre, côté (x, z), demi-largeur, demi-profondeur, bas, haut, et 1 pour une porte.
*/
#define NOMBRES_REFLET 20
#define NOMBRES_EMPRISE 9
#define NOMBRES_LIEU 12
#define BOITES_VUES 8
#define REFLET_COTE 1024
#define REFLET_ETAGES 4  /* l'image, et ses trois réductions, à la suite */
static int dansCeSol(const float *tris, int n, float x, float z) {
  for (int t = 0; t < n; t++) {
    const float *v = tris + t * 9;
    float ax = v[0], az = v[2], bx = v[3], bz = v[5], cx = v[6], cz = v[8];
    float det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (fabsf(det) < 1e-9f) continue;
    float p = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, q = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
    if (p >= -0.01f && q >= -0.01f && p + q <= 1.01f) return 1;
  }
  return 0;
}
/* Le sol de ce rang : ses triangles, leur nombre, sa hauteur. */
static const float *leSol(const float *sols, int32_t nS, int rang, int *n, float *y) {
  for (int i = 0, k = 0; i + 6 <= nS; k++) {
    *n = (int)sols[i + 5]; *y = sols[i + 1 + 6];
    i += 6;
    if (*n <= 0 || i + *n * 9 > nS) return NULL;
    if (k == rang) return sols + i;
    i += *n * 9;
  }
  return NULL;
}

/* Les miroirs, dans l'ordre des groupes ; rend combien. Un cadre sans largeur : rien à dessiner pour celui-là. */
int32_t jour_miroirs(const float *meubles, int32_t nF, const float *sols, int32_t nS, float *cadres, int32_t place) {
  int combien = 0;
  for (int32_t k = 0; k + 8 <= nF && combien < place;) {
    const float *e = meubles + k;
    int code = (int)e[0] % 100, s = (int)e[6], n = (int)e[7];
    k += 8;
    if (s <= 0 || n <= 0 || (int64_t)k + (int64_t)s * 8 + n > nF) break;
    const float *v = meubles + k, *idx = v + s * 8;
    k += s * 8 + n;
    if (code != 0 || e[5] < 0.99f) continue;
    float *q = cadres + combien++ * NOMBRES_REFLET;
    for (int i = 0; i < NOMBRES_REFLET; i++) q[i] = 0;
    P3 N = {0, 0, 0};
    float aire = 0;
    for (int t = 0; t + 2 < n; t += 3) {
      P3 a = pt(v + (int)idx[t] * 8), b = pt(v + (int)idx[t + 1] * 8), c = pt(v + (int)idx[t + 2] * 8);
      P3 x = croix(moins(b, a), moins(c, a));
      const float *na = v + (int)idx[t] * 8 + 3;
      float l = norme(x), sens = x.x * na[0] + x.y * na[1] + x.z * na[2] < 0 ? -1 : 1;
      N.x += x.x * sens; N.y += x.y * sens; N.z += x.z * sens; aire += l;
    }
    float l = norme(N);
    /* Deux glaces dans un même groupe, un métal tourné en tous sens : ce n'est pas une glace. */
    if (aire < 0.02f || l < 0.9f * aire || fabsf(N.y / l) > 0.7f) continue;
    N.x /= l; N.y /= l; N.z /= l;
    float lu = sqrtf(N.x * N.x + N.z * N.z);
    P3 U = {N.z / lu, 0, -N.x / lu}, V = croix(N, U);
    if (V.y < 0) { V.x = -V.x; V.y = -V.y; V.z = -V.z; }
    float a0 = 1e9f, a1 = -1e9f, b0 = 1e9f, b1 = -1e9f, haut = -1e9f;
    for (int i = 0; i < s; i++) {
      P3 p = pt(v + i * 8);
      float a = scal(p, U), b = scal(p, V);
      a0 = fminf(a0, a); a1 = fmaxf(a1, a); b0 = fminf(b0, b); b1 = fmaxf(b1, b); haut = fmaxf(haut, scal(p, N));
    }
    float am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
    P3 C = {U.x * am + V.x * bm + N.x * haut, U.y * am + V.y * bm + N.y * haut, U.z * am + V.z * bm + N.z * haut};
    int rang = -1, nT = 0;
    float y = 0;
    for (int r = 0; r < 200; r++) {
      const float *sol = leSol(sols, nS, r, &nT, &y);
      if (!sol) break;
      if (C.y > y - 0.1f && C.y < y + 4 && dansCeSol(sol, nT, C.x + N.x * 0.15f, C.z + N.z * 0.15f)) { rang = r; break; }
    }
    if (rang < 0) continue;
    q[0] = C.x; q[1] = C.y; q[2] = C.z; q[3] = 1;
    q[4] = N.x; q[5] = N.y; q[6] = N.z;
    q[8] = U.x; q[9] = U.y; q[10] = U.z; q[11] = 1.5f;
    q[12] = V.x; q[13] = V.y; q[14] = V.z; q[15] = (float)rang;
    q[16] = 0; q[17] = fminf(0.8f, fmaxf(-0.8f, y + 1.55f - C.y));
    q[18] = REFLET_COTE;
  }
  return combien;
}

#define ENCRES 4096
#define PAR_RELIEF 4       /* le relief, quatre fois moins fin que l'image */
#define MARGE_TUILE 8      /* entre deux images : la plus réduite y garde un point */
#define TROP_PRES 0.45f    /* un meuble dont le milieu est plus près que cela est celui de la glace */
#define AISANCE 0.004f     /* la boîte, un rien plus large que son meuble : son bord ne le rogne pas */

typedef struct { float centre[2], u[2], demi[2], bas, haut, a0, a1, b0, b1, z0, z1, loin, volume; int L, H, x, y, rx, ry, plein; } Boite;

/* Où le point se lit, vu de l'œil derrière la glace : dans son plan, et sa profondeur devant elle. */
static inline P3 vuDeLaGlace(const float *q, P3 p) {
  const P3 d = {p.x - q[0], p.y - q[1], p.z - q[2]};
  const float z = d.x * q[4] + d.y * q[5] + d.z * q[6], r = q[11] / fmaxf(0.05f, q[11] + z);
  return (P3){q[16] + (d.x * q[8] + d.y * q[9] + d.z * q[10] - q[16]) * r, q[17] + (d.x * q[12] + d.y * q[13] + d.z * q[14] - q[17]) * r, z};
}

static int dansLaBoite(const Boite *b, P3 p) {
  const float x = p.x - b->centre[0], z = p.z - b->centre[1];
  return p.y > b->bas - 0.02f && p.y < b->haut + 0.004f && fabsf(x * b->u[0] + z * b->u[1]) < b->demi[0] + 0.02f && fabsf(z * b->u[0] - x * b->u[1]) < b->demi[1] + 0.02f;
}

/* La tranche d'une vitre (voir `vitre`, modeles3d.ts) : plus mince qu'un doigt. Sans elle, la barre d'une douche flotte. */
static int estUnChant(P3 a, P3 b, P3 c) {
  const P3 u = {b.x - a.x, b.y - a.y, b.z - a.z}, v = {c.x - a.x, c.y - a.y, c.z - a.z}, w = {c.x - b.x, c.y - b.y, c.z - b.z};
  const P3 n = {u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x};
  const float l = fmaxf(u.x * u.x + u.y * u.y + u.z * u.z, fmaxf(v.x * v.x + v.y * v.y + v.z * v.z, w.x * w.x + w.y * w.y + w.z * w.z));
  return n.x * n.x + n.y * n.y + n.z * n.z < 0.012f * 0.012f * l;
}

static int parTaille(const void *a, const void *b) {
  const Boite *p = a, *q = b;
  const float u = (p->a1 - p->a0) * (p->b1 - p->b0), v = (q->a1 - q->a0) * (q->b1 - q->b0);
  return u < v ? 1 : u > v ? -1 : 0;
}
static int parDistance(const void *a, const void *b) { const float u = ((const Boite *)a)->loin, v = ((const Boite *)b)->loin; return u > v ? 1 : u < v ? -1 : 0; }

/* Les images rangées côte à côte, puis leurs reliefs ; rend la hauteur prise, ou 0 si elles débordent. */
static int ranger(Boite *b, int n, float pas) {
  int x = 0, y = 0, rangee = 0;
  for (int i = 0; i < 2 * n; i++) {
    Boite *o = &b[i % n];
    if (i < n) {
      o->L = ((int)ceilf((o->a1 - o->a0) / pas) + 2 * MARGE_TUILE + PAR_RELIEF - 1) / PAR_RELIEF * PAR_RELIEF;
      o->H = ((int)ceilf((o->b1 - o->b0) / pas) + 2 * MARGE_TUILE + PAR_RELIEF - 1) / PAR_RELIEF * PAR_RELIEF;
    }
    const int L = i < n ? o->L : o->L / PAR_RELIEF, H = i < n ? o->H : o->H / PAR_RELIEF;
    if (L > REFLET_COTE) return 0;
    if (x + L > REFLET_COTE) { x = 0; y += rangee; rangee = 0; }
    if (i < n) { o->x = x; o->y = y; } else { o->rx = x; o->ry = y; }
    x += L;
    if (H > rangee) rangee = H;
    if (y + rangee > REFLET_COTE) return 0;
  }
  return (y + rangee + 7) & ~7;
}

/* Le relief : à quelle profondeur est le meuble, moyenné, prolongé autour de lui, puis lissé. `fond` : celui de l'image. */
static void peindreLeRelief(const Boite *b, float recul, const float *fond, uint8_t *pixels) {
  const int l = b->L / PAR_RELIEF, h = b->H / PAR_RELIEF, pas = PAR_RELIEF * 2;
  float *z = malloc((size_t)l * h * 2 * sizeof(float));
  if (!z) return;
  float *autre = z + (size_t)l * h;
  for (int y = 0; y < h; y++) for (int x = 0; x < l; x++) {
    float somme = 0;
    int n = 0;
    for (int j = 0; j < pas; j++) for (int i = 0; i < pas; i++) { const float f = fond[((size_t)y * pas + j) * b->L * 2 + x * pas + i]; if (f > 0) { somme += 1 / f - recul; n++; } }
    z[y * l + x] = n ? fminf(1, fmaxf(0, (somme / n - b->z0) / (b->z1 - b->z0))) : -1;
  }
  /* Le vide prend la profondeur du plus proche : deux passes, l'aller et le retour. */
  for (int passe = 0; passe < 2; passe++) for (int k = 0; k < l * h; k++) {
    const int i = passe ? l * h - 1 - k : k, x = i % l, y = i / l, s = passe ? 1 : -1;
    if (z[i] >= 0) continue;
    float somme = 0;
    int n = 0;
    if (x + s >= 0 && x + s < l && z[i + s] >= 0) { somme += z[i + s]; n++; }
    if (y + s >= 0 && y + s < h && z[i + s * l] >= 0) { somme += z[i + s * l]; n++; }
    if (n) z[i] = somme / n;
  }
  for (int tour = 0; tour < 4; tour++) {
    const int s = tour & 1 ? l : 1;
    for (int y = 0; y < h; y++) for (int x = 0; x < l; x++) {
      const int i = y * l + x, d = tour & 1 ? y : x, n = tour & 1 ? h : l;
      autre[i] = 0.5f * z[i] + 0.25f * (z[d > 0 ? i - s : i] + z[d < n - 1 ? i + s : i]);
    }
    memcpy(z, autre, (size_t)l * h * sizeof(float));
  }
  for (int y = 0; y < h; y++) for (int x = 0; x < l; x++) pixels[((size_t)(b->ry + y) * REFLET_COTE + b->rx + x) * 4 + 3] = (uint8_t)(fmaxf(0, z[y * l + x]) * 255 + 0.5f);
  free(z);
}

/* La couleur d'un triangle, point par point : là, et ce qu'elle gagne en avançant. */
typedef struct { float c[3], x[3], y[3]; } Lavis;

/* Un meuble, seul, à deux points par côté de point : ses bords en sortent lissés. */
static void peindreLaBoite(Boite *b, int rang, const uint8_t *aQui, const float *vus, const float *meubles, int32_t nF, float pas, float recul, const uint8_t *encres, uint8_t *pixels) {
  const int L = b->L * 2, H = b->H * 2;
  int combien = 0;
  for (int32_t k = 0, r = 0; k + 8 <= nF;) {
    const int s = (int)meubles[k + 6], n = (int)meubles[k + 7];
    if (s <= 0 || n <= 0 || (int64_t)k + 8 + (int64_t)s * 8 + n > nF) break;
    for (int t = 0; t + 2 < n; t += 3) combien += aQui[r++] == rang;
    k += 8 + s * 8 + n;
  }
  float *fond = calloc((size_t)L * H, sizeof(float));
  int32_t *lequel = malloc((size_t)L * H * sizeof(int32_t));
  Lavis *lavis = malloc((size_t)(combien + 1) * sizeof(Lavis));
  if (!fond || !lequel || !lavis) { free(fond); free(lequel); free(lavis); return; }
  combien = 0;
  const float *vu = vus;
  const float u0 = b->a0 - MARGE_TUILE * pas, v0 = b->b0 - MARGE_TUILE * pas, par = 2 / pas;
  for (int32_t k = 0; k + 8 <= nF;) {
    const int s = (int)meubles[k + 6], n = (int)meubles[k + 7];
    if (s <= 0 || n <= 0 || (int64_t)k + 8 + (int64_t)s * 8 + n > nF) break;
    const float *idx = meubles + k + 8 + s * 8;
    for (int t = 0; t + 2 < n; t += 3, aQui++) {
      if (*aQui != rang) continue;
      const float *p[3];
      float X[3], Y[3];
      for (int i = 0; i < 3; i++) { p[i] = vu + (int)idx[t + i] * 6; X[i] = (p[i][0] - u0) * par; Y[i] = (p[i][1] - v0) * par; }
      const float det = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]);
      if (fabsf(det) < 1e-6f) continue;
      const int x0 = (int)fmaxf(0, floorf(fminf(X[0], fminf(X[1], X[2])) - 0.5f)), x1 = (int)fminf(L - 1, ceilf(fmaxf(X[0], fmaxf(X[1], X[2])) - 0.5f));
      const int y0 = (int)fmaxf(0, floorf(fminf(Y[0], fminf(Y[1], Y[2])) - 0.5f)), y1 = (int)fminf(H - 1, ceilf(fmaxf(Y[0], fmaxf(Y[1], Y[2])) - 0.5f));
      const float ax = (Y[1] - Y[2]) / det, ay = (X[2] - X[1]) / det, bx = (Y[2] - Y[0]) / det, by = (X[0] - X[2]) / det;
      Lavis *v = &lavis[combien];
      for (int h = 0; h < 3; h++) {
        const float u0 = p[0][3 + h], u1 = p[1][3 + h], u2 = p[2][3 + h];
        v->x[h] = ax * u0 + bx * u1 - (ax + bx) * u2; v->y[h] = ay * u0 + by * u1 - (ay + by) * u2;
        v->c[h] = u2 - v->x[h] * X[2] - v->y[h] * Y[2];
      }
      for (int y = y0; y <= y1; y++) {
        /* Ce que le triangle prend de cette ligne, d'un trait : chaque côté en retire un bout. */
        const float fy = y + 0.5f - Y[2], o = 0.5f - X[2], w0[3] = {ax * o + ay * fy, bx * o + by * fy, 1 - (ax + bx) * o - (ay + by) * fy}, dw[3] = {ax, bx, -ax - bx};
        float g = x0, d = x1;
        for (int c = 0; c < 3; c++) {
          if (dw[c] > 1e-9f) g = fmaxf(g, -w0[c] / dw[c]);
          else if (dw[c] < -1e-9f) d = fminf(d, -w0[c] / dw[c]);
          else if (w0[c] < 0) d = -1;
        }
        for (int x = (int)ceilf(g), fin = d < 0 ? -1 : (int)d; x <= fin; x++) {
          const float wa = w0[0] + dw[0] * x, wb = w0[1] + dw[1] * x, wc = 1 - wa - wb, pr = wa * p[0][2] + wb * p[1][2] + wc * p[2][2];
          const size_t m = (size_t)y * L + x;
          if (pr <= fond[m]) continue;
          fond[m] = pr;
          lequel[m] = combien;
        }
      }
      combien++;
    }
    vu += s * 6;
    k += 8 + s * 8 + n;
  }
  long couvert = 0;
  for (int y = 0; y < b->H; y++) for (int x = 0; x < b->L; x++) {
    float c[3] = {0, 0, 0};
    int vus4 = 0, qui[4];
    for (int q = 0; q < 4; q++) {
      const size_t m = (size_t)(y * 2 + (q >> 1)) * L + x * 2 + (q & 1);
      qui[q] = fond[m] > 0 ? lequel[m] : -1;
      vus4 += fond[m] > 0;
    }
    /* Presque partout, un seul triangle couvre le point : sa couleur ne se calcule qu'une fois. */
    const int uni = vus4 == 4 && qui[0] == qui[1] && qui[0] == qui[2] && qui[0] == qui[3];
    for (int q = 0; q < (uni ? 1 : 4); q++) {
      if (qui[q] < 0) continue;
      const Lavis *v = &lavis[qui[q]];
      const float fx = uni ? x * 2 + 1 : x * 2 + (q & 1) + 0.5f, fy = uni ? y * 2 + 1 : y * 2 + (q >> 1) + 0.5f;
      for (int h = 0; h < 3; h++) c[h] += fminf(1, fmaxf(0, v->c[h] + v->x[h] * fx + v->y[h] * fy)) * (uni ? 4 : 1);
    }
    if (!vus4) continue;
    uint8_t *o = pixels + ((size_t)(b->y + y) * REFLET_COTE + b->x + x) * 4;
    /* La couleur porte déjà sa part : entre le meuble et le vide, elle se fond sans liseré. */
    for (int h = 0; h < 3; h++) o[h] = encres[(int)(c[h] * 0.25f * ENCRES + 0.5f)];
    o[3] = (uint8_t)(vus4 * 255 / 4);
    couvert += vus4;
  }
  /* Une douche, une table : presque tout est vide, un relief lissé en tordrait les barres. Sa boîte suffit. */
  b->plein = couvert * 2 > (long)b->L * b->H * 4;
  if (b->plein) peindreLeRelief(b, recul, fond, pixels);
  free(fond);
  free(lequel);
  free(lavis);
}

/*
  L'image des meubles qu'un miroir voit, et leurs boîtes. `meubles`, `ambres` : ceux de `jour_finir`. Écrit dans le cadre
  le pas, combien de boîtes et la hauteur ; rend cette hauteur, 0 s'il n'y a rien à montrer.
  `pixels` : REFLET_COTE au carré, et ses réductions à la suite.
*/
int32_t jour_reflet(float *q, const float *meubles, int32_t nF, const float *ambres, const float *sols, int32_t nS, const float *emprises, int32_t nP, float *lieux, uint8_t *pixels) {
  int nT = 0;
  float y = 0;
  const float *sol = q[18] > 0 ? leSol(sols, nS, (int)q[15], &nT, &y) : NULL;
  Boite *b = sol && nP >= NOMBRES_EMPRISE ? malloc((size_t)(nP / NOMBRES_EMPRISE) * sizeof(Boite)) : NULL;
  if (!b) return 0;
  int n = 0;
  for (int32_t k = 0; k + NOMBRES_EMPRISE <= nP; k += NOMBRES_EMPRISE) {
    const float *e = emprises + k;
    if (e[6] < y - 0.3f || e[6] > y + 4) continue;
    /* Une porte est dans le mur : elle est de la pièce qu'elle regarde. */
    const float pousse = e[8] > 0 ? 0.25f : 0;
    if (!dansCeSol(sol, nT, e[0] - e[3] * pousse, e[1] + e[2] * pousse) && !(pousse > 0 && dansCeSol(sol, nT, e[0] + e[3] * pousse, e[1] - e[2] * pousse))) continue;
    Boite o = {.centre = {e[0], e[1]}, .u = {e[2], e[3]}, .demi = {e[4] + AISANCE, e[5] + AISANCE}, .bas = e[6] - AISANCE, .haut = e[7] + AISANCE, .a0 = 1e9f, .a1 = -1e9f, .b0 = 1e9f, .b1 = -1e9f, .z0 = 1e9f, .z1 = -1e9f};
    if (vuDeLaGlace(q, (P3){e[0], (e[6] + e[7]) / 2, e[1]}).z < TROP_PRES) continue;
    for (int i = 0; i < 8; i++) {
      const float a = i & 1 ? o.demi[0] : -o.demi[0], c = i & 2 ? o.demi[1] : -o.demi[1];
      const P3 p = vuDeLaGlace(q, (P3){e[0] + e[2] * a - e[3] * c, i & 4 ? o.haut : o.bas, e[1] + e[3] * a + e[2] * c});
      o.z0 = fminf(o.z0, p.z); o.z1 = fmaxf(o.z1, p.z);
      o.a0 = fminf(o.a0, p.x); o.a1 = fmaxf(o.a1, p.x); o.b0 = fminf(o.b0, p.y); o.b1 = fmaxf(o.b1, p.y);
    }
    if (o.z0 < -0.3f || o.a1 - o.a0 < 0.03f || o.b1 - o.b0 < 0.01f) continue;
    o.volume = o.demi[0] * o.demi[1] * (o.haut - o.bas);
    /* Un tapis passe sous tout le reste. */
    o.loin = hypotf(e[0] - q[0] + q[4] * q[11], e[1] - q[2] + q[6] * q[11]) + (e[7] - e[6] < 0.05f ? 100 : 0);
    b[n++] = o;
  }
  qsort(b, (size_t)n, sizeof(Boite), parTaille);
  if (n > BOITES_VUES) n = BOITES_VUES;
  qsort(b, (size_t)n, sizeof(Boite), parDistance);
  float pas = 0.0013f;
  int H = 0;
  while (n > 0 && pas < 0.02f && !(H = ranger(b, n, pas))) pas *= 1.08f;
  const size_t nV = (size_t)(nF / 8 + 1);
  float *vus = H ? malloc(nV * 6 * sizeof(float)) : NULL;
  uint8_t *aQui = H ? malloc((size_t)nF / 3 + 1) : NULL;
  if (!vus || !aQui) { free(vus); free(aQui); free(b); return 0; }
  uint8_t encres[ENCRES + 1];
  float clairs[256];
  for (int i = 0; i <= ENCRES; i++) { const float l = (float)i / ENCRES; encres[i] = (uint8_t)((l <= 0.0031308f ? l * 12.92f : 1.055f * powf(l, 1 / 2.4f) - 0.055f) * 255 + 0.5f); }
  for (int i = 0; i < 256; i++) { const float l = i / 255.0f; clairs[i] = l <= 0.04045f ? l / 12.92f : powf((l + 0.055f) / 1.055f, 2.4f); }
  float *vu = vus;
  uint8_t *qui = aQui;
  for (int32_t k = 0; k + 8 <= nF;) {
    const float *e = meubles + k;
    const int code = (int)e[0] % 100, s = (int)e[6], m = (int)e[7];
    k += 8;
    if (s <= 0 || m <= 0 || (int64_t)k + (int64_t)s * 8 + m > nF) break;
    const float *v = meubles + k, *idx = v + s * 8;
    k += s * 8 + m;
    /* Ni vitre, ni ombre peinte ; d'un verre, sa tranche seule ; une autre glace n'est qu'un gris clair. */
    const int invisible = code == 6 || code == 9, glace = e[5] >= 0.99f;
    float t3[3];
    for (int a = 0; a < 3; a++) { const float t = fmaxf(0, glace ? 0.76f : e[1 + a]); t3[a] = (t <= 0.04045f ? t / 12.92f : powf((t + 0.055f) / 1.055f, 2.4f)) * (code == 1 ? 0.9f : code == 3 ? 0.4f : 1); }
    if (!invisible) for (int i = 0; i < s; i++) {
      const float *w = v + i * 8;
      const P3 p = vuDeLaGlace(q, pt(w));
      float *o = vu + i * 6;
      const float jour = code == 5 || code == 3 ? 1 : w[6] * (0.86f + 0.14f * w[4]), a = code == 5 ? 0 : ambres[i];
      o[0] = p.x; o[1] = p.y; o[2] = 1 / fmaxf(0.05f, q[11] + p.z);
      o[3] = t3[0] * jour; o[4] = t3[1] * jour * (1 - 0.14f * a); o[5] = t3[2] * jour * (1 - 0.34f * a);
    }
    for (int t = 0; t + 2 < m; t += 3) {
      int mien = 255;
      if (!invisible) {
        const float *a = v + (int)idx[t] * 8, *c = v + (int)idx[t + 1] * 8, *d = v + (int)idx[t + 2] * 8;
        const P3 g = {(a[0] + c[0] + d[0]) / 3, (a[1] + c[1] + d[1]) / 3, (a[2] + c[2] + d[2]) / 3};
        if (code != 3 || estUnChant(pt(a), pt(c), pt(d))) for (int i = 0; i < n; i++) if (dansLaBoite(&b[i], g) && (mien == 255 || b[i].volume < b[mien].volume)) mien = i;
      }
      *qui++ = (uint8_t)mien;
    }
    vu += s * 6;
    ambres += s;
  }
  memset(pixels, 0, (size_t)REFLET_COTE * H * 4);
  for (int k = 0; k < n; k++) {
    peindreLaBoite(&b[k], k, aQui, vus, meubles, nF, pas, q[11], encres, pixels);
    float *o = lieux + k * NOMBRES_LIEU;
    o[0] = b[k].centre[0]; o[1] = b[k].centre[1]; o[2] = b[k].u[0]; o[3] = b[k].u[1];
    o[4] = b[k].demi[0]; o[5] = b[k].demi[1]; o[6] = b[k].bas; o[7] = b[k].haut;
    o[8] = b[k].x + MARGE_TUILE - b[k].a0 / pas; o[9] = b[k].y + MARGE_TUILE - b[k].b0 / pas; o[10] = b[k].plein ? b[k].rx - (float)b[k].x / PAR_RELIEF : -1e4f; o[11] = b[k].ry - (float)b[k].y / PAR_RELIEF;
  }
  /* Vu de loin, le miroir lit une image réduite : un robinet ne clignote pas. */
  uint8_t *de = pixels;
  int l = REFLET_COTE, h = H;
  for (int r = 1; r < REFLET_ETAGES; r++) {
    uint8_t *vers = de + (size_t)l * h * 4;
    for (int j = 0; j < h / 2; j++) for (int i = 0; i < l / 2; i++) {
      const uint8_t *a = de + ((size_t)j * 2 * l + i * 2) * 4, *c = a + (size_t)l * 4;
      uint8_t *o = vers + ((size_t)j * (l / 2) + i) * 4;
      for (int t = 0; t < 3; t++) o[t] = encres[(int)((clairs[a[t]] + clairs[a[4 + t]] + clairs[c[t]] + clairs[c[4 + t]]) * 0.25f * ENCRES + 0.5f)];
      o[3] = (uint8_t)((a[3] + a[7] + c[3] + c[7] + 2) / 4);
    }
    de = vers; l /= 2; h /= 2;
  }
  free(vus); free(aQui); free(b);
  q[3] = pas; q[7] = (float)n; q[19] = (float)H;
  return H;
}
