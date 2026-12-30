/** Les marges d'un iPhone à encoche, comme dans jest.setup.js ; sous 700 points de haut, celles d'un SE. */
import React from 'react';
import { View } from 'react-native';
const SE = innerHeight < 700;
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
