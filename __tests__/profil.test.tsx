/**
 * LA PAGE PROFIL — le compte devient un endroit, plus un popup.
 *
 * Le compte tenait dans une carte modale ouverte depuis l'accueil : un
 * avatar, un nom, trois boutons. Tout ce qui touche à l'utilisateur — son
 * identité, son abonnement, l'apparence de l'app, ses réglages — n'avait
 * donc nulle part où aller, et l'accueil se chargeait du reste : le bouton
 * de thème y flottait dans un coin, seul réglage de l'application à vivre
 * sur l'écran d'arrivée.
 *
 * Le patron a donné un design à suivre : une page pleine, un titre, des
 * sections. Ce banc tient ce qu'elle doit porter — l'identité, l'offre,
 * l'apparence en trois choix, les rangées — et surtout ce qu'elle a REPRIS
 * à l'accueil : le thème n'y est plus.
 */
const mockMagasin = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockMagasin.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockMagasin.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockMagasin.delete(k);
  }),
}));

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { ProfilScreen } from '../src/screens/ProfilScreen';
import { ConfidentialiteScreen } from '../src/screens/ConfidentialiteScreen';
import { ContourVif } from '../src/components/ContourVif';
import { SOLAIRES } from '../src/ui/solaires';
import { light } from '../src/theme';
import { HomeScreen } from '../src/screens/HomeScreen';
import { useScanStore } from '../src/store/scanStore';
import { useAccountStore } from '../src/store/accountStore';
import { useAlerte } from '../src/ui/alerte';

/** Tous les nœuds de l'arbre, à plat : on cherche par étiquette. */
const noeuds = (a: TestRenderer.ReactTestRenderer) =>
  a.root.findAll(() => true, { deep: true });

/** Le nœud portant cette étiquette d'accessibilité, ou `undefined`. */
const parLabel = (a: TestRenderer.ReactTestRenderer, label: string) =>
  noeuds(a).find((n) => n.props?.accessibilityLabel === label);

/** Tout le texte de l'écran, en une chaîne — de quoi chercher un mot. */
const texte = (a: TestRenderer.ReactTestRenderer) =>
  noeuds(a)
    .flatMap((n) => (typeof n.props?.children === 'string' ? [n.props.children] : []))
    .join(' | ');

const rendre = (quoi: React.ReactElement) => {
  let a: TestRenderer.ReactTestRenderer;
  act(() => {
    a = TestRenderer.create(quoi);
  });
  return a!;
};

beforeEach(() => {
  mockMagasin.clear();
  useAccountStore.setState({
    charge: true,
    compte: { id: 'c1', prenom: 'Sam', email: 'sam@exemple.fr', methode: 'email' },
    jeton: null,
    pro: false,
    paywallVisible: false,
    plansUtilises: 0,
    bonusEssais: 0,
  });
  useScanStore.setState({ screen: 'profil', themePref: 'light', saves: [] });
});

describe("l'identité en tête", () => {
  it('porte le nom et l’adresse du compte', () => {
    const a = rendre(<ProfilScreen />);
    const t = texte(a);
    expect(t).toContain('Sam');
    expect(t).toContain('sam@exemple.fr');
  });

  it('revient à l’accueil par la flèche', () => {
    const a = rendre(<ProfilScreen />);
    act(() => {
      parLabel(a, 'Retour')?.props.onPress();
    });
    expect(useScanStore.getState().screen).toBe('home');
  });
});

