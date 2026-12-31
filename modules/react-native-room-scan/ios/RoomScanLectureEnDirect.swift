import Foundation
import simd

/**
 CE QUE LE LECTEUR DE RELIEFS DIT PENDANT LE SCAN — la place est prête, il n'est
 pas encore branché. Il vit en JavaScript, comme celui de la fin du scan (un seul
 juge) ; il envoie une liste (`LectureEnDirect`), mètres et repère de la session.

 - « sur » : un coffre de volet. Il s'allume et dit son nom. PAS SA COTE : la
   mesure du plan vient de la lecture de fin de scan, à deux ou trois centimètres
   près de celle-ci. Afficher 22 et dessiner 24, ce serait se dédire.
 - « aVoir » : l'endroit qui manque, au même titre que ceux qu'on trouve seuls.
 - « rien » : on se tait.
 - Un RETOUR ne s'annonce pas : son lecteur est éteint (14 à 37 faux sur 336
   pièges). Seul s'allume celui que RoomPlan rend lui-même comme un mur.

 Ce qui arrive du JavaScript peut être abîmé : une valeur absurde s'ignore.
 */
struct LectureEnDirect {
  private(set) var coffres: [FormeDuScan] = []
  private(set) var aVoir: [EndroitDuScan] = []

  /// Un mur absent de la réponse n'a pas été relu : ce qu'on en montrait reste. « rien » l'efface.
  mutating func recevoir(_ liste: [[String: Any]]) {
    let relus = Set(liste.compactMap { $0["cle"] as? String })
    let neuf = Self.lire(liste)
    coffres = coffres.filter { !relus.contains($0.id) } + neuf.coffres
    aVoir = aVoir.filter { e in !relus.contains { e.cle == Self.PREFIXE + $0 } } + neuf.aVoir
  }

  private static let PREFIXE = "lecteur-"

  static func lire(_ liste: [[String: Any]]) -> (coffres: [FormeDuScan], aVoir: [EndroitDuScan]) {
    var coffres: [FormeDuScan] = []
    var aVoir: [EndroitDuScan] = []
    for l in liste {
      guard let cle = l["cle"] as? String, l["quoi"] as? String == "coffre" else { continue }
      switch l["etat"] as? String {
      case "sur":
        guard let v = l["volume"] as? [String: Any], let (c, u) = place(v),
              let largeur = metres(v["largeur"], 0.3...8), let hauteur = metres(v["hauteur"], 0.03...1.2),
              let avance = metres(v["avance"], 0.03...1.2) else { continue }
        coffres.append(FormeDuScan(id: cle, genre: .coffre, nom: "Coffre de volet", pose: pose(c, u),
                                   taille: SIMD3<Float>(largeur, hauteur, avance)))
      case "aVoir":
        guard let m = l["manque"] as? [String: Any], let (c, u) = place(m), let largeur = metres(m["largeur"], 0.2...8) else { continue }
        let n = SIMD3<Float>(-u.z, 0, u.x)
        // Le dessous d'un coffre se lit d'en bas ; le reste, de face.
        let (v, face) = m["quoi"] as? String == "dessous" ? (n * 0.3, SIMD3<Float>(0, -1, 0)) : (SIMD3<Float>(0, 0.35, 0), n)
        aVoir.append(EndroitDuScan(cle: PREFIXE + cle, rang: .dessus, pans: [
          .init(o: c - (u * largeur + v) / 2, u: u * largeur, v: v, n: face),
        ]))
      default:
        continue
      }
    }
    return (coffres, aVoir)
  }

  private static func nombre(_ v: Any?) -> Float? {
    guard let x = (v as? NSNumber)?.floatValue, x.isFinite else { return nil }
    return x
  }

  private static func metres(_ v: Any?, _ bornes: ClosedRange<Float>) -> Float? {
    nombre(v).flatMap { bornes.contains($0) ? $0 : nil }
  }

  /// Le centre, et l'axe de la largeur, à plat et de longueur un.
  private static func place(_ d: [String: Any]) -> (SIMD3<Float>, SIMD3<Float>)? {
    guard let c = (d["centre"] as? [Any])?.compactMap(nombre), c.count == 3, c.allSatisfy({ abs($0) < 1000 }),
          let a = (d["axe"] as? [Any])?.compactMap(nombre), a.count == 2 else { return nil }
    let u = SIMD3<Float>(a[0], 0, a[1])
    guard simd_length(u) > 0.01 else { return nil }
    return (SIMD3<Float>(c[0], c[1], c[2]), simd_normalize(u))
  }

  private static func pose(_ c: SIMD3<Float>, _ u: SIMD3<Float>) -> simd_float4x4 {
    simd_float4x4(columns: (SIMD4<Float>(u.x, 0, u.z, 0), SIMD4<Float>(0, 1, 0, 0), SIMD4<Float>(-u.z, 0, u.x, 0),
                            SIMD4<Float>(c.x, c.y, c.z, 1)))
  }
}
