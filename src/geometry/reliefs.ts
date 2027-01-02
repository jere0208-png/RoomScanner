/**
 * CE QUE LE SCAN A VU DU RELIEF, EN NOMBRES.
 *
 * Relevé du patron : « le lidar ne voit pas les retours placo, coffres de
 * volets roulants, alors qu'un lidar est censé voir ça ». L'app ne disait ni
 * ce qu'elle avait cherché, ni pourquoi elle n'avait rien trouvé : un coffre
 * refusé, un mur jamais balayé et un capteur éteint donnaient le même silence.
 *
 * Ce bilan part avec le journal et le diagnostic. Des nombres, jamais de
 * géométrie : ni place, ni cote, ni nom de pièce.
 */
import type { FilDuRelief, HautDeBaie, HautDeMur, MesuresDuScan, ReprisesDuScan, RetourDuMur, ScanResult } from 'react-native-room-scan';
import { bilanDesPlateaux, type BilanDesPlateaux } from './cuisineRelevee';
import { DOUTES, lireLeProfil, type RaisonDuProfil } from './coffreLidar';
import type { Ecarte } from './retoursPoses';

export interface BilanDesReliefs {
  /** Portes, fenêtres et passages du relevé. */
  baies: number;
  coffres: number;
  /** Pourquoi les autres n'en portent pas ; « nonVu » compte aussi les baies sans un seul point. */
  ecartes: Partial<Record<RaisonDuProfil, number>>;
  /** Le haut de chaque baie, tranché (`geometry/hautDeBaie`) ; absent d'un relevé d'avant. */
  hauts?: BilanDesHauts;
  /** Les retours de placo lus dans la profondeur (`geometry/retours`) ; absent d'un relevé d'avant. */
  retours?: BilanDesRetours;
  /** Le haut des murs arrêtés trop bas (`geometry/hautDesMurs`) ; absent s'il n'y en avait pas. */
  murs?: BilanDuHautDesMurs;
  /** Les plans de travail lus, et pourquoi aucune plaque n'y est (`geometry/plaqueDeCuisson`) ; absent d'un relevé d'avant. */
  plans?: BilanDesPlateaux;
}

/** Combien de murs lus, de retours, et pourquoi les autres ne se dessinent pas. Des cotes de retours, jamais leur place. */
export interface BilanDesRetours {
  murs: number;
  pasRegardes: number;
  saillies: number;
  refends: number;
  /** Les façades coulissantes reconnues (mm). */
  facades?: { largeur: number; panneaux: number; decalage: number }[];
  raisons: Record<string, number>;
  /** Tremblement médian du mur nu (mm). */
  tremble?: number;
  /** Largeur et avancée (mm) ; `raison` : il n'est pas posé. */
  mesures: { largeur: number; avance: number; raison?: string }[];
  /** Posés à blanc, après l'affichage (`geometry/retoursPoses`) : combien tiendraient au plan, pourquoi pas les autres. */
  poses?: number;
  ecartes?: Partial<Record<Ecarte, number>>;
  /** Ce que cette lecture a coûté sur cet iPhone (ms) : en tout, et le plus long moment sans rendre la main. */
  calcul?: number;
  pire?: number;
}

/** Les murs dont on a lu le haut : arrêtés sous leur plafond, ou avec quelque chose qui y pend. */
export interface BilanDuHautDesMurs {
  coffre: number;
  plafond: number;
  pente: number;
  pasVu: number;
  /** De quoi régler le lecteur sur un vrai iPhone : longueurs en mm, parts en %, `plein` en dixièmes. Aucune place. */
  mesures: { etat: HautDeMur['etat']; raison?: HautDeMur['raison']; plafond?: number; avance?: number; hauteur?: number; plis?: number; niveau?: number; etale?: number; tremble?: number; deTrop?: number; vus?: number; milieu?: number; plein?: number; dessous?: number; face?: number }[];
}

