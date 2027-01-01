/**
 * UN SCAN QUI S'ARRÊTE N'EMPORTE PLUS LE RELEVÉ — spécialiste LiDAR, 30/12/2026.
 *
 * Quatre pertes, sans un mot : la session arrêtée par l'iPhone (trop chaud,
 * trop grand, suivi perdu) jetait vingt minutes de balayage ; l'assemblage
 * raté en arrière-plan perdait le passage d'avant l'appel ; deux arrêts
 * rapprochés s'écrasaient ; la réunion refusée livrait le DERNIER passage,
 * souvent un seul mur. Et « Terminer » depuis une pause laissait la caméra et
 * le LiDAR allumés sous le plan.
 */
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import * as fs from 'fs';
import * as path from 'path';
import React from 'react';
import { Platform, StyleSheet, Text } from 'react-native';
import { RoomScan, scanEvents } from 'react-native-room-scan';
import TestRenderer, { act } from 'react-test-renderer';
import { useRoomScan } from '../src/native/useRoomScan';
import { ScanScreen } from '../src/screens/ScanScreen';
import { useFinDuScan } from '../src/store/finDuScan';
import { useScanStore } from '../src/store/scanStore';
import { lireLaRaison, phraseInterruption, motsDuManque } from '../src/ui/interruption';

const st = () => useScanStore.getState();
const natif = (f: string) =>
  fs.readFileSync(path.join(__dirname, '..', 'modules', 'react-native-room-scan', 'ios', f), 'utf8');
/** Le corps d'une fonction Swift, jusqu'à l'accolade qui la ferme. */
const corps = (src: string, debut: string) => {
  const i = src.indexOf(debut);
  expect(i).toBeGreaterThan(-1);
  return src.slice(i, src.indexOf('\n  }\n', i));
};

let arbre: TestRenderer.ReactTestRenderer | null = null;
let commandes: ReturnType<typeof useRoomScan>;
const Sonde = () => {
  commandes = useRoomScan();
  return null;
};
afterEach(() => {
  act(() => arbre?.unmount());
  arbre = null;
});

const monter = (ecran: React.ReactElement) => {
  const ecoutes = new Map<string, ((e: unknown) => void)[]>();
  jest.spyOn(scanEvents, 'addListener').mockImplementation(((nom: string, f: (e: unknown) => void) => {
    ecoutes.set(nom, [...(ecoutes.get(nom) ?? []), f]);
    return { remove: () => undefined };
  }) as never);
  act(() => {
    st().reset();
    st().beginScan();
    useScanStore.setState({ screen: 'scan', scanning: true, paused: false, processing: false, error: null, wallCount: 6 } as never);
    arbre = TestRenderer.create(ecran);
  });
  return (nom: string, e: unknown) => act(() => (ecoutes.get(nom) ?? []).forEach((f) => f(e)));
};
const textes = () =>
  arbre!.root.findAllByType(Text).map((n) => [n.props.children].flat(9).filter((x) => typeof x === 'string').join('')).join(' | ');

describe('la session tombe, le relevé reste', () => {
  it('la carte dit pourquoi, et laisse reprendre ou terminer', () => {
    const dire = monter(<ScanScreen />);
    dire('onScanInterrompu', { raison: 'chaud' });
    expect(st().paused).toBe(true);
    expect(st().error).toBeNull();
    expect(textes()).toContain('Scan interrompu');
    expect(textes()).toContain(phraseInterruption('chaud'));
    expect(textes()).toContain('Reprendre');
    expect(textes()).toContain('Terminer');
    // Repris puis remis en pause à la main : c'est une pause ordinaire.
    act(() => st().setPaused(false));
    act(() => st().setPaused(true));
    expect(textes()).toContain('Scan en pause');
  });

  it('« Terminer » déjà touché, ou scan quitté : rien ne bouge', () => {
    const dire = monter(<ScanScreen />);
    act(() => st().setProcessing(true));
    dire('onScanInterrompu', { raison: 'suivi' });
    expect(st().paused).toBe(false);
    act(() => useScanStore.setState({ processing: false, scanning: false }));
    dire('onScanInterrompu', { raison: 'suivi' });
    expect(st().paused).toBe(false);
  });

  it('une raison inconnue se lit « autre »', () => {
    expect(lireLaRaison('volcan')).toBe('autre');
    expect(lireLaRaison(undefined)).toBe('autre');
  });
});

