/**
 * CE QUE L'IPHONE GARDE QUAND UN ATTRIBUT DISPARAÎT.
 *
 * `react-native-svg` n'écrit ces attributs-là que s'ils ont une valeur
 * (`if (strokeDasharray != nil)`, `if (matrix.size() == 6)`…) : passés d'une
 * valeur à rien, le dessin garde l'ancienne. Le navigateur et Jest les croient
 * partis ; nos bancs étaient d'accord avec un écran faux (« Recadrer »,
 * 01/01/2027). Chaque épreuve qui monte un dessin refuse donc ce passage.
 *
 * La liste est relue dans le natif installé par `attributsretires.test.tsx`.
 * Tout le reste (opacité, remplissage, contour, décalage des tirets, découpe,
 * masque, `display`…) revient bien à sa valeur de repos.
 */
const GARDES = [
  'matrix', 'color', 'strokeWidth', 'strokeDasharray', 'propList',
  'font', 'fontSize', 'fontWeight',
  'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'fx', 'fy', 'x1', 'y1', 'x2', 'y2',
  'dx', 'dy', 'rotate', 'textLength', 'inlineSize', 'baselineShift', 'startOffset',
  'refX', 'refY', 'markerWidth', 'markerHeight',
  'gradient', 'gradientTransform', 'patternTransform',
  'bbWidth', 'bbHeight',
];
/** La toile ne lit que ceux-là ; le reste de ses attributs, c'est le groupe qu'elle contient qui le porte. */
const GARDES_DE_LA_TOILE = ['bbWidth', 'bbHeight', 'color'];
/** Ce qu'on écrit, nous, pour que l'attribut natif existe. */
const ECRIRE = {
  matrix: 'transform : écrire matrix(1 0 0 1 0 0)',
  strokeDasharray: 'strokeDasharray : écrire TRAIT_PLEIN (src/ui/traitPlein)',
  propList: 'tous ses attributs de trait et de fond : en garder un',
};

const rien = (v) => v === undefined || v === null || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);

/** Refuse, à chaque rendu, l'attribut gardé qui vient de disparaître. Rend le module, pour `jest.mock`. */
function refuserLesAttributsRetires(svg) {
  for (const Dessin of new Set(Object.values(svg))) {
    const proto = typeof Dessin === 'function' ? Dessin.prototype : undefined;
    // Les formes ont un `root` natif ; `SvgXml` et ses pareils ne font que les assembler.
    if (!proto || !proto.ownerSVGElement || !Object.prototype.hasOwnProperty.call(proto, 'render')) continue;
    const dessiner = proto.render;
    const gardes = Dessin.displayName === 'Svg' ? GARDES_DE_LA_TOILE : GARDES;
    const dernier = new WeakMap();
    proto.render = function render() {
      const element = dessiner.call(this);
      if (!element) return element;
      const avant = dernier.get(this);
      const perdu = avant && gardes.find((a) => !rien(avant[a]) && rien(element.props[a]));
      if (perdu) {
        throw new Error(`sur l’iPhone, <${Dessin.displayName}> garde son ancien ${perdu} (${JSON.stringify(avant[perdu])}) quand il disparaît. ${ECRIRE[perdu] ?? `${perdu} : écrire sa valeur de repos`}`);
      }
      // Après le refus seulement : React redemande aussitôt un dessin qui a échoué, et le second passerait.
      dernier.set(this, element.props);
      return element;
    };
  }
  return svg;
}

module.exports = { GARDES, refuserLesAttributsRetires };
