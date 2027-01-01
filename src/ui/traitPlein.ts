/**
 * UN TRAIT PLEIN S'ÉCRIT, IL NE SE TAIT PAS. Sur l'iPhone, un trait qui passe de
 * tireté à « rien » garde ses tirets : `react-native-svg` n'écrit les tirets que
 * s'il en reçoit (`RNSVGFabricConversions.h`). Une liste vide, elle, les efface.
 */
export const TRAIT_PLEIN: readonly number[] = [];