describe('les passages qui manquent se disent', () => {
  const surface = (type: string, ax: number, az: number, bx: number, bz: number) => {
    const L = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / L;
    const uz = (bz - az) / L;
    return { id: `${type}-${ax}-${az}-${bx}-${bz}`, type, length: L, height: 2.5, confidence: 'high', category: type,
      transform: [ux, 0, uz, 0, 0, 1, 0, 0, -uz, 0, ux, 0, (ax + bx) / 2, 1.25, (az + bz) / 2, 1] };
  };
  const carre = [surface('wall', 0, 0, 4, 0), surface('wall', 4, 0, 4, 3), surface('wall', 4, 3, 0, 3), surface('wall', 0, 3, 0, 0)];

  const finir = async (perdus?: number) => {
    monter(<Sonde />);
    useFinDuScan.getState().fermer();
    (RoomScan.stop as jest.Mock).mockResolvedValueOnce({ surfaces: carre, objects: [], modelPath: '', passages: 1, ...(perdus === undefined ? {} : { passagesPerdus: perdus }) });
    await act(async () => {
      await commandes.stop();
    });
    return useFinDuScan.getState().fin;
  };

  it('la page de fin le dit en premier, et propose de scanner ce qui manque', async () => {
    expect(await finir(1)).toMatchObject({ incomplet: true, titre: 'Il manque une partie du scan', phrase: motsDuManque(1, undefined)!.phrase, phraseDAbord: true, completer: true });
  });

  it('rien à dire quand tout est réuni, ni avec un binaire d’avant', async () => {
    expect((await finir(0))?.incomplet).toBe(false);
    expect((await finir())?.incomplet).toBe(false);
  });
});

