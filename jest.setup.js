/**
 * Le module natif n'existe pas sous Node — et il le fait savoir bruyamment.
 *
 * `react-native-room-scan` ouvre un `NativeEventEmitter` au chargement du
 * module ; sans binaire iOS en face, l'invariant de React Native fait
 * échouer la SUITE ENTIÈRE, avant même le premier test. Chaque fichier qui
 * rendait un composant touchant de près ou de loin au scan devait donc
 * répéter le même `jest.mock` — et celui qui l'oubliait voyait une erreur
 * qui ne parlait ni de son test ni de son composant.
 *
 * Le doublet est ici, une fois pour toutes. Un fichier qui veut autre chose
 * (une photo qui répond, un cap qui tourne) garde la main : son propre
 * `jest.mock` l'emporte sur celui-ci.
 */
jest.mock('react-native-room-scan', () => ({
  RoomScan: {
    isSupported: jest.fn(async () => false),
    // Les commandes de la session : muettes, mais presentes. Sans elles, un
    // banc qui touche l'ecran de scan tombe sur « n'est pas une fonction »
    // au lieu de dire ce qu'il verifie.
    start: jest.fn(async () => undefined),
    startAdditional: jest.fn(async () => undefined),
    stop: jest.fn(async () => ({ surfaces: [], objects: [], modelPath: '' })),
    pause: jest.fn(() => undefined),
    resume: jest.fn(() => undefined),
    setTorch: jest.fn(async () => true),
    cameraStatus: jest.fn(async () => 'granted'),
    requestCamera: jest.fn(async () => true),
    takePhoto: jest.fn(async () => null),
    readPhoto: jest.fn(async () => null),
    deletePhotos: jest.fn(async () => 0),
    startHeading: jest.fn(async () => false),
    stopHeading: jest.fn(async () => false),
    heading: jest.fn(async () => null),
    sharePDF: jest.fn(async () => true),
    // L'aperçu du dossier : sans natif, pas d'images — l'écran montre le sommaire.
    apercuPdf: jest.fn(async () => null),
    apercuPdfZone: jest.fn(async () => null),
    oublierApercu: jest.fn(),
    shareText: jest.fn(async () => true),
    shareFile: jest.fn(async () => true),
    viewModel: jest.fn(async () => false),
    laserChercher: jest.fn(async () => false),
    laserArreter: jest.fn(async () => false),
    laserConnecter: jest.fn(async () => false),
    laserDeconnecter: jest.fn(async () => false),
  },
  // Un abonnement rend de quoi se DESABONNER : sans ce `remove`, tout
  // ecran de scan demonte dans un banc tombe au demontage, et l'erreur
  // parle du hook au lieu de parler du doublet.
  scanEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
  // Le telemetre a SON emetteur : un module d evenements n emet que pour
  // lui-meme, et meler les deux ferait recevoir les mesures a qui ecoute
  // les murs.
  laserEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
  RoomScanView: 'RoomScanView',
  // La régie de la visite : absente du banc, la caméra repasse par la
  // propriété de la vue (voir `poserCameraDeVisite`).
  poserCameraDeVisite: jest.fn(() => false),
  poserOrbiteDeMaquette: jest.fn(() => false),
  poserLeveeDeMaquette: jest.fn(() => false),
  // Le mode diagnostic : muet au banc. Un test qui le vérifie fournit son
  // propre doublet (voir `__tests__/diagnostic*`).
  Diagnostic: {
    demarrer: jest.fn(async () => false),
    arreter: jest.fn(async () => false),
    figer: jest.fn(async () => ({ video: null, gestes: [] })),
  },
  diagnosticEvents: {
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeAllListeners: jest.fn(),
  },
}));

/**
 * LE TEXTE DE L'APP, TEL QU'IL EST ÉCRIT.
 *
 * `components/Texte` change certaines espaces en insécables au moment
 * d'afficher. Des centaines d'épreuves cherchent « 12 m² » ou « Jeter le
 * plan ? » tels qu'on les tape : elles lisent donc le texte de React Native,
 * sans l'étage de plus. La règle elle-même a son banc
 * (`espacesinsecables.test.tsx`), qui remet le vrai.
 */
jest.mock('./src/components/Texte', () => ({
  get Text() {
    return require('react-native').Text;
  },
}));

/**
 * Le dessin du plan, le vrai, mais qui refuse ce que l'iPhone ne sait pas
 * effacer : voir `tools/epreuves/attributsGardes.js`.
 */
