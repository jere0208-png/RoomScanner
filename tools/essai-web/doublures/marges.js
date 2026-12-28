/** Les marges d'un iPhone à encoche, comme dans jest.setup.js. */
import React from 'react';
import { View } from 'react-native';
const marges = { top: 59, bottom: 34, left: 0, right: 0 };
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