describe('le natif ne perd plus de passage', () => {
  const m = natif('RoomScanManager.swift');

  it('une panne assemble ce que RoomPlan rend, et prévient sans annoncer un échec', () => {
    const fin = corps(m, 'didEndWith data: CapturedRoomData');
    expect(fin.indexOf('assemblerLePassage(data)')).toBeLessThan(fin.indexOf('guard let error = error else { return }'));
    expect(fin).toMatch(/if mursVus > 0 \|\| releves\.count > passagesLivres\s+\|\| [^{]*\{[\s\S]*onScanInterrompu/);
    expect(natif('RoomScanEvents.swift')).toContain('"onScanInterrompu"');
    // Les mots du natif sont ceux que l'écran sait dire.
    for (const mot of [...corps(m, 'static func raison(de').matchAll(/return "(\w+)"/g)].map((x) => x[1])) {
      expect(lireLaRaison(mot)).toBe(mot);
    }
  });

  it('chaque arrêt a son assemblage ; un raté se retente à la livraison', () => {
    expect(corps(m, 'private func assemblerLePassage')).toContain('self.brutsEnAttente.append(brut)');
    const livrer = corps(m, 'private func livrerSiPret()');
    expect(livrer).toContain('for brut in bruts {');
    expect(livrer).toContain('assemblagesEnCours == 0');
    // Réunion refusée : les passages qui se superposent, et le compte des autres (voir `Reperes.ensemble`).
    expect(livrer).toContain('Self.seSuperposent(nouveaux)');
    expect(livrer).toContain('perdus: manques + nouveaux.count - gardes.count');
    // Réuni par l'iPhone après un appel : on relit, et l'on s'en passe s'il a posé une pièce en travers. Jamais sur un seul scan sans interruption.
    expect(livrer).toMatch(/let defaut: String\? = interrompu \|\| plusieurs\s+\?[^?]*Reperes\.defaut\(/);
    expect(livrer).toContain('if let structure = structure, defaut == nil {');
    // Annoncé manquant, il ne revient pas : la pièce rescannée se réunissait à lui, et tout était écarté de nouveau.
    expect(livrer).toContain('self.releves = Array(reunies.prefix(livres)) + gardes');
    // Le plan déjà là n'est pas remplacé.
    // Un seul passage, sauf quand l'iPhone s'était reconnu d'un scan à l'autre (voir `Raccord.memeMonde`).
    expect(corps(m, 'private func livrerLesPassages(')).toContain('passages: Int = 1)');
    expect(livrer).toMatch(/let memeOrigine = plusieurs\s+&& Raccord\.memeMonde\(/);
    expect(livrer).toMatch(/let ensemble = livres > 0 && memeOrigine && aCote == nil[^\n]*\n\s*&& Reperes\.defaut\(vus, memeOrigine: true\) == nil/);
    // D'une autre origine ou d'un autre étage : on ne demande pas à Apple.
    expect(livrer).toMatch(/let aCote: String\? = livres == 0 \|\| !plusieurs \? nil : origines > 1 \? "origines"/);
    expect(livrer).toMatch(/await aCote == nil \? Self\.fusionner\(/);
    // Le guet part avant RoomPlan, et rend son avis avant que la carte suivante soit prise.
    expect(m).toMatch(/self\.guet\.partir\([\s\S]{0,400}?vue\.captureSession\.run\(configuration/);
    expect(m).toMatch(/finirLeGuet\(\)\n\s+prendreLaCarte\(\)/);
    expect(corps(m, 'static func seSuperposent(')).toMatch(/guard #available\(iOS 17\.0, \*\) else \{ return laPlusComplete/);
  });

  it('app mise de côté ou session tombée : le passage suivant est d’un autre trait', () => {
    expect(corps(m, 'override init() {')).toContain('UIApplication.didEnterBackgroundNotification');
    expect(corps(m, '@objc private func miseDeCote() {')).toContain('trait &+= 1');
    expect(corps(m, 'didEndWith data: CapturedRoomData')).toContain('trait &+= 1');
    // Pris au départ du passage : ses données peuvent arriver après la coupure.
    expect(corps(m, 'func start(fresh: Bool')).toContain('traitDuPassage = trait');
  });

  it('un passage sans mur ne fait plus refuser la réunion', () => {
    expect(corps(m, 'private func ranger(')).toMatch(/if piece\.walls\.isEmpty \{\s+pieceVide = piece/);
  });

  it('un passage abandonné ne revient pas avec le suivant', () => {
    expect(corps(m, 'func abandonner()')).toContain('releves = Array(releves.prefix(passagesLivres))');
    expect(corps(m, 'func start(fresh: Bool')).toContain('releves = Array(releves.prefix(passagesLivres))');
  });

  it('le scan fini rend la caméra et laisse le téléphone s’endormir', () => {
    const livrer = corps(m, 'private func livrer(\n');
    expect(livrer).toContain('relacherLaVue()');
    expect(livrer).toContain('tenirEveille(false)');
    expect(corps(m, 'private func relacherLaVue()')).toContain('arSession.pause()');
    expect(corps(m, 'func start(fresh: Bool')).toContain('tenirEveille(true)');
    expect(corps(m, 'func abandonner()')).toContain('tenirEveille(false)');
  });

  it('« Recommencer » sur le même écran retrouve une vue, même rendue', () => {
    const start = corps(m, 'func start(fresh: Bool');
    expect(start).toMatch(/pendingStart = true[\s\S]*captureView == nil, let boite = self\.conteneur, boite\.window != nil \{\s+self\.poserLaVue\(dans: boite\)/);
    expect(m).toContain('private weak var conteneur: UIView?');
  });
});

/**
 * SECOND RELEVÉ DU PATRON (31/12/2026) : la maquette touchait encore
 * « Terminer ». L'épreuve d'avant supposait 130 points de large, centrés ;
 * mesurée sur son écran (393 points), elle va de 137 à 285, et son sol tourne
 * avec le téléphone : sa diagonale en fait 160, soit 294 au plus loin.
 */
describe('« Terminer » ne touche plus la maquette d’Apple', () => {
  const bouton = () => {
    monter(<ScanScreen />);
    return arbre!.root.findAll((n) => n.props.accessibilityLabel === 'Terminer' && n.props.style)[0];
  };
  it('la maquette tourne sans l’atteindre, sur les iPhone à LiDAR les plus étroits', () => {
    const style = StyleSheet.flatten(bouton().props.style);
    // Sans largeur écrite, c'est le mot qui la fait : 69 points en 16 gras.
    const largeur = style.width ?? 69 + 2 * style.paddingHorizontal;
    const bord = StyleSheet.flatten(
      arbre!.root.findAll((n) => n.props.pointerEvents === 'box-none' && StyleSheet.flatten(n.props.style)?.bottom !== undefined)[0].props.style,
    );
    for (const ecran of [390, 393]) {
      const auPlusLoin = (294 / 393) * ecran;
      expect(ecran - bord.right - largeur).toBeGreaterThanOrEqual(auPlusLoin + 8);
    }
  });
  it('il garde sa largeur en gros caractères, et une cible confortable', () => {
    const b = bouton();
    const mot = b.findAllByType(Text).find((n) => n.props.children === 'Terminer')!;
    expect(mot.props.maxFontSizeMultiplier).toBe(1);
    const style = StyleSheet.flatten(b.props.style);
    expect(style.width).toBeGreaterThanOrEqual(60);
    expect(style.height).toBeGreaterThanOrEqual(60);
  });
});

/**
 * RELECTURE CRITIQUE DU 30/12/2026 — chaque phrase ci-dessous est un relevé
 * qu'on perdait encore, trouvé en déroulant les drapeaux à la main.
 */
describe('la relecture : ce qui échappait encore', () => {
  const src = natif('RoomScanManager.swift');

  it('le passage d’avant l’appel ne se fait pas remplacer par celui d’après', () => {
    const arret = src.slice(src.indexOf('// Ces deux-là parlent du passage qui se termine ICI'));
    expect(arret.slice(0, 400)).toMatch(/dernierPassageRate = false\s+pieceDeLaVue = nil\s+vueAttendue = true/);
    const assembler = corps(src, 'private func assemblerLePassage');
    expect(assembler).toContain('let dernier: Bool = fin == self.numeroDeFin');
    expect(assembler).toContain('} else if dernier, let vue = self.pieceDeLaVue {');
    expect(assembler).toContain('self.brutsEnAttente.insert(brut, at: 0)');
  });

  it('la seconde chance attend le premier plan, et le retour la relance', () => {
    expect(corps(src, 'private func livrerSiPret()')).toMatch(
      /!brutsEnAttente\.isEmpty, UIApplication\.shared\.applicationState == \.background \{ return \}/,
    );
    expect(corps(src, 'override init() {')).toContain('UIApplication.didBecomeActiveNotification');
    expect(corps(src, '@objc private func retourAuPremierPlan() {')).toContain('livrerSiPret()');
  });

  it('un passage vide ne passe pas pour perdu, et une panne juste après une reprise garde l’avant', () => {
    expect(src).toContain('if fresh || !finAttendue { mursVus = 0 }');
    expect(src).toMatch(/\|\| !brutsEnAttente\.isEmpty \|\| assemblagesEnCours > 1 \{/);
  });

  it('une pièce ajoutée sans mur ne relivre pas l’ancien plan', () => {
    expect(corps(src, 'private func livrerSiPret()')).toContain('reunies.count > 1, reunies.count > livres {');
  });

  it('avant iOS 17, on ne conseille pas un geste que l’iPhone refuse', () => {
    const avant = Object.getOwnPropertyDescriptor(Platform, 'Version');
    const dire = (v: string) => {
      Object.defineProperty(Platform, 'Version', { value: v, configurable: true });
      return [motsDuManque(1, 'piece')!.completer, phraseInterruption('grand').includes('Scanner une autre pièce')];
    };
    expect(dire('16.7')).toEqual([false, false]);
    expect(dire('17.2')).toEqual([true, true]);
    if (avant) Object.defineProperty(Platform, 'Version', avant);
  });
});
