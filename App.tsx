import React, { useEffect } from 'react';
import { AppState, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTheme } from './src/theme';
import { HomeScreen } from './src/screens/HomeScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { DiagnosticPlanScreen } from './src/screens/DiagnosticPlanScreen';
import { ExportScreen } from './src/screens/ExportScreen';
import { CameraScreen } from './src/screens/CameraScreen';
import { SignInScreen } from './src/screens/SignInScreen';
import { ProfilScreen } from './src/screens/ProfilScreen';
import { ConfidentialiteScreen } from './src/screens/ConfidentialiteScreen';
import { PaywallScreen } from './src/screens/PaywallScreen';
import { EcranChargement } from './src/components/EcranChargement';
import { SurprisePro } from './src/components/SurprisePro';
import { AlerteHote } from './src/components/AlerteHote';
import { AstuceHote } from './src/components/AstuceHote';
import { BulleHote } from './src/components/BulleHote';
import { GardeFou } from './src/components/GardeFou';
import { usePannes } from './src/ui/journalPannes';
import { chargerDocuments } from './src/ui/photos';
import { NotificationsScreen } from './src/screens/NotificationsScreen';
import { useNotifications } from './src/store/notifications';
import { PremierLancement } from './src/components/PremierLancement';
import { Scene } from './src/components/Scene';
import { usePremieresFois } from './src/store/premieresFois';
import { useUsage } from './src/store/usage';
import { brouillonAuDepart, ecrirePlansMaintenant, useScanStore } from './src/store/scanStore';
import { quandLu, sansPerdreLeReleve } from './src/ui/releveInterrompu';
import { rangerSurLeDisque } from './src/ui/miseDeCote';
import { prendreLaDemande, suiteDuRaccourci } from './src/ui/raccourci';
import { indexerLesPlans } from './src/ui/spotlight';
import { astuce } from './src/ui/astuce';
import { useAccountStore } from './src/store/accountStore';
import { useModeDiagnostic } from './src/diagnostic/mode';
import { activerDiagnostic, desactiverDiagnostic } from './src/diagnostic/controleur';
import { veillerAuxPannes } from './src/diagnostic/pannesAuto';

/**
 * LE GARDE-FOU ENVELOPPE TOUT — voir `src/components/GardeFou.tsx`.
 *
 * Relevé du patron : « l'app a quitté plusieurs fois après des clics sur des
 * meubles. Fais en sorte qu'on ait un diagnostic d'erreurs. »
 *
 * IL EST POSÉ AU-DESSUS DE TOUT, y compris du fournisseur de marges et du
 * thème : ce qu'on veut attraper, c'est une panne qui pouvait venir de
 * n'importe où — et un filet qui commence sous la branche cassée ne sert à
 * rien.
 *
 * IL LIT L'ÉCRAN AU MOMENT DE LA PANNE, et directement dans le magasin : un
 * composant de secours n'a pas le droit d'être abonné à quoi que ce soit,
 * puisque l'abonnement est peut-être ce qui vient de tomber.
 */
export default function App() {
  /*
    LES PANNES SE SIGNALENT SEULES, D'ICI ET PAS DE PLUS BAS : quand la page
    d'erreur s'affiche, `Application` est démontée, et un envoi qu'elle
    porterait s'arrêterait juste au moment où il sert.
  */
  useEffect(() => veillerAuxPannes(), []);
  return (
    <GardeFou
      ecran={() => useScanStore.getState().screen}
      mettreALAbri={() => {
        // Le relevé en cours et un « Enregistrer » qui attendait encore.
        brouillonAuDepart();
        ecrirePlansMaintenant();
      }}
      signaleSeul={() => useAccountStore.getState().admin}>
      <Application />
    </GardeFou>
  );
}