/**
 * COFFRE, RIEN, DOUTE, PAS REGARDÉ : quatre comptes, et pourquoi. « Regardé,
 * rien » et « pas regardé » ne se confondent jamais. `mesures` : ce qui a
 * emporté chaque décision, pour régler le lecteur sur un vrai iPhone — ni
 * place, ni largeur de la baie, ni nom.
 */
export interface BilanDesHauts {
  coffre: number;
  rien: number;
  doute: number;
  pasRegarde: number;
  raisons: Record<string, number>;
  mesures: {
    etat: HautDeBaie['etat'];
    raison?: HautDeBaie['raison'];
    /** Largeur vue au-dessus (%), avancée et plis (mm), dessous vu (%), pente des bords (‰), points de la face. */
    vu: number;
    avance?: number;
    plis?: number;
    dessous?: number;
    pente?: number;
    face?: number;
    /** Le tremblement du mur, la hauteur de l'avancée, ce qu'elle déborde, la largeur de sa marche (mm). */
    tremble?: number;
    hauteur?: number;
    deborde?: number;
    marche?: number;
    accord?: boolean;
    regard?: HautDeBaie['regard'];
  }[];
}

const HAUTS_MAX = 40;
const mm = (x: number) => Math.round(x * 1000);

export function bilanDesHauts(hauts: Record<string, HautDeBaie>): BilanDesHauts {
  const out: BilanDesHauts = { coffre: 0, rien: 0, doute: 0, pasRegarde: 0, raisons: {}, mesures: [] };
  for (const h of Object.values(hauts)) {
    out[h.etat]++;
    if (h.raison) out.raisons[h.raison] = (out.raisons[h.raison] ?? 0) + 1;
    if (out.mesures.length >= HAUTS_MAX) continue;
    const p = h.preuves;
    out.mesures.push({
      etat: h.etat,
      ...(h.raison ? { raison: h.raison } : {}),
      vu: Math.round(h.vu * 100),
      ...(p
        ? {
            avance: mm(p.avance), plis: mm(p.plis), dessous: Math.round(p.dessous * 100), pente: mm(p.pente), face: p.face,
            tremble: mm(p.tremble), hauteur: mm(p.hauteur), deborde: mm(p.deborde), ...(p.marche === undefined ? {} : { marche: mm(p.marche) }),
          }
        : {}),
      ...(h.accord !== undefined ? { accord: h.accord } : {}),
      ...(h.regard ? { regard: h.regard } : {}),
    });
  }
  return out;
}

export function bilanDuHautDesMurs(murs: readonly HautDeMur[]): BilanDuHautDesMurs {
  const out: BilanDuHautDesMurs = { coffre: 0, plafond: 0, pente: 0, pasVu: 0, mesures: [] };
  for (const { etat, raison, plafond, preuves: p } of murs) {
    out[etat]++;
    if (out.mesures.length >= HAUTS_MAX) continue;
    out.mesures.push({
      etat,
      ...(raison ? { raison } : {}),
      ...(plafond === undefined ? {} : { plafond: mm(plafond) }),
      ...(p
        ? {
            avance: mm(p.avance), hauteur: mm(p.hauteur), plis: mm(p.plis), etale: Math.round(p.etale * 1e4) / 10, tremble: Math.round(p.tremble * 1e4) / 10, deTrop: Math.round(p.deTrop * 1e4) / 10, niveau: Math.round(p.niveau * 100), vus: Math.round(p.vus * 100),
            milieu: Math.round(p.milieu * 100), plein: Math.round(p.plein * 10), dessous: p.dessous, face: p.face,
          }
        : {}),
    });
  }
  return out;
}