jest.mock('react-native-svg', () =>
  require('./tools/epreuves/attributsGardes').refuserLesAttributsRetires(jest.requireActual('react-native-svg')),
);

/**
 * Les icônes de Lucide, en doublet — pour le temps, pas pour la forme.
 *
 * Le paquet est publié en modules ES que Jest ne transforme pas, et sa
 * version CommonJS charge les mille sept cents icônes d'un bloc : soixante
 * secondes par suite qui touche un écran. Ce que nos tests vérifient, c'est
 * qu'une icône est demandée et où elle se pose, jamais son tracé.
 */
jest.mock('lucide-react-native', () =>
  new Proxy(
    {},
    {
      get: (_cible, nom) => (nom === '__esModule' ? true : 'LucideIcon'),
    },
  ),
);

/**
 * La capture d'écran : native, elle aussi.
 *
 * `react-native-view-shot` est importé par l'écran des résultats — donc par
 * tout test qui veut le monter. Sous Node il n'a rien à capturer ; ce qu'on
 * vérifie ici, ce sont les bandeaux de réglage, jamais l'image produite.
 */
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file:///tmp/capture.png'),
}));

/**
 * LES MARGES DU SYSTÈME, sous Node.
 *
 * `useSafeAreaInsets` lit un contexte fourni par `SafeAreaProvider`, qui
 * lui-même mesure la fenêtre native. Sous Node il n'y en a pas, et le
 * module refuse de répondre plutôt que d'inventer — c'est la bonne
 * décision de sa part, et elle fait tomber tout écran qui l'appelle.
 *
 * Le banc rend donc les marges d'un iPhone à encoche : la barre du bas s'y
 * mesure comme sur l'appareil, et une épreuve peut vérifier qu'on la
 * respecte.
 */
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const marges = { top: 59, bottom: 34, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }) => React.createElement(React.Fragment, null, children),
    SafeAreaView: ({ children }) => React.createElement(React.Fragment, null, children),
    useSafeAreaInsets: () => marges,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

/**
 * LE SERVEUR NE RÉPOND JAMAIS DEPUIS UN BANC.
 *
 * `src/config/serveur.ts` porte l'URL de production (bourseur.fr) : sous
 * Node 22, `fetch` existe pour de vrai, et le premier `connecter()` d'un
 * test serait parti interroger la vraie base OVH — lenteur, réseau, et des
 * comptes fantômes chez le client. Les bancs repartent donc TOUJOURS du
 * mode local ; ceux qui veulent un serveur posent leur URL et leur mock de
 * `fetch` eux-mêmes (voir compte.test.ts).
 */
try {
  const { SERVEUR } = require('./src/config/serveur');
  SERVEUR.url = '';
} catch {
  // Le module bouge ? Le banc du serveur le dira mieux que ce setup.
}
global.fetch = jest.fn(async () => {
  throw new Error('fetch interdit dans un banc — mockez-le.');
});

/**
 * LES BANCS DÉCRIVENT L'ATELIER D'ÉLECTRICIEN — le mode est allumé pour eux.
 *
 * Depuis la refonte grand public, l'électricité vit derrière un interrupteur
 * (voir `src/store/usage.ts`), éteint par défaut sur une installation neuve.
 * Les trois mille épreuves écrites avant elle décrivent l'application telle
 * qu'elle a été construite, relevé après relevé : avec ses prises, son devis,
 * son contrôle des normes. Elles démarrent donc mode allumé.
 *
 * Le banc du mode (`modeelectricite.test.tsx`) l'éteint lui-même, là où il
 * veut éprouver le grand public — et c'est le seul qui ait à le faire.
 */
try {
  const { useUsage } = require('./src/store/usage');
  useUsage.setState({ charge: true, modeElec: true, choisi: true });
} catch {
  // Le module bouge ? Le banc du mode le dira mieux que ce setup.
}

// Les bancs lisent le texte des pages du dossier PDF : flux laissés en clair
// (voir `fluxDePage` dans `src/export/pdf.ts` et `pdfcompresse.test.ts`).
process.env.ECHOPLAN_PDF_BRUT = '1';

// Le premier dessin du plan se fait par tranches (`ui/usePremierDessin`) ; une épreuve
// qui pose une mise en page attend le plan tout de suite. `premierdessin` l'éteint.
globalThis.planDunTrait = true;
