/**
 * React Native dans le navigateur : react-native-web, plus ce qui lui manque
 * pour que l'app croie tourner sur un iPhone.
 */
import { TextInput as ChampWeb, UIManager as UIWeb, Text as TexteWeb, Animated as AnimeWeb, AccessibilityInfo as AideWeb, useWindowDimensions as dimsWeb, Pressable, View, PixelRatio as PRWeb, Platform as PlatformWeb, StyleSheet as SS, NativeEventEmitter as _N } from 'react-native-web';
import React from 'react';
import { unstable_createElement as creer } from 'react-native-web';
import useResponderEvents from 'react-native-web/dist/modules/useResponderEvents';
import { natifs, vueNative } from './natif.js';
import { RoomScanVisite, regie } from './visite.js';
natifs.RoomScanVisiteRegie = regie;
export * from 'react-native-web';

/**
 * LE DOIGT SUR LE DESSIN. react-native-web ne branche les gestes que sur ses
 * vues : un mur ou un meuble (tracés SVG) restait sourd. On branche ici les
 * mêmes gestes sur chaque tracé, sans le clic du navigateur, qui doublerait.
 */
const GESTE = /^on(StartShould|MoveShould|Responder|ScrollShould|SelectionChangeShould)/;
const INCONNUES = ['delayLongPress', 'delayPressIn', 'delayPressOut', 'collapsable', 'accessibilityElementsHidden', 'importantForAccessibility', 'accessible', 'accessibilityViewIsModal', 'accessibilityActions', 'onAccessibilityAction', 'hitSlop', 'onPressIn', 'onPressOut', 'onLongPress', 'onLayout', 'vectorEffect'];
const Trace = ({ tag, props }) => {
  const noeud = React.useRef(null); const gestes = {}, reste = {};
  for (const k in props) { if (GESTE.test(k)) gestes[k] = props[k]; else if (!INCONNUES.includes(k)) reste[k] = props[k]; }
  useResponderEvents(noeud, gestes);
  const donner = props.ref; delete reste.onClick;
  if (reste['transform-origin'] != null) { reste.transformOrigin = reste['transform-origin']; delete reste['transform-origin']; }
  reste.ref = React.useCallback((n) => { noeud.current = n; if (typeof donner === 'function') donner(n); else if (donner) donner.current = n; }, [donner]);
  return creer(tag, reste);
};
const SVG = new Set('svg g path rect circle ellipse line polygon polyline text tspan textPath image use'.split(' '));
export const unstable_createElement = (tag, props, o) => (SVG.has(tag) ? React.createElement(Trace, { tag, props }) : creer(tag, props, o));

/** Le navigateur se dit toujours lu par VoiceOver : le banc montrait l'app d'un aveugle à tout le monde. `?lecteur=1` pour la voir. */
const LU = new URLSearchParams(location.search).get('lecteur') === '1';
export const AccessibilityInfo = { ...AideWeb, isScreenReaderEnabled: () => Promise.resolve(LU) };

/** Les gros caractères de l'iPhone (`?gros=2`), avec les plafonds de chaque texte. */
const GROS = parseFloat(new URLSearchParams(location.search).get('gros')) || 1;
const grossir = (style, max, permis) => { if (GROS === 1 || permis === false) return style; const k = max ? Math.min(GROS, max) : GROS; const f = SS.flatten(style) || {}; const o = {};
  if (typeof f.fontSize === 'number') o.fontSize = f.fontSize * k; if (typeof f.lineHeight === 'number') o.lineHeight = f.lineHeight * k; return [style, o]; };
/** Au cinquantième de point : à un dixième, un texte trop long d'un cheveu passait pour entier, et s'affichait « Plafo… ». */
const deborde = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.02 || e.scrollHeight > e.clientHeight + 2; };
/** `adjustsFontSizeToFit` : iOS rétrécit le texte jusqu'à ce qu'il tienne ; le navigateur, non. */
export const Text = React.forwardRef(function Text({ adjustsFontSizeToFit, minimumFontScale = 0.3, maxFontSizeMultiplier, allowFontScaling, ...p }, ref) {
  const n = React.useRef(null); const style = grossir(p.style, maxFontSizeMultiplier, allowFontScaling); const nominal = (SS.flatten(style) || {}).fontSize;
  React.useLayoutEffect(() => { const e = n.current; if (!e || !adjustsFontSizeToFit) return;
    e.style.fontSize = nominal ? nominal + 'px' : ''; const plein = parseFloat(getComputedStyle(e).fontSize);
    for (let k = 1; k > minimumFontScale && deborde(e); k -= 0.04) e.style.fontSize = plein * k + 'px'; });
  return React.createElement(TexteWeb, { ...p, style, ref: (x) => { n.current = x; if (typeof ref === 'function') ref(x); else if (ref) ref.current = x; } });
});
export const Animated = { ...AnimeWeb, Text: AnimeWeb.createAnimatedComponent(Text) };
export const TextInput = Object.assign(React.forwardRef(({ maxFontSizeMultiplier, allowFontScaling, ...p }, ref) => React.createElement(ChampWeb, { ...p, style: grossir(p.style, maxFontSizeMultiplier, allowFontScaling), ref })), { State: ChampWeb.State });
/** L'interrupteur d'iOS : une pastille blanche dans sa piste. Celle du navigateur, verte et débordante, faisait douter un lecteur de l'app. */
export const Switch = ({ value, onValueChange, trackColor = {}, disabled, style, ...p }) => React.createElement(Pressable, { ...p, disabled, accessibilityRole: 'switch', 'aria-checked': !!value, onPress: () => onValueChange && onValueChange(!value),
  style: [{ width: 51, height: 31, borderRadius: 15.5, padding: 2, backgroundColor: value ? trackColor.true || '#34C759' : trackColor.false || '#E9E9EA', opacity: disabled ? 0.5 : 1 }, style] },
  React.createElement(View, { style: { width: 27, height: 27, borderRadius: 13.5, backgroundColor: '#FFFFFF', marginLeft: value ? 20 : 0, boxShadow: '0 3px 8px rgba(0,0,0,0.15)' } }));