export function bilanDesRetours(murs: readonly RetourDuMur[]): BilanDesRetours {
  const lus = murs.flatMap((m) => m.retours);
  const doutes = murs.flatMap((m) => m.doutes);
  const facades = murs.flatMap((m) => m.facades ?? []);
  const raisons: Record<string, number> = {};
  for (const d of doutes) raisons[d.raison] = (raisons[d.raison] ?? 0) + 1;
  const t = murs.flatMap((m) => (m.tremble === undefined ? [] : [m.tremble])).sort((a, b) => a - b);
  return {
    murs: murs.length,
    pasRegardes: murs.filter((m) => m.etat === 'pasRegarde').length,
    saillies: lus.filter((x) => x.type === 'saillie').length,
    refends: lus.filter((x) => x.type === 'refend').length,
    ...(facades.length ? { facades: facades.map((f) => ({ largeur: mm(f.a - f.de), panneaux: f.panneaux, decalage: mm(f.decalage) })) } : {}),
    raisons,
    ...(t.length > 0 ? { tremble: mm(t[Math.floor(t.length / 2)]) } : {}),
    mesures: [
      ...lus.map((x) => ({ largeur: mm(x.a - x.de), avance: mm(x.avance) })),
      ...doutes.map((x) => ({ largeur: mm(x.largeur), avance: mm(x.avance), raison: x.raison })),
    ].slice(0, HAUTS_MAX),
  };
}

export function bilanDesReliefs(r: Pick<ScanResult, 'surfaces' | 'dessus' | 'hauts' | 'retours' | 'objects' | 'rooms' | 'hautsDesMurs'>): BilanDesReliefs {
  const baies = (r.surfaces ?? []).filter((s) => s.type !== 'wall');
  const plans = bilanDesPlateaux(r.rooms?.length ? r.rooms.flatMap((x) => x.objects ?? []) : r.objects ?? []);
  const out: BilanDesReliefs = {
    baies: baies.length, coffres: 0, ecartes: {},
    ...(r.retours ? { retours: bilanDesRetours(r.retours) } : {}),
    ...(r.hautsDesMurs?.length ? { murs: bilanDuHautDesMurs(r.hautsDesMurs) } : {}),
    ...(plans ? { plans } : {}),
  };
  if (r.hauts) {
    const hauts = bilanDesHauts(r.hauts);
    return { ...out, coffres: hauts.coffre, hauts };
  }
  for (const b of baies) {
    const p = r.dessus?.[b.id];
    const lu = p ? lireLeProfil(p) : { coffre: null, raison: 'nonVu' as const };
    if (lu.coffre) out.coffres++;
    else if (lu.raison) out.ecartes[lu.raison] = (out.ecartes[lu.raison] ?? 0) + 1;
  }
  return out;
}

