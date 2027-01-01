/** `__capture` : l'image partagée se regarde en photographiant l'écran pendant que l'app la compose (voir `iphone.js`). */
export const captureRef = async () => (window.__capture && (await window.__capture())) || 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export default function ViewShot({ children }) { return children; }
