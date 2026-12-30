// Le moteur de mise en page de l'app elle-même (Yoga, dans react-native), au bout d'un tuyau : voir ../comme-iphone.js.
// Entrée : une boîte par ligne, « parent clef=valeur … » (12, 12%, auto). Sortie : « x y largeur hauteur lignes », x et y dans le parent.
#include <yoga/Yoga.h>
#include <cmath>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>
struct Texte { std::vector<float> mots; float espace = 0, ligne = 0; int max = 0, faites = 0; };
static YGSize mesurer(YGNodeConstRef n, float w, YGMeasureMode mw, float h, YGMeasureMode mh) {
  auto* t = static_cast<Texte*>(YGNodeGetContext(n));
  const float place = mw == YGMeasureModeUndefined ? 1e9f : w;
  float x = 0, large = 0; int l = 1; bool debut = true;
  for (float m : t->mots) {
    if (m < 0) { l++; x = 0; debut = true; continue; }  // retour à la ligne écrit dans le texte
    float suite = debut ? m : x + t->espace + m;
    if (!debut && suite > place + 0.5f && t->max != 1) { l++; suite = m; }
    if (m > place && m > 0 && t->max != 1) l += (int)std::ceil(m / std::max(1.f, place)) - 1;  // un mot plus large que la place se casse
    x = suite; debut = false; large = std::max(large, x);
  }
  t->faites = l; if (t->max && l > t->max) l = t->max;
  const float lw = mw == YGMeasureModeExactly ? w : std::min(std::ceil(large * 3) / 3, place), lh = l * t->ligne;
  return {lw, mh == YGMeasureModeExactly ? h : mh == YGMeasureModeAtMost ? std::min(h, lh) : lh};
}
int main() {
  YGConfigRef c = YGConfigNew(); YGConfigSetErrata(c, YGErrataAll); YGConfigSetPointScaleFactor(c, 3);  // comme React Native sur iPhone
  std::vector<YGNodeRef> noeuds; std::vector<int> parents; std::string ligne;
#define TAILLE(clef, F) else if (k == clef) { if (pc) F##Percent(n, f); else if (!automatique) F(n, f); }
#define BORD(clef, F, E) else if (k == clef) { if (pc) F##Percent(n, E, f); else if (!automatique) F(n, E, f); }
#define QUATRE(clef, F) BORD(clef "T", F, YGEdgeTop) BORD(clef "R", F, YGEdgeRight) BORD(clef "B", F, YGEdgeBottom) BORD(clef "L", F, YGEdgeLeft)
  while (std::getline(std::cin, ligne)) {
    std::istringstream s(ligne); int parent; s >> parent; YGNodeRef n = YGNodeNewWithConfig(c); std::string mot; Texte* t = nullptr;
    while (s >> mot) {
      const auto e = mot.find('='); const std::string k = mot.substr(0, e), v = mot.substr(e + 1);
      const bool pc = v.back() == '%', automatique = v == "auto"; const float f = std::atof(v.c_str());
      if (k == "mots") { t = t ? t : new Texte; std::istringstream q(v); std::string m; while (std::getline(q, m, ',')) if (!m.empty()) t->mots.push_back(std::atof(m.c_str())); }
      else if (k == "espace") { t = t ? t : new Texte; t->espace = f; } else if (k == "ligne") { t = t ? t : new Texte; t->ligne = f; } else if (k == "max") { t = t ? t : new Texte; t->max = f; }
      TAILLE("w", YGNodeStyleSetWidth) TAILLE("h", YGNodeStyleSetHeight) TAILLE("minw", YGNodeStyleSetMinWidth) TAILLE("minh", YGNodeStyleSetMinHeight)
      TAILLE("maxw", YGNodeStyleSetMaxWidth) TAILLE("maxh", YGNodeStyleSetMaxHeight) TAILLE("base", YGNodeStyleSetFlexBasis)
      QUATRE("m", YGNodeStyleSetMargin) QUATRE("p", YGNodeStyleSetPadding) QUATRE("i", YGNodeStyleSetPosition)
      else if (k == "bT") YGNodeStyleSetBorder(n, YGEdgeTop, f); else if (k == "bR") YGNodeStyleSetBorder(n, YGEdgeRight, f);
      else if (k == "bB") YGNodeStyleSetBorder(n, YGEdgeBottom, f); else if (k == "bL") YGNodeStyleSetBorder(n, YGEdgeLeft, f);
      else if (k == "mauto") YGNodeStyleSetMarginAuto(n, (YGEdge)(int)f);
      else if (k == "grow") YGNodeStyleSetFlexGrow(n, f); else if (k == "shrink") YGNodeStyleSetFlexShrink(n, f);
      else if (k == "dir") YGNodeStyleSetFlexDirection(n, v == "row" ? YGFlexDirectionRow : v == "row-reverse" ? YGFlexDirectionRowReverse : v == "column-reverse" ? YGFlexDirectionColumnReverse : YGFlexDirectionColumn);
      else if (k == "wrap") YGNodeStyleSetFlexWrap(n, v == "wrap" ? YGWrapWrap : YGWrapNoWrap);
      else if (k == "ai" || k == "as" || k == "ac") { const YGAlign a = v == "center" ? YGAlignCenter : v == "flex-end" ? YGAlignFlexEnd : v == "flex-start" ? YGAlignFlexStart : v == "baseline" ? YGAlignBaseline : v == "space-between" ? YGAlignSpaceBetween : v == "auto" ? YGAlignAuto : YGAlignStretch; k == "ai" ? YGNodeStyleSetAlignItems(n, a) : k == "as" ? YGNodeStyleSetAlignSelf(n, a) : YGNodeStyleSetAlignContent(n, a); }
      else if (k == "jc") YGNodeStyleSetJustifyContent(n, v == "center" ? YGJustifyCenter : v == "flex-end" ? YGJustifyFlexEnd : v == "space-between" ? YGJustifySpaceBetween : v == "space-around" ? YGJustifySpaceAround : v == "space-evenly" ? YGJustifySpaceEvenly : YGJustifyFlexStart);
      else if (k == "abs") YGNodeStyleSetPositionType(n, YGPositionTypeAbsolute); else if (k == "nul") YGNodeStyleSetDisplay(n, YGDisplayNone);
      else if (k == "defile") YGNodeStyleSetOverflow(n, YGOverflowScroll); else if (k == "rogne") YGNodeStyleSetOverflow(n, YGOverflowHidden);
      else if (k == "rapport") YGNodeStyleSetAspectRatio(n, f);
      else if (k == "gr") YGNodeStyleSetGap(n, YGGutterRow, f); else if (k == "gc") YGNodeStyleSetGap(n, YGGutterColumn, f);
    }
    if (t) { YGNodeSetContext(n, t); YGNodeSetMeasureFunc(n, mesurer); }
    if (parent >= 0) YGNodeInsertChild(noeuds[parent], n, YGNodeGetChildCount(noeuds[parent]));
    noeuds.push_back(n); parents.push_back(parent);
  }
  for (size_t i = 0; i < noeuds.size(); i++) if (parents[i] < 0) YGNodeCalculateLayout(noeuds[i], YGUndefined, YGUndefined, YGDirectionLTR);
  for (auto n : noeuds) { auto* t = static_cast<Texte*>(YGNodeGetContext(n)); int l = 0;
    if (t) { mesurer(n, YGNodeLayoutGetWidth(n) - YGNodeLayoutGetPadding(n, YGEdgeLeft) - YGNodeLayoutGetPadding(n, YGEdgeRight), YGMeasureModeExactly, 0, YGMeasureModeUndefined); l = t->faites; }
    std::cout << YGNodeLayoutGetLeft(n) << ' ' << YGNodeLayoutGetTop(n) << ' ' << YGNodeLayoutGetWidth(n) << ' ' << YGNodeLayoutGetHeight(n) << ' ' << l << '\n'; }
}
