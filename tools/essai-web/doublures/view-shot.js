export const captureRef = async (ref) => {
  // ESSAI SEULEMENT : l'image du plan, photographiée pour de vrai.
  const r = ref.current.getBoundingClientRect();
  if (window.__saisir) await window.__saisir({ x: r.x, y: r.y, width: r.width, height: r.height });
  return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
};
