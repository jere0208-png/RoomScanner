import { G, Rect, Text as SvgText } from 'react-native-svg';
import type { ReactTestInstance } from 'react-test-renderer';
import { battantsDuPlan, type ViseurPlan } from '../../src/components/FloorplanEditor';
import { pointInPolygon } from '../../src/geometry/appearance';
import { cotesExterieurs } from '../../src/geometry/cibleMur';
import { boiteDePoints, PETITE_COTE, plaqueDeCote, type Boite, type Px } from '../../src/geometry/cotes';
import { coteDuRefend, facesDesMurs, longueurCotee, roomParts, segLength, toFootprint, wallRunsAuNu, type Pt } from '../../src/geometry/floorplan';
import { useScanStore } from '../../src/store/scanStore';
import { largeurDuMot } from '../../src/ui/feuilleDuPlan';
import { aLEcran, encreDe } from './feuille';
import { cotesEcrites } from './motsDuPlan';
import { auNiveau } from './plansDeReference';

/**
 * LE RELEVÉ D'UN PLAN AFFICHÉ — ce qu'un œil chercherait : deux textes l'un sur
 * l'autre, un nom sorti de sa pièce, un nom ou une cote qui manque alors que la
 * place est là. Tout se compte À L'ÉCRAN, là où la dernière feuille pose l'encre.
 */
interface Ecrit {
  mot: string;
  b: Boite;
  piece?: string;
}
const croise = (a: Boite, b: Boite, jeu = -0.5) =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > -jeu && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > -jeu;

const ou = (b: Boite) => `[${[b.x, b.y, b.w, b.h].map((v) => Math.round(v)).join(' ')}]`;