export const useWindowDimensions = () => { const d = dimsWeb(); return React.useMemo(() => ({ ...d, fontScale: GROS }), [d.width, d.height]); };
export const PixelRatio = Object.assign(Object.create(PRWeb), { get: () => PRWeb.get(), roundToNearestPixel: (x) => PRWeb.roundToNearestPixel(x), getPixelSizeForLayoutSize: (x) => PRWeb.getPixelSizeForLayoutSize(x), getFontScale: () => GROS });

export const Platform = { ...PlatformWeb, OS: 'ios', Version: '26.0', isPad: false, isTV: false,
  select: (o) => ('ios' in o ? o.ios : 'native' in o ? o.native : o.default) };
export const StyleSheet = Object.assign(Object.create(SS), SS, {
  absoluteFillObject: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  create: SS.create, flatten: SS.flatten, compose: SS.compose, hairlineWidth: 0.5,
});
export const NativeModules = natifs;
export const requireNativeComponent = (nom) => (nom === 'RoomScanVisite' ? RoomScanVisite : vueNative(nom));
export const UIManager = { ...UIWeb, getViewManagerConfig: (nom) => (nom === 'RoomScanVisite' ? {} : undefined) };
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => ({}) };
export class NativeEventEmitter {
  constructor(m) { this.m = m && m.__bus ? m : null; }
  addListener(n, f) { return this.m ? this.m.__bus.ecouter(n, f) : { remove() {} }; }
  removeAllListeners() {}
  emit() {}
}

/** LE CLAVIER D'IOS : il prend le bas de l'écran dès qu'un champ a la main, et l'app l'apprend. */
const HAUT = 336, ecoutes = new Map(); let sorti = false;
const cadre = () => ({ screenX: 0, screenY: innerHeight - HAUT, width: innerWidth, height: HAUT });
const dire = (n) => { const bas = { screenX: 0, screenY: innerHeight, width: innerWidth, height: 0 };
  const e = { duration: 250, easing: 'keyboard', startCoordinates: sorti ? bas : cadre(), endCoordinates: sorti ? cadre() : bas };
  (ecoutes.get(n) || []).forEach((g) => g(e)); };
const dessin = document.createElement('div'); dessin.id = 'clavier'; dessin.textContent = 'clavier';
dessin.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${HAUT}px;background:#d1d4db;color:#666;display:none;align-items:center;justify-content:center;font:15px sans-serif;z-index:99999`;
document.body.appendChild(dessin);
dessin.addEventListener('pointerdown', (e) => e.preventDefault());
const mettre = (v) => { if (v === sorti) return; sorti = v; dessin.style.display = v ? 'flex' : 'none';
  const k = v ? 'Show' : 'Hide'; dire('keyboardWill' + k); dire('keyboardWillChangeFrame'); setTimeout(() => dire('keyboardDid' + k), 250); };
const champ = (e) => e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') && e.type !== 'checkbox';
document.addEventListener('focusin', (e) => { if (champ(e.target)) mettre(true); });
document.addEventListener('focusout', () => setTimeout(() => { if (!champ(document.activeElement)) mettre(false); }, 30));
/** Le champ qui a la main : react-native-web n'a que l'ancien nom, et une vraie case du navigateur sait déjà se mesurer. */
ChampWeb.State.currentlyFocusedInput = () => (champ(document.activeElement) ? document.activeElement : null);
export const Keyboard = {
  addListener(n, g) { if (!ecoutes.has(n)) ecoutes.set(n, new Set()); ecoutes.get(n).add(g); return { remove: () => ecoutes.get(n).delete(g) }; },
  removeAllListeners(n) { ecoutes.delete(n); }, dismiss() { document.activeElement && document.activeElement.blur(); },
  isVisible: () => sorti, metrics: () => (sorti ? cadre() : undefined), scheduleLayoutAnimation() {},
};

/** Sur iPhone, l'évènement de toucher porte lui-même la place du doigt ; le navigateur la range dans la liste. */
for (const [k, lire] of [['pageX', (t) => t.pageX], ['pageY', (t) => t.pageY], ['locationX', (t, r) => t.clientX - r.left], ['locationY', (t, r) => t.clientY - r.top]])
  Object.defineProperty(TouchEvent.prototype, k, { configurable: true, get() { const t = this.changedTouches[0]; return t ? lire(t, t.target.getBoundingClientRect()) : 0; } });
/** Et la liste des doigts y est un vrai tableau. */
for (const f of ['map', 'filter', 'some', 'find', 'reduce', 'slice', 'every', 'findIndex']) if (!TouchList.prototype[f]) TouchList.prototype[f] = Array.prototype[f];

/**
 * Le clic que le navigateur fabrique au lâcher tombe sur ce qui est là À CET INSTANT : la feuille
 * qui vient de s'ouvrir, qu'il refermait. L'iPhone n'en envoie pas : on le garde seulement s'il
 * vise le bouton que le doigt avait pris.
 */
const bouton = (n) => (n && n.closest ? n.closest('button,a,input,textarea,[role=button],[role=switch],[role=tab],[tabindex]') : null);
let pris = null;
window.addEventListener('touchstart', (e) => { pris = { b: bouton(e.target), t: Date.now() }; }, true);
window.addEventListener('click', (e) => { const b = bouton(e.target); if (e.detail && pris && Date.now() - pris.t < 3000 && b && b !== pris.b && !(pris.b && !pris.b.isConnected)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