describe("l'avatar", () => {
  /*
    L'AVATAR EST BLEU, ET SON CONTOUR LE SERRE — relevé du patron : « refais
    l'avatar en bleu et le contour autour de l'icône, sans marge blanche ».

    La silhouette se lisait GRISE dans un disque gris : rien ne la
    distinguait du reste de la page, alors que c'est l'utilisateur qu'elle
    représente. Et en Pro, le contour vif était posé sur un cadre de
    quatre-vingt-huit pour une icône de soixante-quatre : douze points de
    fond entre l'anneau et l'icône, lus comme un liseré clair. C'est la
    même leçon que sur l'accueil, où l'anneau avait déjà dû se rapprocher.
  */
  const silhouette = (a: TestRenderer.ReactTestRenderer) =>
    noeuds(a).filter((n) => n.props?.d === SOLAIRES.avatar);

  it('se dessine dans le bleu de l’app, en gratuit comme en Pro', () => {
    const a = rendre(<ProfilScreen />);
    expect(silhouette(a)[0]?.props.fill).toBe(light.blue);
    useAccountStore.setState({ pro: true });
    const b = rendre(<ProfilScreen />);
    expect(silhouette(b)[0]?.props.fill).toBe(light.blue);
  });

  it('en Pro, le contour serre l’icône — pas de marge autour', () => {
    useAccountStore.setState({ pro: true });
    const a = rendre(<ProfilScreen />);
    const contour = a.root.findAllByType(ContourVif)[0];
    const cadre = StyleSheet.flatten(contour.props.style) as { width?: number };
    // On remonte au Svg porteur de la taille : le parent du tracé est un
    // intermédiaire sans largeur.
    let icone = silhouette(a)[0].parent;
    while (icone && icone.props?.width === undefined) icone = icone.parent;
    // Quatre points d'écart au plus entre l'anneau et l'icône : c'est
    // l'épaisseur du trait, rien de plus.
    expect(Number(cadre.width) - Number(icone?.props.width)).toBeLessThanOrEqual(
      4,
    );
  });
});

describe("l'abonnement, en carte", () => {
  it('en gratuit, propose l’offre — et l’ouvre', () => {
    const a = rendre(<ProfilScreen />);
    expect(texte(a)).toContain('Le Pro ajoute le PDF');
    act(() => {
      parLabel(a, 'Voir l’offre Pro')?.props.onPress();
    });
    expect(useAccountStore.getState().paywallVisible).toBe(true);
  });

  it('en Pro, la carte dit l’abonnement actif et ne vend plus rien', () => {
    useAccountStore.setState({ pro: true, proVia: 'abonnement' });
    const a = rendre(<ProfilScreen />);
    // Proposer d'acheter ce qu'on a déjà est la faute qui fait douter d'un
    // paiement passé.
    expect(parLabel(a, 'Voir l’offre Pro')).toBeUndefined();
    expect(texte(a)).toContain('EchoPlan Pro');
  });
});

describe("l'échéance de l'abonnement", () => {
  /*
    « SUR LE PROFIL ON DOIT VOIR LA DATE D'EXPIRATION DE L'ABONNEMENT » —
    relevé du patron.

    C'est la question qu'on vient poser à cette page après avoir payé :
    jusqu'à quand est-ce réglé, et qu'est-ce qui se passe ensuite. « Actif »
    n'y répond pas — et pour un abonnement qui se reconduit tout seul, ne
    pas savoir QUAND il se reconduit est précisément ce qui inquiète.

    L'App Store est la seule source honnête de cette date : c'est lui qui
    encaisse. Le compte la relit donc de StoreKit, et la page l'écrit en
    toutes lettres.
  */
  it('écrit la date de renouvellement quand l’App Store la donne', () => {
    useAccountStore.setState({
      pro: true,
      proVia: 'abonnement',
      // 3 novembre 2026, midi — une date qu'on reconnaît en la lisant.
      proEcheance: new Date(2026, 10, 3, 12).getTime(),
    });
    const a = rendre(<ProfilScreen />);
    const t = texte(a);
    expect(t).toContain('3 novembre 2026');
    // Le mot dit ce qui va se passer, pas seulement quand : un abonnement
    // se RECONDUIT, il n'expire pas — sauf s'il a été résilié.
    expect(t.toLowerCase()).toContain('renouvellement');
  });

  it('ne raconte rien quand la date est inconnue', () => {
    // Hors ligne, ou App Store muet : on n'invente pas une date, et l'on ne
    // laisse pas non plus la ligne d'avant traîner. Le reste tient debout.
    useAccountStore.setState({
      pro: true,
      proVia: 'abonnement',
      proEcheance: null,
    });
    const a = rendre(<ProfilScreen />);
    const t = texte(a);
    expect(t).toContain('Abonnement actif');
    expect(t.toLowerCase()).not.toContain('renouvellement');
  });

  it('le Pro par code n’a pas d’échéance, et le dit', () => {
    useAccountStore.setState({
      pro: true,
      proVia: 'code',
      proEcheance: null,
    });
    const t = texte(rendre(<ProfilScreen />));
    // Un code du patron ne se reconduit pas : il est donné une fois. Écrire
    // « renouvellement » ferait attendre un prélèvement qui ne viendra pas.
    expect(t.toLowerCase()).not.toContain('renouvellement');
    expect(t).toContain('code');
  });

  it('annonce la FIN quand l’abonnement a été résilié', () => {
    useAccountStore.setState({
      pro: true,
      proVia: 'abonnement',
      proEcheance: new Date(2026, 10, 3, 12).getTime(),
      proReconduit: false,
    });
    const t = texte(rendre(<ProfilScreen />));
    // Résilié, il court jusqu'à sa date puis s'arrête : dire
    // « renouvellement » serait le contraire de la vérité, et c'est le jour
    // où l'électricien perdrait ses relevés illimités sans comprendre.
    expect(t.toLowerCase()).toContain('jusqu’au');
    expect(t).toContain('3 novembre 2026');
    expect(t.toLowerCase()).not.toContain('renouvellement');
  });
});