const POURQUOI: Record<string, string> = {
  ios: 'iOS 17 est nécessaire',
  appareil: 'cet iPhone ne sait pas le faire',
  inconnue: 'RoomPlan n’a pas laissé lire sa configuration',
  chaleur: 'l’iPhone chauffait',
  suivi: 'le suivi ne revenait pas',
  images: 'la caméra ralentissait',
  memoire: 'la mémoire manquait',
  relances: 'trop de reprises',
  raccord: 'l’iPhone bougeait trop pour l’allumer sans perdre sa place',
  ecrase: 'RoomPlan l’a repris à chaque fois',
  panne: 'la session était tombée',
  plantage: 'l’app s’était fermée pendant un scan',
  // Les mots de la chronologie (`ChronologieDuRelief`), quand la règle n'en dit rien.
  depart: 'RoomPlan n’a jamais annoncé son départ',
  image: 'aucune image de la caméra',
  configuration: 'RoomPlan n’a pas laissé lire sa configuration',
  attente: 'la demande n’a pas eu le temps de partir',
  refuse: 'l’iPhone n’a pas pris la demande',
  repris: 'RoomPlan a remis sa configuration par-dessus',
  sansSuivi: 'l’iPhone ne se repérait pas encore',
  court: 'le scan était trop court pour conclure',
  muet: 'demandé et gardé, mais l’iPhone n’a rien rendu',
  muetRoomPlan: 'RoomPlan le dit allumé, mais ne rend rien',
  perdu: 'vu pendant le scan, disparu à la fin',
  fin: 'l’image de fin manquait',
};
/** Le haut d'une baie : pourquoi pas regardé, ou pourquoi pas posé. */
const HAUT: Record<string, string> = {
  horsChamp: 'jamais dans l’image',
  loin: 'de trop loin',
  vite: 'trop vite',
  sansPoint: 'l’iPhone n’y a rien lu de sûr',
  cote: 'côté de la pièce inconnu',
  sansDessous: 'sans dessous visible',
  boite: 'peut-être un climatiseur ou un meuble',
  irregulier: 'trop peu de points',
  profond: 'plus de 30 cm',
  maillageSeul: 'vu par le maillage seul',
  moyens: 'l’iPhone n’en était sûr qu’à moitié',
  deborde: 'plus large que la baie',
  plis: 'le relevé a bougé',
};
/** Un retour de placo : pourquoi il n'est pas dessiné. */
const RETOUR_NON_POSE: Record<string, string> = {
  placard: 'peut-être un placard',
  irregulier: 'face irrégulière',
  sansJoue: 'côtés non vus',
  baie: 'sur une baie',
  meuble: 'un meuble',
  rideau: 'peut-être un rideau',
  coulissant: 'un panneau coulissant',
  detache: 'le mur se voit derrière',
  unSeulEndroit: 'vu d’un seul endroit',
  incomplet: 'vu en partie',
};
/** Un retour lu, qui ne tient pas au plan. */
const RETOUR_ECARTE: Record<Ecarte, string> = {
  place: 'mur non retrouvé',
  dejaLa: 'déjà là',
  angle: 'angle ouvert',
  contour: 'la pièce ne tenait plus',
};
/** Ce qui avançait en haut d'un mur, et n'a pas été pris pour un coffre. */
const HAUT_DU_MUR: Record<string, string> = {
  plis: 'des plis', sansDessous: 'dessous pas vu', creux: 'dessous creux', descend: 'descend plus bas',
  court: 'trop court', mince: 'trop mince', decale: 'décalé', meuble: 'comme un meuble', flou: 'trop flou',
};
const PLANS = ['aucun plan', 'plans horizontaux', 'plans verticaux', 'tous les plans'];
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Rien n'en est tracé : ce que le plan en aurait pris. */
function direLesPoses(poses: number, ecartes: Partial<Record<Ecarte, number>>): string {
  const causes = (Object.keys(ecartes) as Ecarte[]).map((x) => `${ecartes[x]} : ${RETOUR_ECARTE[x]}`);
  return `non tracés, ${poses} tiendrai${poses > 1 ? 'en' : ''}t au plan${causes.length ? ` (${causes.join(', ')})` : ''}`;
}

/** Un scan sans relief dit la raison exacte, puis les temps qui la prouvent. */
function direLeFil(f: FilDuRelief): string[] {
  const s = (d: number) => `${(d / 10).toFixed(1).replace('.', ',')} s`;
  const t = f.temps;
  const quand = (nom: string, cle: string) => (t[cle] === undefined ? [] : [`${nom} ${s(t[cle])}`]);
  return [
    ...(f.raison === 'lu' ? [] : [`Reliefs non lus : ${POURQUOI[f.raison] ?? f.raison}`]),
    [
      `Scan ${s(f.duree)}`,
      ...quand('image', 'image'),
      ...quand('repérage', 'suivi'),
      ...quand('relief demandé', 'demande'),
      ...(f.pertes > 0 ? [`repris ${f.pertes} fois`] : []),
      ...(t.ancre === undefined ? ['aucun relief'] : quand('relief', 'ancre')),
      t.profondeurAvant !== undefined
        ? 'profondeur sans notre demande'
        : t.profondeurApres !== undefined
          ? 'profondeur après notre demande'
          : 'aucune profondeur',
    ].join(' · '),
  ];
}

