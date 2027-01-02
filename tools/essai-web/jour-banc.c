/* Le jour de la visite, hors de l'iPhone : le vrai fichier du module, nourri par l'entrée standard (voir jour.js). */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>
void *jour_ouvrir(const float *, int32_t, const float *, int32_t, const float *, int32_t, const float *, int32_t, const float *, int32_t);
void jour_soir(void *);
void jour_part(void *, int32_t, int32_t, int32_t);
void jour_relier(void *);
int32_t jour_largeur(void *), jour_hauteur(void *), jour_points(void *);
void jour_finir(void *, uint8_t *, float *, const float *, float *, const float *, float *, int32_t, float *);
int32_t jour_salles(void *, const uint8_t *, const float *, const float *, const float *, int32_t, const float *, float *);
int32_t jour_miroirs(const float *, int32_t, const float *, int32_t, float *, int32_t);
int32_t jour_reflet(float *, const float *, int32_t, const float *, const float *, int32_t, const float *, int32_t, float *, uint8_t *);
void jour_liberer(void *);
static double ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
int main(int c, char **a) {
  int32_t n[6];
  float *v[6];
  if (fread(n, 4, 6, stdin) != 6) return 2;
  for (int k = 0; k < 6; k++) { v[k] = malloc(n[k] * 4 + 4); if (fread(v[k], 4, n[k], stdin) != (size_t)n[k]) return 2; }
  double t0 = ms();
  void *j = jour_ouvrir(v[0], n[0], v[1], n[1], v[2], n[2], v[3], n[3], v[4], n[4]);
  if (!j) return 3;
  if (c > 1 && a[1][0] == 's') jour_soir(j);
  double t1 = ms();
  for (int k = 0; k < 7; k++) jour_part(j, 0, k, 7);
  jour_relier(j);
  double t2 = ms();
  for (int k = 0; k < 7; k++) jour_part(j, 1, k, 7);
  double t3 = ms();
  int32_t t[3] = {jour_largeur(j), jour_hauteur(j), jour_points(j)};
  uint8_t *p = malloc((size_t)t[0] * t[1] * 4);
  float *uM = calloc(n[0] / 12 * 6 + 1, 4), *uS = calloc(n[1] + 1, 4);
  float *am = calloc(n[2] / 8 + 1, 4);
  jour_finir(j, p, uM, v[0], uS, v[1], v[2], n[2], am);
  float *sa = calloc(n[1] / 15 * 15 + 15, 4);
  int32_t ns = jour_salles(j, p, v[0], uM, v[1], n[1], uS, sa);
  double t4 = ms();
  float ca[8 * 20];
  int32_t nr = jour_miroirs(v[2], n[2], v[1], n[1], ca, 8);
  uint8_t *vus[8];
  float *lieux[8];
  for (int k = 0; k < nr; k++) { vus[k] = malloc(1024 * 1024 * 6); lieux[k] = calloc(8 * 12, 4); if (!jour_reflet(ca + k * 20, v[2], n[2], am, v[1], n[1], v[5], n[5], lieux[k], vus[k])) ca[k * 20 + 18] = ca[k * 20 + 19] = 0; }
  double t5 = ms();
  fprintf(stderr, "%d points, image %dx%d ; ranger %.0f ms, baies et lampes %.0f, piece %.0f, finir %.0f, %d miroirs %.0f\n", t[2], t[0], t[1], t1 - t0, t2 - t1, t3 - t2, t4 - t3, nr, t5 - t4);
  fwrite(t, 4, 3, stdout); fwrite(p, 4, (size_t)t[0] * t[1], stdout);
  fwrite(uM, 4, n[0] / 12 * 6, stdout); fwrite(uS, 4, n[1], stdout); fwrite(v[2], 4, n[2], stdout); fwrite(am, 4, n[2] / 8, stdout);
  fwrite(&ns, 4, 1, stdout); fwrite(sa, 4, ns * 15, stdout);
  fwrite(&nr, 4, 1, stdout); fwrite(ca, 4, nr * 20, stdout);
  for (int k = 0; k < nr; k++) { fwrite(lieux[k], 4, 8 * 12, stdout); int l = ca[k * 20 + 18], h = ca[k * 20 + 19]; fwrite(vus[k], 4, (size_t)l * h * 85 / 64, stdout); }
  jour_liberer(j);
  return 0;
}