describe("l'apparence a quitté l'accueil", () => {
  /* Repliée par défaut (revue des découvreurs) : on l'ouvre d'abord. */
  const ouvrir = (a: TestRenderer.ReactTestRenderer) =>
    act(() => {
      parLabel(a, 'Apparence')?.props.onPress();
    });

  it('offre les trois choix, celui du moment marqué', () => {
    const a = rendre(<ProfilScreen />);
    ouvrir(a);
    for (const l of ['Thème système', 'Thème clair', 'Thème sombre']) {
      expect(parLabel(a, l)).toBeDefined();
    }
    // Le choix courant se VOIT : sans marque, on ne sait pas d'où l'on part.
    expect(parLabel(a, 'Thème clair')?.props.accessibilityState?.selected).toBe(
      true,
    );
    expect(parLabel(a, 'Thème sombre')?.props.accessibilityState?.selected).toBe(
      false,
    );
  });

  it('chaque rond pose sa préférence', () => {
    const a = rendre(<ProfilScreen />);
    ouvrir(a);
    act(() => {
      parLabel(a, 'Thème sombre')?.props.onPress();
    });
    expect(useScanStore.getState().themePref).toBe('dark');
    act(() => {
      parLabel(a, 'Thème système')?.props.onPress();
    });
    expect(useScanStore.getState().themePref).toBe('system');
  });

  it('l’accueil n’a plus de bouton de thème', () => {
    useScanStore.setState({ screen: 'home' });
    const a = rendre(<HomeScreen />);
    const reste = noeuds(a).filter((n) =>
      String(n.props?.accessibilityLabel ?? '').startsWith('Passer en thème'),
    );
    // Un réglage sur l'écran d'arrivée, c'est un réglage qu'on déclenche
    // par erreur en visant autre chose : il vit dans la page profil.
    expect(reste).toHaveLength(0);
  });

  it('le bloc profil de l’accueil ouvre la page, plus un popup', () => {
    useScanStore.setState({ screen: 'home' });
    const a = rendre(<HomeScreen />);
    act(() => {
      parLabel(a, 'Mon compte')?.props.onPress();
    });
    expect(useScanStore.getState().screen).toBe('profil');
  });
});