/** Après un appel ou une pause : ARKit s'est-il retrouvé, et les passages vont-ils ensemble ? */
function direLesReprises(r: ReprisesDuScan): string[] {
  const v = (n: number) => String(n).replace('.', ',');
  const mot = { absent: 'sans image', demarre: 'repart de zéro', relocalise: 'se cherche', limite: 'suivi limité', normal: 'suivi' };
  const out = (r.retours ?? []).map((x) =>
    [
      `${x.cause === 'fond' ? `Retour après ${x.absence} s` : 'Reprise après une pause'} : ${x.suivi.map((s) => `${mot[s.etat]} ${v(s.a)} s`).join(', ') || 'rien vu'}`,
      ...(x.retrouve ? ['s’est retrouvé'] : []),
      x.saut > 50 ? `origine déplacée de ${x.saut} cm` : `origine en place (${x.saut} cm)`,
    ].join(' · '),
  );
  const k = r.raccord;
  if (k) {
    const issues = {
      retrouve: 'pièce d’avant reconnue, même origine',
      saut: 'pièce d’avant reconnue, puis origine perdue',
      delai: 'pièce d’avant pas reconnue, origine neuve',
      coupe: 'interrompu avant de l’avoir reconnue',
      sansCarte: 'pas de carte de la pièce d’avant, origine neuve',
    };
    const o = k.origine;
    const perdue = { saut: 'elle a sauté', tour: 'elle a tourné', trou: 'trop longtemps sans image', zero: 'ARKit est reparti de zéro' };
    out.push(
      [
        ...(k.issue ? [`Raccord : ${issues[k.issue]}${k.attente === undefined ? '' : ` (${v(k.attente)} s)`}`] : []),
        ...(o ? [`origine suivie ${o.duree} s : ${o.saut} cm, ${o.tour}°, ${v(o.trou)} s sans image${o.raison ? `, ${perdue[o.raison]}` : ''}`] : []),
        k.points === undefined ? `pas de carte pour la pièce suivante${k.refus === undefined ? '' : ` (ARKit ${k.refus})`}` : `carte pour la pièce suivante : ${k.points} points`,
      ].join(' · '),
    );
  }
  if (r.reunion) {
    const dit = {
      gardee: 'gardés',
      refusee: 'refusés',
      travers: 'écartés, une pièce en travers',
      biais: 'écartés, une cloison de biais',
      recouvre: 'écartés, deux pièces l’une sur l’autre',
      origines: 'à côté, pas la même origine',
      etage: 'à côté, d’un autre étage',
    };
    out.push(
      [
        `Passages réunis par l’iPhone : ${dit[r.reunion]}${r.erreur ? ` (${r.erreur})` : ''}`,
        ...(r.mondes === undefined ? [] : [pluriel(r.mondes, 'origine')]),
        ...(r.ensemble ? ['livrés ensemble quand même'] : []),
        ...(r.reconnus === undefined ? [] : [`${r.reconnus} % des murs reconnus`]),
        ...(r.passages ?? []).map(
          (p, i) =>
            `${i + 1} et ${i + 2}${p.coupe ? ', coupés' : ''} : ${v(p.commun)} m de mur commun, ${p.travers} % en travers, ouvertures ${pluriel(p.memes, 'pareille')} et ${pluriel(p.contraires, 'contraire')}${p.porte ? `, porte commune à ${p.porte[0]} cm près, mur de ${p.porte[1]} cm` : ''}`,
        ),
      ].join(' · '),
    );
  }
  return out;
}

