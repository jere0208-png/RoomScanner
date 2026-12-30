/** Les marges d'un iPhone à encoche, comme dans jest.setup.js ; sous 700 points de haut, celles d'un SE. */
import React from 'react';
import { View } from 'react-native';
const SE = innerHeight < 700;
/** L'heure, l'encoche et la barre du bas : iOS les dessine par-dessus tout, et une image sans elles ment sur la place. */
const ios = document.createElement('div');
ios.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:99998;color:#888;font:600 16px -apple-system,Inter,sans-serif';
ios.innerHTML = SE ? '<div data-apple="l’heure" style="position:absolute;top:2px;left:50%;transform:translateX(-50%);font-size:12px">9:41</div>'
  : '<div data-apple="l’heure" style="position:absolute;top:19px;left:52px">9:41</div><div data-apple="l’encoche" style="position:absolute;top:11px;left:50%;margin-left:-62px;width:124px;height:36px;border-radius:18px;background:#888"></div><div data-apple="la barre du bas" style="position:absolute;bottom:8px;left:50%;margin-left:-67px;width:134px;height:5px;border-radius:3px;background:#888"></div>';
document.body.appendChild(ios);
const marges = { top: SE ? 20 : 59, bottom: SE ? 0 : 34, left: 0, right: 0 };
export const SafeAreaProvider = ({ children }) => children;
export const useSafeAreaInsets = () => marges;
export const useSafeAreaFrame = () => ({ x: 0, y: 0, width: innerWidth, height: innerHeight });
export const initialWindowMetrics = { insets: marges, frame: { x: 0, y: 0, width: innerWidth, height: innerHeight } };
export const SafeAreaInsetsContext = React.createContext(marges);
export function SafeAreaView({ edges = ['top', 'bottom', 'left', 'right'], style, children, ...r }) {
  const bords = Array.isArray(edges) ? edges : Object.keys(edges).filter((k) => edges[k] !== 'off');
  const p = {}; if (bords.includes('top')) p.paddingTop = marges.top; if (bords.includes('bottom')) p.paddingBottom = marges.bottom;
  return React.createElement(View, { ...r, style: [style, p] }, children);
}
