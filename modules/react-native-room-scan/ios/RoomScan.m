#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>
#import <React/RCTViewManager.h>

@interface RCT_EXTERN_MODULE(RoomScanModule, NSObject)
RCT_EXTERN_METHOD(isSupported:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(startRoomScan:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(startAdditionalScan:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(stopRoomScan:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(pauseRoomScan)
RCT_EXTERN_METHOD(abandonRoomScan)
RCT_EXTERN_METHOD(mettreDeCoteLeScan:(nonnull NSNumber *)jeton)
RCT_EXTERN_METHOD(reprendreDeCote:(nonnull NSNumber *)jeton)
RCT_EXTERN_METHOD(garderDeCote:(nonnull NSArray *)jetons)
RCT_EXTERN_METHOD(resumeRoomScan)
RCT_EXTERN_METHOD(montrerEnDirect:(nonnull NSArray *)lectures)
RCT_EXTERN_METHOD(prendreLeSecours:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(effacerLeSecours)
RCT_EXTERN_METHOD(garderLeSecours)
RCT_EXTERN_METHOD(cameraStatus:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(requestCamera:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setTorch:(BOOL)on resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
@end

@interface RCT_EXTERN_MODULE(RoomScanEvents, RCTEventEmitter)
@end

@interface RCT_EXTERN_MODULE(RoomScanHaptics, NSObject)
RCT_EXTERN_METHOD(tap:(NSString *)kind)
@end


// Quatre habits pour le meme glyphe : voir RoomScanIcone.
@interface RCT_EXTERN_MODULE(RoomScanIcone, NSObject)
RCT_EXTERN_METHOD(poser:(NSString *)nom
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end

// « Dis Siri, nouveau releve » : voir RoomScanRaccourci.
@interface RCT_EXTERN_MODULE(RoomScanRaccourci, NSObject)
RCT_EXTERN_METHOD(prendre:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(indexer:(NSArray *)fiches)
@end

@interface RCT_EXTERN_MODULE(RoomScanAccount, NSObject)
RCT_EXTERN_METHOD(accountMarker:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(setAccountMarker:(NSString *)json
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(appleSignIn:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(purchasePro:(NSString *)productId
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(restorePro:(NSArray *)productIds
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(proExpiry:(NSArray *)productIds
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(proProducts:(NSArray *)productIds
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(presentOfferCode:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(webAuth:(NSString *)url
                  scheme:(NSString *)scheme
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end

@interface RCT_EXTERN_MODULE(RoomScanPhoto, NSObject)
RCT_EXTERN_METHOD(cleanModels:(NSArray *)gardes
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(takePhoto:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(deletePhotos:(NSArray *)paths
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(readPhoto:(NSString *)path
                  maxSide:(nonnull NSNumber *)maxSide
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(restorePhoto:(NSString *)assetId
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(photoAccess:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(pickLimitedPhotos:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(documentsDir:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
@end

@interface RCT_EXTERN_MODULE(RoomScanHeading, NSObject)
RCT_EXTERN_METHOD(start:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(stop:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(heading:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
@end

@interface RCT_EXTERN_MODULE(RoomScanExport, NSObject)
RCT_EXTERN_METHOD(sharePDF:(NSString *)base64
                  filename:(NSString *)filename
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(shareText:(NSString *)content
                  filename:(NSString *)filename
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(shareFile:(NSString *)path
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
// L'aperçu du dossier : chaque feuille en JPEG, floutée et filigranée sans abonnement.
RCT_EXTERN_METHOD(apercuPdf:(NSString *)base64
                  largeur:(nonnull NSNumber *)largeur
                  flou:(nonnull NSNumber *)flou
                  filigrane:(NSString *)filigrane
                  maxPages:(nonnull NSNumber *)maxPages
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
// Une part d'une feuille du dernier dossier net, plus fine, quand on la pince.
RCT_EXTERN_METHOD(apercuPdfZone:(nonnull NSNumber *)rang
                  part:(NSArray<NSNumber *> *)part
                  largeur:(nonnull NSNumber *)largeur
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(oublierApercu)
@end

@interface RCT_EXTERN_MODULE(RoomScanViewManager, RCTViewManager)
@end

/*
  LE CANEVAS DE LA VUE 3D — une seule vue pour tout le modele, la ou l on
  posait une vue par face. Les formes voyagent en NOMBRES (un tableau plat)
  et les styles en clair, chacun dit une seule fois : ce qui traverse le
  pont soixante fois par seconde doit se lire sans etre analyse.
*/
@interface RCT_EXTERN_MODULE(RoomScanCanvasManager, RCTViewManager)
RCT_EXPORT_VIEW_PROPERTY(formes, NSArray)
RCT_EXPORT_VIEW_PROPERTY(styles, NSArray)
@end

/*
  LA REGIE DE LA VISITE — la camera posee directement sur la vue, retrouvee
  par sa cle : six nombres, sans reconvertir toutes les proprietes de la vue.
*/
@interface RCT_EXTERN_MODULE(RoomScanVisiteRegie, NSObject)
RCT_EXTERN_METHOD(camera:(NSString *)cle valeurs:(NSArray *)valeurs)
RCT_EXTERN_METHOD(orbite:(NSString *)cle valeurs:(NSArray *)valeurs)
RCT_EXTERN_METHOD(levee:(NSString *)cle k:(nonnull NSNumber *)k solY:(nonnull NSNumber *)solY)
RCT_EXTERN_METHOD(tenir:(NSString *)cle objet:(NSString *)objet flux:(NSArray *)flux place:(NSArray *)place)
RCT_EXTERN_METHOD(bouger:(NSString *)cle objet:(NSString *)objet place:(NSArray *)place)
RCT_EXTERN_METHOD(lacher:(NSString *)cle objet:(NSString *)objet)
RCT_EXTERN_METHOD(estomper:(NSString *)cle
                  objets:(NSArray *)objets
                  opacite:(nonnull NSNumber *)opacite
                  duree:(nonnull NSNumber *)duree)
RCT_EXTERN_METHOD(carteLibre:(RCTResponseSenderBlock)libre)
RCT_EXTERN_METHOD(passer:(NSString *)cle
                  poses:(NSArray *)poses
                  kVers:(nonnull NSNumber *)kVers
                  pivot:(nonnull NSNumber *)pivot
                  duree:(nonnull NSNumber *)duree
                  repart:(BOOL)repart
                  fini:(RCTResponseSenderBlock)fini)
RCT_EXTERN_METHOD(veiller:(nonnull NSNumber *)numero)
RCT_EXTERN_METHOD(finDeVeille:(nonnull NSNumber *)numero gel:(RCTResponseSenderBlock)gel)
RCT_EXTERN_METHOD(realiteAugmentee:(NSString *)cle
                  secours:(NSString *)secours
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end

/*
  LA VISITE A LA PREMIERE PERSONNE — SceneKit. La scene voyage UNE fois, en
  triangles ; ensuite seule la camera change, six nombres par image.
*/
@interface RCT_EXTERN_MODULE(RoomScanVisiteManager, RCTViewManager)
RCT_EXPORT_VIEW_PROPERTY(cle, NSString)
RCT_EXPORT_VIEW_PROPERTY(maillage, NSArray)
RCT_EXPORT_VIEW_PROPERTY(aretes, NSArray)
RCT_EXPORT_VIEW_PROPERTY(sols, NSArray)
RCT_EXPORT_VIEW_PROPERTY(camera, NSArray)
RCT_EXPORT_VIEW_PROPERTY(fond, NSString)
RCT_EXPORT_VIEW_PROPERTY(orientes, NSArray)
RCT_EXPORT_VIEW_PROPERTY(ecorche, NSArray)
RCT_EXPORT_VIEW_PROPERTY(legers, NSArray)
RCT_EXPORT_VIEW_PROPERTY(voile, BOOL)
RCT_EXPORT_VIEW_PROPERTY(facadesOuvertes, BOOL)
RCT_EXPORT_VIEW_PROPERTY(orbite, NSArray)
RCT_EXPORT_VIEW_PROPERTY(levee, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(solY, NSNumber)
RCT_EXPORT_VIEW_PROPERTY(meubles, NSArray)
RCT_EXPORT_VIEW_PROPERTY(hors, NSArray)
RCT_EXPORT_VIEW_PROPERTY(baies, NSArray)
RCT_EXPORT_VIEW_PROPERTY(foyers, NSArray)
RCT_EXPORT_VIEW_PROPERTY(emprises, NSArray)
RCT_EXPORT_VIEW_PROPERTY(jardin, BOOL)
RCT_EXPORT_VIEW_PROPERTY(soir, BOOL)
RCT_EXPORT_VIEW_PROPERTY(textures, NSArray)
RCT_EXPORT_VIEW_PROPERTY(texturees, NSArray)
RCT_EXPORT_VIEW_PROPERTY(onPremiereImage, RCTDirectEventBlock)
@end


/*
  LE TELEMETRE LASER — un emetteur : c est l appareil qui parle quand on
  appuie sur SON bouton, pas l application qui l interroge.
*/
@interface RCT_EXTERN_MODULE(RoomScanLaser, RCTEventEmitter)
RCT_EXTERN_METHOD(chercher:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(arreter:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(connecter:(NSString *)identifiant
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(deconnecter:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end

/*
  LE SERVICE CLIENT — le composeur d'iOS, rempli d'avance, et le choix
  d'une image pour la piece jointe. C'est l'utilisateur qui appuie sur
  « Envoyer » : rien ne part dans son dos.
*/
@interface RCT_EXTERN_MODULE(RoomScanSupport, NSObject)
RCT_EXTERN_METHOD(composeMail:(NSString *)destinataire
                  subject:(NSString *)subject
                  body:(NSString *)body
                  attachment:(NSString *)attachment
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(pickImage:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
/* Le diagnostic d'un plan : un dossier texte joint, et qui l'envoie. */
RCT_EXTERN_METHOD(composeMailTexte:(NSString *)destinataire
                  subject:(NSString *)subject
                  body:(NSString *)body
                  fileName:(NSString *)fileName
                  content:(NSString *)content
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(infos:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end

/*
  LE MODE DIAGNOSTIC — reserve a l'administrateur. Le bouton-interrupteur :
  premier appui, la session enregistre l'ecran et les gestes (« debut ») ;
  second appui, une note puis « envoyer » (ou « jete »). C'est un emetteur
  (RCTEventEmitter), comme le telemetre : il emet pour lui-meme.
  Voir RoomScanDiagnostic.swift et src/diagnostic/.
*/
@interface RCT_EXTERN_MODULE(RoomScanDiagnostic, RCTEventEmitter)
RCT_EXTERN_METHOD(demarrer:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(arreter:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(enCours:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end

/*
  LE VERRE DES BOUTONS DU PLAN — la matiere d iOS, en fond des capsules.
*/
@interface RCT_EXTERN_MODULE(RoomScanVerreManager, RCTViewManager)
RCT_EXPORT_VIEW_PROPERTY(sombre, BOOL)
RCT_EXPORT_VIEW_PROPERTY(rayon, NSNumber)
@end