/** Les lignes du Diagnostic : le relief, les images, les deux matières, les coffres. */
export function phrasesDesMesures(m?: MesuresDuScan, b?: BilanDesReliefs, attentePlan?: number): string[] {
  const out: string[] = [];
  if (m) {
    const r = m.relief;
    const qui = r.par === 'roomplan' ? 'allumé par RoomPlan' : r.par === 'echoplan' ? 'allumé par EchoPlan' : 'jamais allumé';
    const relief = [`Relief ${qui}`];
    if (r.eteint) relief.push(`éteint à la fin : ${POURQUOI[r.eteint] ?? r.eteint}`);
    relief.push(r.premiereAncre === undefined ? 'aucune ancre reçue' : `première ancre à ${r.premiereAncre} s`);
    if (r.plans !== undefined) relief.push(PLANS[r.plans] ?? `plans ${r.plans}`);
    relief.push(`profondeur ${r.profondeur} %`);
    if (r.plantages) relief.push(`app fermée ${r.plantages > 1 ? `aux ${r.plantages} scans` : 'au scan'} d’avant`);
    out.push(relief.join(' · '));
    if (r.fil) out.push(...direLeFil(r.fil));
    const i = m.images;
    out.push(
      [
        `Écran ${i.mediane} images/s`,
        `${i.perdues} perdues sur ${i.affichees + i.perdues}`,
        `${pluriel(i.arrets, 'arrêt')}, pire ${i.pireArret} ms`,
        `caméra ${i.camera} sur ${i.cameraAttendue}`,
        ...(m.ecranFilme ? ['écran filmé'] : []),
      ].join(' · '),
    );
    const a = m.habillage;
    if (a) {
      const cadence = [
        ...(a.imagesAvec !== undefined ? [`${a.imagesAvec} images/s allumée`] : []),
        ...(a.imagesSans !== undefined ? [`${a.imagesSans} éteinte`] : []),
      ];
      const ms = (n: number) => String(n).replace('.', ',');
      out.push(
        [
          a.retire === 'panne'
            ? 'Pièce qui s’allume : éteinte, le scan d’avant s’est arrêté net'
            : a.retire
            ? `Pièce qui s’allume : retirée à ${a.retireA ?? 0} s, ${{ ecran: 'écran lent', couche: 'elle ralentissait l’écran', camera: 'caméra lente', chaleur: 'iPhone chaud' }[a.retire]}`
            : a.allume
              ? 'Pièce qui s’allume : gardée jusqu’au bout'
              : 'Pièce qui s’allume : coupée',
          `${pluriel(a.elements, 'élément')} en ${a.vagues} fois`,
          ...(a.endroits ? [`${a.endroitsLus ?? 0} endroit${(a.endroitsLus ?? 0) > 1 ? 's' : ''} lu${(a.endroitsLus ?? 0) > 1 ? 's' : ''} sur ${a.endroits} montré${a.endroits > 1 ? 's' : ''}`] : []),
          ...cadence,
          ...(a.temps !== undefined ? [`${ms(a.temps)} ms par image, pire ${ms(a.pireTemps ?? a.temps)}`] : []),
        ].join(' · '),
      );
      if (a.noms?.length) out.push(`Noms dits : ${a.noms.join(', ')}`);
      if (a.suites?.length) {
        const quoi = { dessus: 'dessus de baie', angle: 'angle', trou: 'mur manquant', plafond: 'plafond' };
        const fin = { lu: 'lu', bloque: 'plus de progrès', dehors: 'hors de l’image', long: 'trop long', coupe: 'scan arrêté' };
        out.push(
          `Endroits : ${a.suites.map((s) => `${quoi[s.quoi]} à ${s.a} s, ${ms(s.duree)} s, ${s.lu} % (${fin[s.fin]})`).join(' · ')}`,
        );
      }
    }
    const secondes = (ms: number) => (ms / 1000).toFixed(1).replace('.', ',');
    const temps = [
      ...(i.relance?.affichees ? [`Départ du relief : pire arrêt ${i.relance.pireArret} ms`] : []),
      ...(m.attente !== undefined ? [`« Terminer » : relevé en ${secondes(m.attente)} s`] : []),
      ...(attentePlan !== undefined ? [`plan en ${secondes(attentePlan)} s`] : []),
    ];
    if (temps.length > 0) out.push(temps.join(' · '));
    if (m.reprises) out.push(...direLesReprises(m.reprises));
    const l = m.lecture;
    if (l) {
      const dire = (nom: string, x: { relief: number; vus: number; dessusDesBaies: number }) =>
        `${nom} ${x.relief} en relief sur ${x.vus} vus (${x.dessusDesBaies} au-dessus des baies)`;
      out.push(`Carreaux de mur : ${dire('maillage', l.maillage)} · ${dire('profondeur', l.profondeur)}`);
      const p = l.memoire;
      if (p) {
        out.push(
          `Profondeur : ${p.confiance[0]} % sûre, ${p.confiance[1]} % moyenne, ${p.confiance[2]} % douteuse · ${pluriel(p.prises, 'image')}${p.rapides ? ` (et ${p.rapides} en tournant trop vite, jetée${p.rapides > 1 ? 's' : ''})` : ''} · ${Math.round(p.octets / 1e6)} Mo${p.refus > 0 ? ' · mémoire pleine' : ''}`,
        );
      }
    }
  }
  if (b?.hauts && b.baies > 0) {
    const h = b.hauts;
    const dire = (etat: HautDeBaie['etat'], un: string, plusieurs: string) => {
      const n = h[etat];
      if (n === 0) return [];
      const causes = [...new Set(h.mesures.filter((x) => x.etat === etat).map((x) => HAUT[x.raison ?? '']).filter(Boolean))];
      return [`${n} ${n > 1 ? plusieurs : un}${etat !== 'rien' && causes.length > 0 ? ` (${causes.join(', ')})` : ''}`];
    };
    out.push(
      [
        `Haut de ${pluriel(b.baies, 'baie')} : ${pluriel(h.coffre, 'coffre')}`,
        ...dire('rien', 'regardée, rien', 'regardées, rien'),
        ...dire('doute', 'avancée non posée', 'avancées non posées'),
        ...dire('pasRegarde', 'pas regardée', 'pas regardées'),
      ].join(' · '),
    );
  } else if (b && b.baies > 0) {
    const nonVu = b.ecartes.nonVu ?? 0;
    // Quelque chose avance, sans être sûr : un rideau, un climatiseur, un meuble.
    const doutes = [...DOUTES].reduce((n, r) => n + (b.ecartes[r] ?? 0), 0);
    const autres = b.baies - b.coffres - nonVu - doutes;
    out.push(
      [
        `Coffres : ${b.coffres} ${b.coffres > 1 ? 'vus' : 'vu'} pour ${pluriel(b.baies, 'baie')}`,
        ...(doutes > 0 ? [`${doutes} avancée${doutes > 1 ? 's' : ''} non posée${doutes > 1 ? 's' : ''}`] : []),
        ...(autres > 0 ? [`${autres} sans saillie retenue`] : []),
        ...(nonVu > 0 ? [`${nonVu} non lue${nonVu > 1 ? 's' : ''}`] : []),
      ].join(' · '),
    );
  }
  const w = b?.murs;
  if (w) {
    const n = w.coffre + w.plafond + w.pente + w.pasVu;
    const causes = [...new Set(w.mesures.map((x) => HAUT_DU_MUR[x.raison ?? '']).filter(Boolean))];
    out.push(
      [
        `Haut de ${pluriel(n, 'mur')} : ${pluriel(w.coffre, 'coffre')}`,
        ...(w.plafond > 0 ? [`${w.plafond} au plafond${causes.length > 0 ? ` (non posé : ${causes.join(', ')})` : ''}`] : []),
        ...(w.pente > 0 ? [`${w.pente} en pente`] : []),
        ...(w.pasVu > 0 ? [`${w.pasVu} trop peu vu${w.pasVu > 1 ? 's' : ''}`] : []),
      ].join(' · '),
    );
  }
  const p = b?.retours;
  if (p && p.murs > 0) {
    const doutes = Object.values(p.raisons).reduce((n, x) => n + x, 0);
    const causes = Object.keys(p.raisons).map((x) => RETOUR_NON_POSE[x]).filter(Boolean);
    out.push(
      [
        `Retours sur ${pluriel(p.murs, 'mur')} : ${pluriel(p.saillies + p.refends, 'lu')}`,
        ...(doutes > 0 ? [`${doutes} non posé${doutes > 1 ? 's' : ''} (${causes.join(', ')})`] : []),
        ...(p.facades ? [`${pluriel(p.facades.length, 'placard')} à portes coulissantes`] : []),
        ...(p.pasRegardes > 0 ? [`${pluriel(p.pasRegardes, 'mur')} trop peu vu${p.pasRegardes > 1 ? 's' : ''}`] : []),
        ...(p.poses === undefined || p.saillies + p.refends === 0 ? [] : [direLesPoses(p.poses, p.ecartes ?? {})]),
        ...(p.tremble === undefined ? [] : [`mur nu à ${p.tremble} mm`]),
      ].join(' · '),
    );
  }
  return out;
}