export function releverLePlan(r: ReactTestInstance, viseur: ViseurPlan, L: number, H: number) {
  const st = useScanStore.getState();
  const n = st.niveauCourant;
  const [walls, openings, rooms, objects] = [auNiveau(st.walls, n), auNiveau(st.openings, n), auNiveau(st.rooms, n), auNiveau(st.objects as { niveau?: number }[], n) as typeof st.objects];
  const parts = roomParts(walls, rooms);
  const partOf = new Map(parts.map((p) => [p.roomId, p]));
  const cadre = { x: 0, y: 0, w: L, h: H };
  const vise = (x: number, y: number) => viseur.viser({ x, y }, cadre)!;
  // Du plan à l'écran : l'inverse de ce que le doigt vise.
  const [o, ex, ey] = [vise(L / 2, H / 2), vise(L / 2 + 100, H / 2), vise(L / 2, H / 2 + 100)];
  const [a, b, c, d] = [(ex.x - o.x) / 100, (ey.x - o.x) / 100, (ex.z - o.z) / 100, (ey.z - o.z) / 100];
  const det = a * d - b * c;
  const px = (p: Pt): Px => ({ x: L / 2 + ((p.x - o.x) * d - (p.z - o.z) * b) / det, y: H / 2 + ((p.z - o.z) * a - (p.x - o.x) * c) / det });
  const echelle = 1 / Math.hypot(a, c);

  const cotes: (Ecrit & { corps: number })[] = cotesEcrites(r).map((x) => {
    const q = x.findByProps({ testID: 'plaque-de-cote' }).props;
    const t = (/rotate\(([-\d.e]+), ([-\d.e]+), ([-\d.e]+)\)/.exec(String(q.transform ?? '')) ?? ['', 0, 0, 0]).slice(1).map(Number);
    const an = (t[0] * Math.PI) / 180;
    const coins = [[q.x, q.y], [q.x + q.width, q.y], [q.x, q.y + q.height], [q.x + q.width, q.y + q.height]].map(([u, v]) =>
      aLEcran(x.findByType(Rect), { x: t[1] + (u - t[1]) * Math.cos(an) - (v - t[2]) * Math.sin(an), y: t[2] + (u - t[1]) * Math.sin(an) + (v - t[2]) * Math.cos(an) }),
    );
    return { mot: x.props.texte, b: boiteDePoints(coins), corps: x.props.corps * encreDe(x.findByType(SvgText)) };
  });
  const noms: Ecrit[] = [];
  const sortis = new Set<string>();
  for (const p of parts) {
    if (r.findAll((x) => x.type === (G as unknown) && x.props.testID === `rappel-${p.roomId}`).length) sortis.add(p.roomId);
    for (const x of r.findAll((x) => x.type === (SvgText as unknown) && x.props.testID === 'halo-nom')) {
      let v: ReactTestInstance | null = x;
      while (v && v.props.piece === undefined) v = v.parent;
      if (v?.props.piece !== p.roomId) continue;
      const mot = ([] as unknown[]).concat(x.props.children ?? []).join('');
      const l = (largeurDuMot(mot) * Number(x.props.fontSize)) / 2;
      const [bas, haut] = [Number(x.props.y), Number(x.props.y) - 0.73 * Number(x.props.fontSize)];
      noms.push({ mot, piece: p.roomId, b: boiteDePoints([[-l, bas], [l, bas], [-l, haut], [l, haut]].map(([u, v2]) => aLEcran(x, { x: Number(x.props.x) + u, y: v2 }))) });
    }
  }
  const fautes: string[] = [];
  const nomDe = (id?: string) => rooms.find((x) => x.id === id)?.name ?? '?';
  // 1. L'un sur l'autre.
  const tout: Ecrit[] = [...noms, ...cotes];
  tout.forEach((u, i) => {
    for (const v of tout.slice(i + 1)) if (croise(u.b, v.b) && !(u.piece && u.piece === v.piece)) fautes.push(`recouvre : « ${u.mot} » ${ou(u.b)} et « ${v.mot} » ${ou(v.b)}`);
  });
  // 2. Hors de sa pièce, contre son mur, ou absent.
  const nu = facesDesMurs(walls);
  const vu = (p: Px, m = 0) => p.x > m && p.x < L - m && p.y > m && p.y < H - m;
  for (const p of parts) {
    const poly = (p.surface?.pts ?? []).map(px).map((q) => ({ x: q.x, z: q.y }));
    const siens = noms.filter((x) => x.piece === p.roomId);
    if (!siens.length) fautes.push(`sans nom : ${nomDe(p.roomId)}`);
    else if (sortis.has(p.roomId)) fautes.push(`dehors, avec son trait : ${nomDe(p.roomId)}`);
    else
      for (const { mot, b: q } of siens) {
        if (![[q.x, q.y], [q.x + q.w, q.y], [q.x, q.y + q.h], [q.x + q.w, q.y + q.h]].every(([x, z]) => pointInPolygon({ x, z }, poly))) fautes.push(`sort de sa pièce : « ${mot} » (${nomDe(p.roomId)})`);
        // Du bord des lettres à la face du mur.
        const air = Math.min(...p.walls.filter((w) => w.type === 'wall').map((w) => {
          const [A, B] = [px(w.a), px(w.b)];
          const f = nu.get(w.id) ?? { plus: 0.07, moins: 0.07 };
          const [mx, my] = [q.x + q.w / 2, q.y + q.h / 2];
          const horizontal = Math.abs(A.y - B.y) < 1;
          if (horizontal ? mx < Math.min(A.x, B.x) || mx > Math.max(A.x, B.x) : my < Math.min(A.y, B.y) || my > Math.max(A.y, B.y)) return Infinity;
          return (horizontal ? Math.abs(my - A.y) - q.h / 2 : Math.abs(mx - A.x) - q.w / 2) - Math.min(f.plus, f.moins) * echelle;
        }));
        if (air < 1) fautes.push(`contre son mur : « ${mot} » (${nomDe(p.roomId)}), ${air.toFixed(1)} pt`);
      }
    const ecrits = siens.map((x) => x.mot).join(' ');
    if (siens.length && !ecrits.includes(nomDe(p.roomId))) fautes.push(`abrégé : « ${ecrits} » pour ${nomDe(p.roomId)}`);
    if (siens.length && !/m²/.test(ecrits)) fautes.push(`sans surface : ${nomDe(p.roomId)}`);
  }
  // 3. Une cote absente, et la place qu'elle aurait eue.
  const prises: Boite[] = tout.map((x) => x.b);
  for (const m of objects) {
    if (m.category === 'tapis') continue;
    const f = toFootprint(m);
    const [u, v] = [{ x: (Math.cos(f.yaw) * f.width) / 2, z: (Math.sin(f.yaw) * f.width) / 2 }, { x: (-Math.sin(f.yaw) * f.depth) / 2, z: (Math.cos(f.yaw) * f.depth) / 2 }];
    prises.push(boiteDePoints([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => px({ x: f.cx + u.x * i + v.x * j, z: f.cz + u.z * i + v.z * j }))));
  }
  for (const q of battantsDuPlan(openings, partOf)) prises.push(boiteDePoints(q.map(px)));
  const faces = facesDesMurs(walls);
  const dehors = cotesExterieurs(walls, parts);
  const detail = cotes.some((x) => !/m$/.test(x.mot));
  const reste = [...cotes];
  const corps = cotes.length ? Math.max(...cotes.map((x) => x.corps)) : 9;
  let attendues = 0;
  for (const w of walls) {
    const [A, B, long] = [px(w.a), px(w.b), segLength(w)];
    const lu = [(B.x - A.x) / (long * echelle), (B.y - A.y) / (long * echelle)];
    const ext = dehors.get(w.id);
    // L'entière, au second rang de près, attend que la cote totale s'écarte : on ne la réclame pas ici.
    const runs = wallRunsAuNu(walls, w, openings, parts, true);
    const voulues = detail && !(ext && runs.length < 2)
      ? [...runs.map((x, ri) => ({ t0: x.t0, t1: x.t1, mot: x.length.toFixed(2).replace('.', ','), autres: parts.map((p) => wallRunsAuNu(walls, w, openings, [p])[ri]?.length.toFixed(2).replace('.', ',')) }))]
      : ext || st.rooms.length < 2 ? [{ t0: 0, t1: 1, mot: `${longueurCotee(walls, w, parts).toFixed(2)} m`.replace('.', ','), autres: [] }] : [];
    for (const { t0, t1, mot, autres } of voulues) {
      const lpx = (t1 - t0) * long * echelle;
      const milieu = { x: A.x + (B.x - A.x) * ((t0 + t1) / 2), y: A.y + (B.y - A.y) * ((t0 + t1) / 2) };
      if (!vu(milieu, 12)) continue;
      const pl = plaqueDeCote(mot, corps);
      // Trop court pour son chiffre : elle attend qu'on approche.
      if (pl.w > lpx) continue;
      attendues++;
      const i = reste.findIndex((x) => (x.mot === mot || autres.includes(x.mot)) && Math.hypot(x.b.x + x.b.w / 2 - milieu.x, x.b.y + x.b.h / 2 - milieu.y) < lpx / 2 + 45);
      if (i >= 0) {
        reste.splice(i, 1);
        continue;
      }
      const demi = faces.get(w.id) ?? { plus: 0.07, moins: 0.07 };
      const vertical = Math.abs(lu[1]) > Math.abs(lu[0]);
      const [bw, bh] = vertical ? [pl.h, pl.w] : [pl.w, pl.h];
      let place = '';
      // Un refend dont les deux faces diffèrent ne se lit que d'un côté ; et loin de son milieu, un chiffre ne dit plus de quel morceau il parle.
      const seul = coteDuRefend(walls, w, parts, t0, t1);
      for (const s of seul ? [seul] : ext === -1 ? [-1, 1] : [1, -1]) {
        // Une petite cote ne glisse pas : loin de son bout de mur, on ne saurait plus ce qu'elle mesure.
        const petite = (t1 - t0) * long < PETITE_COTE;
        for (let t = petite ? 10 : 5; t <= (petite ? 10 : 15) && !place; t++) {
          // De la face du mur au milieu du chiffre, comme l'app : ni collé au trait, ni flottant.
          for (const e of [0.9 * corps, 0.9 * corps + 4]) {
            const f = t0 + (t1 - t0) * (t / 20);
            if (Math.min(f - t0, t1 - f) * long * echelle < pl.w / 2) continue;
            const k = (s > 0 ? demi.plus : demi.moins) * echelle + (ext === s ? 0.08 * echelle : 0) + e;
            const q = { x: A.x + (B.x - A.x) * f - lu[1] * s * k, y: A.y + (B.y - A.y) * f + lu[0] * s * k };
            const boite = { x: q.x - bw / 2, y: q.y - bh / 2, w: bw, h: bh };
            // Huit points d’air : l’app range à l’étape d’en dessous, où tout est plus serré ; une place tout juste née attend la suivante.
            if (!prises.some((x) => croise(x, boite, 8))) {
              place = `${s === ext ? 'dehors' : 'dedans'} à ${Math.round((100 * (f - t0)) / (t1 - t0))} %, ${Math.round(e)} pt`;
              break;
            }
          }
        }
      }
      fautes.push(`${place ? 'MANQUE, la place est là' : 'manque, faute de place'} : ${mot} (${w.id}, ${Math.round(lpx)} pt)${place ? ` ${place}` : ''}`);
    }
  }
  return { fautes, noms: noms.length, cotes: cotes.length, attendues, echelle };
}