function Application() {
  const screen = useScanStore((s) => s.screen);
  const loadSaves = useScanStore((s) => s.loadSaves);
  const savesCharges = useScanStore((s) => s.savesCharges);
  const repriseAuBesoin = useScanStore((s) => s.repriseAuBesoin);
  const compte = useAccountStore((s) => s.compte);
  const invite = useAccountStore((s) => s.invite);
  const compteCharge = useAccountStore((s) => s.charge);
  const chargerCompte = useAccountStore((s) => s.charger);
  const admin = useAccountStore((s) => s.admin);
  const diagActif = useModeDiagnostic((s) => s.actif);
  const diagCharge = useModeDiagnostic((s) => s.charge);
  const chargerDiag = useModeDiagnostic((s) => s.charger);
  const reglerDiag = useModeDiagnostic((s) => s.regler);
  const c = useTheme();
  const darkContent = screen !== 'scan' && c.bg === '#F6F7F9';

  const chargerLesPremieresFois = usePremieresFois((s) => s.charger);
  const premierLancement = usePremieresFois((s) => s.charge && !s.vues.includes('accueil'));
  const marquerPremiere = usePremieresFois((s) => s.marquer);
  const chargerLesPannes = usePannes((s) => s.charger);
  const chargerUsage = useUsage((s) => s.charger);
  const usageCharge = useUsage((s) => s.charge);

  useEffect(() => {
    loadSaves();
    chargerCompte();
    // Où sont les Documents aujourd'hui : les photos d'un ancien conteneur
    // s'y retrouvent (voir `cheminVivant`).
    chargerDocuments();
    /*
      CE QU'ON N'A PAS ENCORE DIT, LU AU LANCEMENT.

      Tant que le disque n'a pas répondu, RIEN n'est neuf (voir `estNeuve`) :
      c'est le sens prudent, et il évite de montrer une visite guidée une
      demi-seconde avant que le disque ne dise qu'on l'a déjà vue.
    */
    chargerLesPremieresFois();
    /*
      LE MODE D'USAGE — grand public ou électricité (voir `store/usage`).
      Lu au lancement avec le reste : l'écran du plan ne s'ouvre jamais
      avant, et ce qu'il montre en dépend.
    */
    chargerUsage();
    /*
      ET LE JOURNAL DES PANNES, pour que le profil sache s'il a quelque chose
      à montrer. Il est lu au lancement et non à l'ouverture du profil : une
      pastille qui n'apparaît qu'après être entré dans la page ne dit à
      personne qu'il faut y entrer.
    */
    chargerLesPannes();
    /*
      LE RÉGLAGE DU MODE DIAGNOSTIC — lu du disque. Il ne s'allumera que si le
      serveur confirme aussi que ce compte est administrateur (voir plus bas).
    */
    chargerDiag();
    /*
      LA BOÎTE DES NOTIFICATIONS — relue du disque, puis demandée au serveur.
      La pastille de la cloche doit être juste dès l'accueil : c'est elle qui
      dit qu'il y a du nouveau, et personne n'ouvre une boîte pour vérifier.
    */
    useNotifications
      .getState()
      .charger()
      .then(() => useNotifications.getState().rafraichir())
      .catch(() => {});
  }, [
    loadSaves,
    chargerCompte,
    chargerLesPremieresFois,
    chargerLesPannes,
    chargerUsage,
    chargerDiag,
  ]);

  /*
    LE MODE DIAGNOSTIC NE S'ALLUME QUE POUR L'ADMINISTRATEUR, ET S'IL L'A VOULU.

    Deux conditions, pas une : le serveur dit `admin` (sa liste `ADMIN_EMAILS`)
    ET le réglage local est allumé. Dès que l'une tombe, tout s'éteint — et si
    c'est l'admin qui tombe (compte changé, liste mise à jour), le réglage
    retombe POUR DE BON, pour ne pas se rallumer tout seul au prochain compte.
  */
  useEffect(() => {
    if (!compteCharge || !diagCharge) return;
    if (admin && diagActif) {
      activerDiagnostic();
      return;
    }
    desactiverDiagnostic();
    if (!admin && diagActif) reglerDiag(false);
  }, [admin, diagActif, compteCharge, diagCharge, reglerDiag]);

  /*
    CEUX QUI ÉTAIENT LÀ AVANT GARDENT LEURS OUTILS.

    Le jour de la mise à jour, un électricien qui a des dizaines de plans
    équipés ne doit ni voir ses prises disparaître, ni recevoir la question
    « êtes-vous électricien ? ». Dès que la bibliothèque et la préférence
    sont lues, on regarde : des appareils posés quelque part, et le mode
    s'allume tout seul. Une réponse déjà donnée n'est jamais écrasée.
  */
  useEffect(() => {
    if (!savesCharges || !usageCharge) return;
    useUsage.getState().deduireDuPasse(useScanStore.getState().saves);
  }, [savesCharges, usageCharge]);

  /*
    « DIS SIRI, NOUVEAU RELEVÉ » — et l'appui long sur l'icône.

    L'écoute vit ICI, dans le seul composant toujours monté : la demande peut
    arriver alors que l'accueil ne l'est pas — on dit la phrase en marchant,
    l'application était restée sur un plan.

    ELLE SE PREND AU LANCEMENT ET À CHAQUE RETOUR AU PREMIER PLAN. Le
    lancement à froid est le cas le plus fréquent (on parle justement quand
    l'app est fermée) ; le retour couvre l'autre, où iOS ramène l'app sans
    la relancer.

    ET C'EST L'ACCUEIL QUI SCANNE, par son propre chemin — garde du palier
    gratuit comprise. Une porte dérobée qui contournerait l'offre serait un
    défaut, pas une facilité.
  */
  useEffect(() => {
    let vivant = true;
    const traiter = async () => {
      const demande = await prendreLaDemande();
      if (!vivant || !demande) return;
      const ici = useScanStore.getState();
      const suite = suiteDuRaccourci({
        demande,
        screen: ici.screen,
      });
      if (suite.faire === 'scanner') {
        /*
          LE PLAN EN COURS SE RANGE AVANT DE PARTIR : l'écran du plan démonté,
          plus rien ne le retient. Pas écrit, on ne part pas.
        */
        if (ici.screen !== 'home') {
          if (!(await rangerSurLeDisque()) || !vivant) return;
          useScanStore.getState().setScreen('home');
        }
        ici.setRaccourciEnAttente(true);
      } else if (suite.faire === 'ouvrir') {
        const { id } = suite;
        /*
          L'APP S'OUVRE POUR CE PLAN, et la bibliothèque n'est pas encore lue —
          lecture « robustesse » : il était annoncé disparu, alors qu'il
          arrivait un instant plus tard.
        */
        quandLu(() => {
          if (!vivant) return;
          const st = useScanStore.getState();
          // C'est le plan qu'on a sous les yeux : on y est, avec ses « Annuler ».
          if (st.screen === 'result' && st.currentSaveId === id) return;
          const plan = st.saves.find((p) => p.id === id);
          // À la corbeille, il ne s'ouvre pas d'un toucher Spotlight (relevé
          // « bug-fluidité ») : la bibliothèque le cache, on dit où il est.
          /*
            LA MÊME GARDE QUE LA BIBLIOTHÈQUE — agent « novice » : ouvert depuis
            Spotlight, le plan laissait le filet réécrire le relevé interrompu
            par-dessus, et ce qu'on tenait n'était pas rangé.
          */
          if (plan && !plan.corbeille) {
            if (st.brouillon?.saveId === id) st.reprendreBrouillon();
            else sansPerdreLeReleve(async () => {
              if (!(await rangerSurLeDisque()) || !vivant) return;
              useScanStore.getState().oublierBrouillon();
              useScanStore.getState().openSave(id);
            });
          }
          else if (plan) astuce('Ce plan est à la corbeille.', { icone: 'save' });
          else astuce('Ce plan n’est plus sur ce téléphone.', { icone: 'save' });
        });
      }
    };
    traiter();
    const abonne = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') {
        traiter();
        // Les plans qui ne sont pas montés repartent au retour dans l'app : le
        // réseau est souvent revenu entre-temps (peaufinage APPLI).
        useScanStore.getState().mettreEnLigneCeQuiManque().catch(() => {});
        // Un achat validé entre-temps (« Demander l'achat », la banque) ne
        // prévient pas l'app : sans cette relecture, le Pro payé n'arrivait
        // qu'au prochain lancement.
        useAccountStore.getState().rafraichirEcheance().catch(() => {});
        // Un plan touché dans Spotlight arrive parfois juste APRÈS le retour
        // au premier plan : on regarde une seconde fois, un instant plus tard.
        setTimeout(traiter, 700);
        // Et la boîte se relit au retour : un message publié pendant que
        // l'app dormait doit allumer la pastille sans relancer l'app.
        useNotifications.getState().rafraichir().catch(() => {});
        // Les suppressions faites sans réseau repartent : on revient souvent
        // au premier plan en sortant de la cave (voir `rejouerLesSuppressions`).
        if (useScanStore.getState().savesCharges) {
          useScanStore.getState().rejouerLesSuppressions().catch(() => {});
        }
      } else {
        // Un appel, la batterie, iOS qui ferme l'app : le filet s'écrit
        // maintenant, pas dans trente secondes.
        brouillonAuDepart();
        // Et un « Enregistrer » qui attendait ses 600 ms part tout de suite.
        ecrirePlansMaintenant();
      }
    });
    return () => {
      vivant = false;
      abonne.remove();
    };
  }, []);

  /*
    LES PLANS DANS LA RECHERCHE DE L'IPHONE — tenus à jour à chaque
    enregistrement, un instant après : une rafale de sauvegardes n'indexe
    qu'une fois. Voir `ui/spotlight`.

    PAR UN ABONNEMENT, PAS PAR UN SÉLECTEUR — relevé des testeurs : lire
    `saves` ici redessinait l'application ENTIÈRE, l'écran ouvert compris, à
    chaque enregistrement automatique, pour un effet qui ne dessine rien.
    L'abonnement suit la bibliothèque sans jamais demander de rendu.
  */
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const planifier = (saves: ReturnType<typeof useScanStore.getState>['saves']) => {
      clearTimeout(t);
      t = setTimeout(() => indexerLesPlans(saves), 1500);
    };
    const depart = useScanStore.getState();
    if (depart.savesCharges) planifier(depart.saves);
    const desabonner = useScanStore.subscribe((s, avant) => {
      if (!s.savesCharges) return;
      if (s.saves !== avant.saves || !avant.savesCharges) planifier(s.saves);
    });
    return () => {
      desabonner();
      clearTimeout(t);
    };
  }, []);

  /*
    LES PLANS DU COMPTE REDESCENDENT DÈS QUE LES DEUX SONT LÀ.

    Deux chemins mènent ici, et c'est voulu : l'app rouverte avec un compte
    déjà en poche, et la connexion qui suit une réinstallation. Les deux
    lectures — bibliothèque locale et compte — sont asynchrones et
    n'arrivent pas dans un ordre garanti ; on attend donc les DEUX plutôt
    que de parier sur l'une. `repriseAuBesoin` se charge de ne le faire
    qu'une fois.
  */
  useEffect(() => {
    if (!compte || !savesCharges) return;
    // Les suppressions restées sans réseau la dernière fois partent d'abord.
    useScanStore.getState().rejouerLesSuppressions().catch(() => {});
    repriseAuBesoin().catch(() => {
      // Un serveur muet ne se dit pas au lancement : les plans du téléphone
      // sont là, et la reprise se retentera au prochain démarrage.
    });
  }, [compte, savesCharges, repriseAuBesoin]);

  /*
    ET CE QUI N'EST PAS EN LIGNE Y MONTE — au lancement, à la connexion, et le
    jour où l'on prend le Pro : les plans faits avant y ont droit aussi.
  */
  const pro = useAccountStore((s) => s.pro);
  useEffect(() => {
    if (!compte || !savesCharges || !pro) return;
    useScanStore.getState().mettreEnLigneCeQuiManque().catch(() => {});
  }, [compte, savesCharges, pro]);

  /**
   * PAS D'APP SANS COMPTE. La porte d'entrée se montre tant que personne
   * n'est connecté — et rien avant d'avoir LU le stockage : afficher la
   * connexion une demi-seconde à quelqu'un qui a déjà un compte ferait
   * croire à une déconnexion à chaque lancement.
   */
  /*
    RIEN TANT QUE LE COMPTE N'EST PAS LU — mais « rien » n'est pas une page
    vide.

    La règle ne change pas : afficher l'accueil une demi-seconde avant la
    porte d'entrée ferait croire à une déconnexion à chaque lancement. Ce qui
    change, c'est ce qu'on montre pendant ce temps. C'était le fond nu, entre
    l'écran de lancement d'iOS (l'icône, en grand, au centre) et l'accueil :
    une coupure au milieu d'une ouverture se lit comme un plantage.

    Relevé du patron : « au chargement de l'app, mets les 2 logos superposés
    comme on a fait pour l'accueil, mais centré à l'écran ».
  */
  if (!compteCharge) {
    return (
      <SafeAreaProvider>
        <StatusBar
          barStyle={darkContent ? 'dark-content' : 'light-content'}
          backgroundColor={c.bg}
        />
        <EcranChargement />
      </SafeAreaProvider>
    );
  }
  // Sans compte MAIS en invité, l'app s'ouvre : son cœur est local, et le
  // mur de connexion était l'écran où l'on perdait le plus de monde.
  if (!compte && !invite) {
    return (
      <SafeAreaProvider>
        <StatusBar
          barStyle={darkContent ? 'dark-content' : 'light-content'}
          backgroundColor={c.bg}
        />
        <SignInScreen />
      </SafeAreaProvider>
    );
  }

  /**
   * LES MARGES DU SYSTÈME, fournies à toute l'app.
   *
   * L'encoche en haut était absorbée par un `paddingTop` de 58 points écrit
   * à la main ; en bas, rien — et la barre d'outils du plan passait SOUS
   * l'indicateur d'accueil de l'iPhone, ses mots tranchés par le trait
   * blanc. On demande donc au système ce qu'il occupe, plutôt que de le
   * deviner : c'est la même mesure sur un iPhone à encoche, sur un modèle à
   * bouton, et sur un iPad.
   */
  return (
    <SafeAreaProvider>
      <StatusBar
        barStyle={darkContent ? 'dark-content' : 'light-content'}
        backgroundColor={screen === 'scan' ? '#000000' : c.bg}
      />
      {/*
        CHAQUE PAGE ENTRE EN SCÈNE — voir `components/Scene`. Les pages
        qu'on ouvre depuis l'accueil sont POUSSÉES, comme la pile d'iOS ;
        l'accueil et le plan se FONDENT ; la caméra et le scan restent à
        l'image même — on ne fait pas attendre un capteur.
      */}
      {screen === 'home' && (
        <Scene entree="fondu">
          <HomeScreen />
        </Scene>
      )}
      {screen === 'profil' && (
        <Scene entree="poussee">
          <ProfilScreen />
        </Scene>
      )}
      {screen === 'notifications' && (
        <Scene entree="poussee">
          <NotificationsScreen />
        </Scene>
      )}
      {screen === 'confidentialite' && (
        <Scene entree="poussee">
          <ConfidentialiteScreen />
        </Scene>
      )}
      {screen === 'scan' && <ScanScreen />}
      {screen === 'result' && (
        <Scene entree="fondu">
          <ResultScreen />
        </Scene>
      )}
      {screen === 'library' && (
        <Scene entree="poussee">
          <LibraryScreen />
        </Scene>
      )}
      {screen === 'diagnostic' && (
        <Scene entree="poussee">
          <DiagnosticPlanScreen />
        </Scene>
      )}
      {screen === 'export' && (
        <Scene entree="poussee">
          <ExportScreen />
        </Scene>
      )}
      {screen === 'camera' && <CameraScreen />}
      <PaywallScreen />
      {/*
        LE PREMIER LANCEMENT, ET RIEN QU'UNE FOIS.

        Il ne se montre que sur l'ACCUEIL : quelqu'un qui a un scan en cours
        — l'application rouverte au milieu d'un relevé — n'a pas à recevoir
        une présentation par-dessus son travail.
      */}
      {screen === 'home' && premierLancement && (
        <PremierLancement onFini={() => marquerPremiere('accueil')} />
      )}
      <SurprisePro />
      {/* Nos alertes à nous : voir `src/ui/alerte.ts`. Montée ici parce
          qu'un message d'erreur doit survivre à l'écran qui l'a levé — on
          apprend souvent EN QUITTANT qu'un enregistrement a échoué. */}
      <AlerteHote />
      {/* La bulle d'un bouton qui n'a rien à montrer : voir `src/ui/bulle.ts`. */}
      <BulleHote />
      {/*
        ET LE MOT QUI PASSE — voir `src/ui/astuce.ts`. Monté ici pour la même
        raison que l'alerte : une astuce naît là où le geste se produit, et
        l'écran qui l'a levée peut disparaître avant elle. C'est même le cas
        de la plus importante, celle du plan qu'on vient d'enregistrer juste
        avant de sortir.
      */}
      <AstuceHote />
    </SafeAreaProvider>
  );
}