describe('les rangées de réglages', () => {
  it('mènent à la bibliothèque', () => {
    useScanStore.setState({ saves: [] });
    const a = rendre(<ProfilScreen />);
    act(() => {
      parLabel(a, 'Mes plans')?.props.onPress();
    });
    expect(useScanStore.getState().screen).toBe('library');
  });

/*
  L'ALERTE EST DEVENUE LA NOTRE.

  Ce banc espionnait `Alert.alert`, la fenetre du systeme. Elle a disparu de
  l'application — « police systeme, boutons bleus empiles, coins de 2019 »,
  disait deja `Sheet.tsx`, et vingt-cinq d'entre elles trainaient encore. La
  confirmation passe par la feuille maison (`src/ui/alerte.ts`), qu'on lit
  dans son magasin plutot que par un espion. Ce qui se verifie ici n'a pas
  bouge : on demande avant de jeter, et c'est la reponse ROUGE qui jette.
*/
  it('la suppression du compte demande confirmation', () => {
    useAlerte.setState({ courante: null, file: [] });
    const a = rendre(<ProfilScreen />);
    // Les deux gestes qu'on ne pose pas par mégarde vivent sous le « ⋯ » :
    // une déconnexion à portée de pouce, au milieu des réglages, se
    // déclenche en visant autre chose.
    act(() => {
      parLabel(a, 'Plus d’options')?.props.onPress();
    });
    act(() => {
      parLabel(a, 'Supprimer mon compte')?.props.onPress();
    });
    // Un geste destructif DEMANDE, et il le demande dans la langue de
    // l'application — pas dans celle du système.
    expect(useAlerte.getState().courante?.titre).toMatch(/Supprimer/);
    expect(useAccountStore.getState().compte).not.toBeNull();
  });

  it('la déconnexion rend la porte d’entrée', () => {
    const a = rendre(<ProfilScreen />);
    act(() => {
      parLabel(a, 'Plus d’options')?.props.onPress();
    });
    act(() => {
      parLabel(a, 'Se déconnecter')?.props.onPress();
    });
    expect(useAccountStore.getState().compte).toBeNull();
  });
});

describe('la page Confidentialité', () => {
  /*
    UNE VRAIE PAGE, PAS UNE ALERTE — relevé du patron : « Confidentialité des
    données doit ouvrir une vraie page avec les informations complètes ».

    Le sujet tenait dans une `Alert` de quatre lignes. C'est trop peu pour
    ce qu'il y a à dire — et c'est aussi la page qu'Apple exige d'une
    application qui a des comptes et un abonnement. Quatre lignes dans une
    boîte système ne sont ni lisibles, ni relisibles, ni citables.
  */
  it('s’ouvre depuis la rangée, et se referme', () => {
    const a = rendre(<ProfilScreen />);
    act(() => {
      parLabel(a, 'Confidentialité des données')?.props.onPress();
    });
    expect(useScanStore.getState().screen).toBe('confidentialite');
  });

  it('dit ce qui reste sur le téléphone, ce qui monte, et ce qu’on peut exiger', () => {
    const a = rendre(<ConfidentialiteScreen />);
    const t = texte(a);
    // Les trois questions qu'on vient poser à cette page.
    expect(t).toContain('photo');
    expect(t.toLowerCase()).toContain('compte');
    expect(t.toLowerCase()).toContain('supprimer');
    // Et la promesse qui tient toute l'architecture : les images ne montent
    // jamais, seul le TEXTE du relevé suit le compte.
    expect(t.toLowerCase()).toContain('jamais');
  });

  it('revient à la page profil, pas à l’accueil', () => {
    const a = rendre(<ConfidentialiteScreen />);
    act(() => {
      parLabel(a, 'Retour')?.props.onPress();
    });
    // On y entre depuis le profil : en sortir doit rendre l'écran d'où
    // l'on vient, sinon on repart de zéro pour changer un réglage.
    expect(useScanStore.getState().screen).toBe('profil');
  });
});

describe('le tchat du service client', () => {
  /*
    UNE PORTE VERS UN HUMAIN — relevé du patron : « ajoute une icône de
    tchat service clientèle, qui ouvre un popup avec un titre, un message et
    une pièce jointe, qui va à echoplansupport@gmail.com ».

    L'application n'avait aucun moyen de dire quelque chose à son auteur.
    Sur un chantier, le défaut se raconte en une photo — d'où la pièce
    jointe, qui est l'essentiel de la demande.
  */
  it('ouvre le formulaire depuis la barre', () => {
    const a = rendre(<ProfilScreen />);
    expect(parLabel(a, 'Message')).toBeUndefined();
    act(() => {
      parLabel(a, 'Écrire au service client')?.props.onPress();
    });
    expect(parLabel(a, 'Sujet')).toBeDefined();
    expect(parLabel(a, 'Message')).toBeDefined();
    expect(parLabel(a, 'Joindre une photo')).toBeDefined();
  });

  it('n’envoie rien tant qu’il n’y a rien à envoyer', () => {
    const a = rendre(<ProfilScreen />);
    act(() => {
      parLabel(a, 'Écrire au service client')?.props.onPress();
    });
    const envoyer = parLabel(a, 'Envoyer le message');
    expect(envoyer?.props.accessibilityState?.disabled).toBe(true);
  });
});

