import { act } from 'react-test-renderer';

type P = { x: number; y: number };
type Hote = () => Record<string, (e: unknown) => unknown>;

/** Un évènement du geste, tel que `PanResponder` le lit. */
function evenement(heure: number, avant: P[], ici: P[], leves: boolean) {
  const touches = ici.map((p, identifier) => ({ identifier, pageX: p.x, pageY: p.y, locationX: p.x, locationY: p.y }));
  return {
    nativeEvent: { touches: leves ? [] : touches, ...touches[0] },
    touchHistory: {
      touchBank: ici.map((p, i) => ({
        touchActive: !leves,
        startPageX: avant[i].x, startPageY: avant[i].y, startTimeStamp: heure - 16,
        previousPageX: avant[i].x, previousPageY: avant[i].y, previousTimeStamp: heure - 16,
        currentPageX: p.x, currentPageY: p.y, currentTimeStamp: heure,
      })),
      numberActiveTouches: leves ? 0 : ici.length, indexOfSingleActiveTouch: ici.length === 1 ? 0 : -1, mostRecentTimeStamp: heure,
    },
  };
}

/** De vrais gestes sur le plan monté dans une épreuve, autour de `c`. */
export function doigtsSurLePlan(hote: Hote, c: P) {
  let heure = 1000;
  const mener = (chemin: (t: number) => P[], n = 8) => {
    let p = chemin(0);
    const ev = (q: P[], leves = false) => evenement((heure += 16), p, q, leves);
    act(() => {
      hote().onTouchStart?.(ev(p));
      hote().onMoveShouldSetResponder(ev(p));
      hote().onResponderGrant(ev(p));
    });
    for (let i = 1; i <= n; i++) {
      const q = chemin(i / n);
      const e = ev(q);
      act(() => void hote().onResponderMove(e));
      p = q;
    }
    return () => act(() => void hote().onResponderRelease(ev(p, true)));
  };
  return {
    /** Pince de `k` et tourne de `rot`, sans lâcher ; rend de quoi lâcher. */
    pincer: (k: number, rot = 0) => {
      const de = k > 1 ? 60 : 300;
      return mener((t) => [1, -1].map((s) => {
        const d = de * (1 + (k - 1) * t);
        const a = 0.5 + rot * t;
        return { x: c.x + (s * d * Math.cos(a)) / 2, y: c.y + (s * d * Math.sin(a)) / 2 };
      }));
    },
    glisser: (dx: number, dy: number) => mener((t) => [{ x: c.x + dx * t, y: c.y + dy * t }])(),
  };
}
