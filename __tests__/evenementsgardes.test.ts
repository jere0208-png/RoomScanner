/**
 * UN ÉVÈNEMENT TACTILE NE SE GARDE PAS — l'iPhone le vide sitôt traité ; relu
 * plus tard, il fait tomber l'écran (relevé du patron, « Dessiner »). On garde
 * la place du doigt (`placeDuDoigt`). Le navigateur et les épreuves ne vident
 * rien : c'est donc ici, dans le code, que la faute se voit.
 */
import fs from 'fs';
import path from 'path';

const SRC = path.join(__dirname, '../src');
const fichiers = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(d, e.name);
    return e.isDirectory() ? fichiers(f) : /\.tsx?$/.test(e.name) ? [f] : [];
  });

it('aucun évènement n’est rangé pour plus tard', () => {
  const fautifs = fichiers(SRC).flatMap((f) => {
    const s = fs.readFileSync(f, 'utf8');
    const trouves = [
      ...s.matchAll(/\.current = (e|ev|evt|event)\s*;/g),
      ...s.matchAll(/useRef<\s*(GestureResponderEvent|NativeSyntheticEvent|NativeTouchEvent)\b/g),
    ];
    return trouves.map((m) => `${path.basename(f)} : ${m[0]}`);
  });
  expect(fautifs).toEqual([]);
});
