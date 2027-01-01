import Foundation
import Metal
import SceneKit
import UIKit

/*
  LA LUMIÈRE DE LA VISITE — relevé du patron (30/12/2026) : « la visite n'est pas
  aussi réaliste que sur le modèle 3D ». La maquette a un ciel qui porte des
  ombres ; dedans, le plafond le bouche, et une lampe à ombres par pièce coûterait
  à chaque image. Le jour se calcule donc UNE fois, à l'ouverture, sur la file du
  chantier (voir `RoomScanJour.m`), et se range dans une image : murs, sols et
  plafonds la relisent. Par image rendue, c'est moins cher que les trois lumières
  d'avant, que ces surfaces ne calculent plus.

  Sans `baies` (un JavaScript plus ancien) ou si le calcul se refuse, rien de tout
  ceci ne sert : la visite garde sa lumière d'avant.
*/

// Le calcul est en C, dans le même module : appelé par son nom, sans en-tête à publier.
@_silgen_name("jour_ouvrir")
private func jourOuvrir(
  _ maillage: UnsafePointer<Float>, _ nM: Int32, _ sols: UnsafePointer<Float>, _ nS: Int32,
  _ meubles: UnsafePointer<Float>, _ nF: Int32, _ baies: UnsafePointer<Float>, _ nB: Int32,
  _ foyers: UnsafePointer<Float>, _ nL: Int32
) -> UnsafeMutableRawPointer?

@_silgen_name("jour_part")
private func jourPart(_ jour: UnsafeMutableRawPointer, _ etape: Int32, _ part: Int32, _ sur: Int32)

@_silgen_name("jour_relier")
private func jourRelier(_ jour: UnsafeMutableRawPointer)

@_silgen_name("jour_largeur")
private func jourLargeur(_ jour: UnsafeMutableRawPointer) -> Int32

@_silgen_name("jour_hauteur")
private func jourHauteur(_ jour: UnsafeMutableRawPointer) -> Int32

@_silgen_name("jour_finir")
private func jourFinir(
  _ jour: UnsafeMutableRawPointer, _ pixels: UnsafeMutablePointer<UInt8>,
  _ uvMaillage: UnsafeMutablePointer<Float>, _ maillage: UnsafePointer<Float>,
  _ uvSols: UnsafeMutablePointer<Float>, _ sols: UnsafePointer<Float>,
  _ meubles: UnsafeMutablePointer<Float>, _ nF: Int32, _ ambres: UnsafeMutablePointer<Float>)

@_silgen_name("jour_liberer")
private func jourLiberer(_ jour: UnsafeMutableRawPointer)

/// Le jour d'un logement : son image, et où chaque surface la lit.
struct JourCuit {
  let image: MTLTexture
  /// Deux nombres par sommet, trois sommets par triangle.
  let uvMaillage: [Float]
  let uvSols: [Float]
  /// Les meubles reçus, leur part de jour multipliée par celle de leur coin.
  let meubles: [Float]
  /// Par sommet de meuble, dans l'ordre : la part dorée de sa lumière (0 : un jour blanc).
  let ambres: [Float]
  /// Huit nombres par baie (voir `baiesDuJour`, en JavaScript).
  let baies: [Float]
  /// Douze nombres par foyer de luminaire (voir `foyersEnNombres`, en JavaScript).
  let foyers: [Float]
  /// Le soleil des sols, vu de dessus (voir `soleilVuDeDessus`).
  let soleil: SoleilAuSol?
}

/// Une image du logement vu de dessus, et son cadre : le coin (x, z), puis l'inverse de ses côtés.
struct SoleilAuSol {
  let image: MTLTexture
  let cadre: SCNVector4
}

extension RoomScanVisite {
  /**
   * CUIRE LE JOUR. Les parts se partagent les cœurs ; `encore` dit si le résultat
   * sert toujours — une reconstruction plus récente arrête celle-ci.
   */
  static func cuireLeJour(
    maillage: [Float], sols: [Float], meubles: [Float], baies: [Float], foyers: [Float],
    encore: @escaping () -> Bool
  ) -> JourCuit? {
    let trous: [Float] = Array(baies.dropFirst())
    guard let jour = jourOuvrir(
      maillage, Int32(maillage.count), sols, Int32(sols.count),
      meubles, Int32(meubles.count), trous, Int32(trous.count), foyers, Int32(foyers.count))
    else { return nil }
    defer { jourLiberer(jour) }
    let parts = 24
    DispatchQueue.concurrentPerform(iterations: parts) { (part: Int) in
      if encore() { jourPart(jour, 0, Int32(part), Int32(parts)) }
    }
    jourRelier(jour)
    DispatchQueue.concurrentPerform(iterations: parts) { (part: Int) in
      if encore() { jourPart(jour, 1, Int32(part), Int32(parts)) }
    }
    guard encore() else { return nil }
    let largeur = Int(jourLargeur(jour))
    let hauteur = Int(jourHauteur(jour))
    guard largeur > 0, hauteur > 0, largeur * hauteur < 1 << 24 else { return nil }
    var pixels = [UInt8](repeating: 255, count: largeur * hauteur * 4)
    var uvMaillage = [Float](repeating: 0, count: maillage.count / 12 * 6 + 1)
    var uvSols = [Float](repeating: 0, count: sols.count + 1)
    var eclaires: [Float] = meubles
    var ambres = [Float](repeating: 0, count: meubles.count / 8 + 1)
    jourFinir(
      jour, &pixels, &uvMaillage, maillage, &uvSols, sols, &eclaires, Int32(meubles.count), &ambres)
    guard let image = imageDuJour(pixels, largeur: largeur, hauteur: hauteur) else { return nil }
    return JourCuit(
      image: image, uvMaillage: uvMaillage, uvSols: uvSols, meubles: eclaires, ambres: ambres, baies: trous,
      foyers: foyers,
      soleil: soleilVuDeDessus(sols, uvSols, pixels, largeur: largeur, hauteur: hauteur))
  }

  private static let carteGraphique = MTLCreateSystemDefaultDevice()

  /**
   * L'IMAGE VA DROIT À LA CARTE GRAPHIQUE. Sa quatrième part n'est pas une transparence :
   * c'est le soleil (voir `nuanceurDuJour`). Une image du système l'aurait multipliée au
   * reste, et perdu l'ombre ; posée telle quelle, elle épargne aussi une copie.
   */
  private static func imageDuJour(
    _ pixels: [UInt8], largeur: Int, hauteur: Int, gris: Bool = false
  ) -> MTLTexture? {
    let d = MTLTextureDescriptor.texture2DDescriptor(
      pixelFormat: gris ? .r8Unorm : .rgba8Unorm_srgb, width: largeur, height: hauteur, mipmapped: false)
    d.usage = .shaderRead
    d.storageMode = .shared
    guard let t = carteGraphique?.makeTexture(descriptor: d) else { return nil }
    t.replace(
      region: MTLRegionMake2D(0, 0, largeur, hauteur), mipmapLevel: 0, withBytes: pixels, bytesPerRow: largeur * (gris ? 1 : 4))
    return t
  }

  /**
   * LE SOLEIL PASSE SUR LE TAPIS. Il s'arrêtait à son bord : un tapis est un meuble, il ne lit pas
   * l'image du sol. On la lui donne vue de dessus, un point tous les cinq centimètres ; seules les
   * étoffes posées à plat la lisent (voir `nuanceurTapis`). Rien si aucun sol n'est au soleil.
   */
  private static func soleilVuDeDessus(
    _ sols: [Float], _ uv: [Float], _ pixels: [UInt8], largeur: Int, hauteur: Int
  ) -> SoleilAuSol? {
    var tris: [(Int, Int)] = []  // où commence le triangle dans `sols`, et dans `uv`
    var i = 0
    while i + 6 <= sols.count {
      let brut: Float = sols[i + 5]
      let n: Int = brut > 0 && brut < 1e6 ? Int(brut) : 0
      i += 6
      guard n > 0, i + n * 9 <= sols.count, (tris.count + n) * 6 <= uv.count else { break }
      for t in 0..<n { tris.append((i + t * 9, tris.count * 6)) }
      i += n * 9
    }
    var (x0, x1, z0, z1): (Float, Float, Float, Float) = (.infinity, -.infinity, .infinity, -.infinity)
    for (s, _) in tris {
      for k in 0..<3 {
        x0 = min(x0, sols[s + k * 3]); x1 = max(x1, sols[s + k * 3])
        z0 = min(z0, sols[s + k * 3 + 2]); z1 = max(z1, sols[s + k * 3 + 2])
      }
    }
    guard x1 - x0 > 0.1, z1 - z0 > 0.1, x1 - x0 < 150, z1 - z0 < 150 else { return nil }
    let pas: Float = max(0.05, max(x1 - x0, z1 - z0) / 1024)
    let l = Int(((x1 - x0) / pas).rounded(.up))
    let h = Int(((z1 - z0) / pas).rounded(.up))
    var vu = [UInt8](repeating: 0, count: l * h)
    var utile = false
    for (s, u) in tris {
      let (ax, az, bx, bz) = (sols[s], sols[s + 2], sols[s + 3], sols[s + 5])
      let (cx, cz) = (sols[s + 6], sols[s + 8])
      let det: Float = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      guard abs(det) > 1e-6 else { continue }
      let a0 = max(0, Int((min(ax, bx, cx) - x0) / pas)), a1 = min(l - 1, Int((max(ax, bx, cx) - x0) / pas))
      let b0 = max(0, Int((min(az, bz, cz) - z0) / pas)), b1 = min(h - 1, Int((max(az, bz, cz) - z0) / pas))
      guard a0 <= a1, b0 <= b1 else { continue }
      for b in b0...b1 {
        for a in a0...a1 {
          let x: Float = x0 + (Float(a) + 0.5) * pas - cx
          let z: Float = z0 + (Float(b) + 0.5) * pas - cz
          let p: Float = ((bz - cz) * x + (cx - bx) * z) / det
          let q: Float = ((cz - az) * x + (ax - cx) * z) / det
          let r: Float = 1 - p - q
          if p < -0.01 || q < -0.01 || r < -0.01 { continue }
          let m = Int((uv[u] * p + uv[u + 2] * q + uv[u + 4] * r) * Float(largeur))
          let n = Int((uv[u + 1] * p + uv[u + 3] * q + uv[u + 5] * r) * Float(hauteur))
          guard m >= 0, n >= 0, m < largeur, n < hauteur else { continue }
          let soleil = pixels[(n * largeur + m) * 4 + 3]
          vu[b * l + a] = soleil
          if soleil > 64 { utile = true }
        }
      }
    }
    guard utile, let image = imageDuJour(vu, largeur: l, hauteur: h, gris: true) else { return nil }
    return SoleilAuSol(
      image: image, cadre: SCNVector4(x: x0, y: z0, z: 1 / (Float(l) * pas), w: 1 / (Float(h) * pas)))
  }

  // ------------------------------------------------------------- matières

  /*
    LA TEINTE × SON JOUR, ET RIEN D'AUTRE. Le jour voyage dans l'émission de la
    matière ; le résultat est écrit en entier ici, aucune lampe de la scène n'y
    touche. 1,25 : la marge de l'image (`MARGE`, RoomScanJour.m).

    LE SOLEIL A UN BORD. L'image a un point tous les quatre centimètres : peinte dedans, la
    tache de soleil n'était qu'une lueur. Elle voyage à part, dans la quatrième part de
    l'image (la portion du point que le soleil touche), et se tranche ici, à l'écran.
  */
  private static let jourRecu = """
    float3 jourRecu = _surface.emission.rgb * 1.25
      + float3(1.0, 0.93, 0.80) * (0.60 * smoothstep(0.25, 0.75, _surface.emission.a));
    """
  private static let nuanceurDuJour = """
    #pragma body
    \(jourRecu)
    _output.color.rgb = _surface.diffuse.rgb * jourRecu;
    """

  /*
    UN SOL POLI RENVOIE LA FENÊTRE, ET LES LAMPES. Un carrelage mat de face devient miroir
    au ras du regard : la baie s'y étire, d'autant plus floue qu'elle est loin. Trois
    baies au plus par sol, un rectangle chacune, sans rien rendre une seconde fois :
    `centre` porte la demi-hauteur en w, `cote` la demi-largeur (x, z) et sa longueur.
    Une salle d'eau n'a souvent pas de fenêtre : quatre lampes au plus s'y mirent, en lueur
    (`lampe` : son centre, son rayon en w). Dehors est bien plus clair que dedans : 2,4.
    Le banc web porte les mêmes lignes (`PEAU`, rendu-visite.js) : on les change ensemble.
  */
  private static let nuanceurReflet = """
    #pragma arguments
    float poli;
    float4 centreA;
    float4 centreB;
    float4 centreC;
    float4 coteA;
    float4 coteB;
    float4 coteC;
    float4 lampeA;
    float4 lampeB;
    float4 lampeC;
    float4 lampeD;
    #pragma body
    \(jourRecu)
    float3 teinteDuSol = _surface.diffuse.rgb * jourRecu;
    float3 lieu = (scn_frame.inverseViewTransform * float4(_surface.position, 1.0)).xyz;
    float3 regard = normalize(lieu - scn_frame.inverseViewTransform[3].xyz);
    float rasant = 0.05 + 0.96 * pow(1.0 - clamp(-regard.y, 0.0, 1.0), 5.0);
    float3 renvoi = float3(regard.x, -regard.y, regard.z);
    float4 centres[3] = { centreA, centreB, centreC };
    float4 cotes[3] = { coteA, coteB, coteC };
    float vu = 0.0;
    for (int k = 0; k < 3; k++) {
      float4 c = centres[k];
      float4 u = cotes[k];
      if (c.w <= 0.0) continue;
      float2 n = float2(-u.y, u.x) / u.z;
      float d = dot(renvoi.xz, n);
      if (abs(d) < 0.001) continue;
      float t = dot(c.xz - lieu.xz, n) / d;
      if (t <= 0.0) continue;
      float3 q = lieu + renvoi * t;
      float enLargeur = abs(dot(q.xz - c.xz, u.xy) / u.z) - u.z;
      float enHauteur = abs(q.y - c.y) - c.w;
      float flou = 0.03 + 0.05 * t;
      vu += (1.0 - smoothstep(-flou, flou, enLargeur)) * (1.0 - smoothstep(-flou, flou, enHauteur));
    }
    float4 lampes[4] = { lampeA, lampeB, lampeC, lampeD };
    float lueur = 0.0;
    for (int k = 0; k < 4; k++) {
      float4 c = lampes[k];
      if (c.w <= 0.0 || renvoi.y < 0.02) continue;
      float t = (c.y - lieu.y) / renvoi.y;
      float e = length(lieu.xz + renvoi.xz * t - c.xz) / (c.w + mix(0.55, 0.16, poli) + 0.06 * t);
      lueur += exp(-2.5 * e * e);
    }
    float3 miroir = mix(jourRecu * 0.80, float3(2.4), min(1.0, vu))
      + float3(1.0, 0.90, 0.72) * (2.4 * poli * min(1.0, lueur));
    _output.color.rgb = mix(teinteDuSol, miroir, rasant * poli);
    """

  private static func matiereDuJour(_ jour: JourCuit, canal: Int) -> SCNMaterial {
    let m = SCNMaterial()
    m.lightingModel = .constant
    m.diffuse.contents = UIColor.white
    m.emission.contents = jour.image
    m.emission.mappingChannel = canal
    m.emission.wrapS = .clamp
    m.emission.wrapT = .clamp
    m.emission.mipFilter = .none
    m.emission.minificationFilter = .linear
    m.emission.magnificationFilter = .linear
    m.isDoubleSided = true
    m.shaderModifiers = [.fragment: nuanceurDuJour]
    return m
  }

  /// Une source de sommets, d'un tableau de flottants.
  private static func flottants(
    _ v: [Float], _ s: SCNGeometrySource.Semantic, par n: Int
  ) -> SCNGeometrySource {
    let donnees: Data = v.withUnsafeBufferPointer { Data(buffer: $0) }
    return SCNGeometrySource(
      data: donnees, semantic: s, vectorCount: v.count / n, usesFloatComponents: true,
      componentsPerVector: n, bytesPerComponent: 4, dataOffset: 0, dataStride: n * 4)
  }

  private static func triangles(_ sources: [SCNGeometrySource], sommets: Int, _ m: SCNMaterial) -> SCNNode {
    let indices: [Int32] = (0..<Int32(sommets)).map { $0 }
    let g = SCNGeometry(
      sources: sources, elements: [SCNGeometryElement(indices: indices, primitiveType: .triangles)])
    g.materials = [m]
    let noeud = SCNNode(geometry: g)
    noeud.castsShadow = false
    return noeud
  }

  /** Les murs et les plafonds : leur couleur par sommet, leur jour par image. Un seul dessin. */
  static func noeudDuBati(_ v: [Float], jour: JourCuit) -> SCNNode? {
    let n = v.count / 12
    guard n > 0, jour.uvMaillage.count >= n * 6 else { return nil }
    var positions: [Float] = []
    var couleurs: [Float] = []
    positions.reserveCapacity(n * 9)
    couleurs.reserveCapacity(n * 12)
    for t in 0..<n {
      let b = t * 12
      positions.append(contentsOf: v[b..<(b + 9)])
      let r: Float = lumiere(v[b + 9])
      let g: Float = lumiere(v[b + 10])
      let bl: Float = lumiere(v[b + 11])
      for _ in 0..<3 {
        couleurs.append(r)
        couleurs.append(g)
        couleurs.append(bl)
        couleurs.append(1)
      }
    }
    let uv: [Float] = Array(jour.uvMaillage[0..<(n * 6)])
    let sources: [SCNGeometrySource] = [
      flottants(positions, .vertex, par: 3), flottants(couleurs, .color, par: 4), flottants(uv, .texcoord, par: 2),
    ]
    return triangles(sources, sommets: n * 3, matiereDuJour(jour, canal: 0))
  }

  // ----------------------------------------------------------------- sols

  /** Les sols : leur image, leur jour, et pour ce qui est poli le reflet des baies. */
  static func noeudsDesSols(_ v: [Float], choix: Rendu, jour: JourCuit) -> [SCNNode] {
    var i = 0
    var rang = 0
    var out: [SCNNode] = []
    while i + 6 <= v.count {
      let matiere: Int = v[i] == 1 ? 1 : v[i] == 2 ? 2 : 0
      let enX: Bool = v[i + 1] == 0
      let brute = UIColor(
        red: CGFloat(v[i + 2]), green: CGFloat(v[i + 3]), blue: CGFloat(v[i + 4]), alpha: 1)
      let teinte: UIColor = choix.albedoSol.map { teinteReelle(brute, plafond: $0) } ?? brute
      let brut: Float = v[i + 5]
      let n: Int = brut > 0 && brut < 1e6 ? Int(brut) : 0
      i += 6
      guard n > 0, i + n * 9 <= v.count, rang + n * 6 <= jour.uvSols.count else { break }
      let points: [Float] = Array(v[i..<(i + n * 9)])
      // Le carrelage tient seize carreaux dans son image : aucun n'est tout à fait du ton de l'autre.
      let long: Float = matiere == 2 ? 2.4 : 2.6
      let large: Float = matiere == 2 ? 2.4 : 1.3
      var uv: [Float] = []
      uv.reserveCapacity(n * 6)
      for k in 0..<(n * 3) {
        let x: Float = points[k * 3]
        let z: Float = points[k * 3 + 2]
        uv.append((enX ? x : z) / long)
        uv.append((enX ? z : x) / large)
      }
      let uvJour: [Float] = Array(jour.uvSols[rang..<(rang + n * 6)])
      rang += n * 6
      i += n * 9
      let m = matiereDuJour(jour, canal: 1)
      let image: UIImage? = matiere == 2 ? imageDesCarreaux(teinte) : imageDuSol(matiere, teinte, choix: choix)
      if let image = image {
        m.diffuse.contents = image
        m.diffuse.wrapS = .repeat
        m.diffuse.wrapT = .repeat
        m.diffuse.mipFilter = .linear
        m.diffuse.minificationFilter = .linear
        m.diffuse.magnificationFilter = .linear
        m.diffuse.maxAnisotropy = 8
        refleter(
          m, baies: baiesDuSol(jour.baies, points), lampes: lampesDuSol(jour.foyers, points),
          poli: matiere == 2 ? 1 : 0.5)
      } else {
        m.diffuse.contents = teinte
      }
      // Deux jeux de coordonnées, dans l'ordre des canaux : la matière, puis le jour.
      let sources: [SCNGeometrySource] = [
        flottants(points, .vertex, par: 3), flottants(uv, .texcoord, par: 2), flottants(uvJour, .texcoord, par: 2),
      ]
      out.append(triangles(sources, sommets: n * 3, m))
    }
    return out
  }

  private static func refleter(_ m: SCNMaterial, baies: [[Float]], lampes: [[Float]], poli: Float) {
    guard !baies.isEmpty || !lampes.isEmpty else { return }
    m.shaderModifiers = [.fragment: nuanceurReflet]
    m.setValue(NSNumber(value: poli), forKey: "poli")
    let noms: [String] = ["A", "B", "C"]
    for k in 0..<3 {
      var centre = SCNVector4(x: 0, y: 0, z: 0, w: 0)
      var cote = SCNVector4(x: 0, y: 1, z: 1, w: 0)
      if k < baies.count {
        let w: [Float] = baies[k]
        let demi: Float = max(0.05, sqrtf(w[3] * w[3] + w[4] * w[4]))
        centre = SCNVector4(x: w[0], y: w[1], z: w[2], w: w[5])
        cote = SCNVector4(x: w[3], y: w[4], z: demi, w: 0)
      }
      m.setValue(NSValue(scnVector4: centre), forKey: "centre" + noms[k])
      m.setValue(NSValue(scnVector4: cote), forKey: "cote" + noms[k])
    }
    for (k, nom) in ["lampeA", "lampeB", "lampeC", "lampeD"].enumerated() {
      let w: [Float] = k < lampes.count ? lampes[k] : []
      let lampe = w.isEmpty ? SCNVector4(x: 0, y: 0, z: 0, w: 0) : SCNVector4(x: w[0], y: w[1], z: w[2], w: max(0.06, w[10]))
      m.setValue(NSValue(scnVector4: lampe), forKey: nom)
    }
  }

  /// Ce point, vu de dessus, est-il sur ce sol ? Neuf nombres par triangle.
  private static func surCeSol(_ tris: [Float], x: Float, z: Float) -> Bool {
    for t in 0..<(tris.count / 9) {
      var plus = 0
      var moins = 0
      for a in 0..<3 {
        let i = t * 9 + a * 3
        let j = t * 9 + ((a + 1) % 3) * 3
        let s: Float = (tris[j] - tris[i]) * (z - tris[i + 2]) - (tris[j + 2] - tris[i + 2]) * (x - tris[i])
        if s >= 0 { plus += 1 }
        if s <= 0 { moins += 1 }
      }
      if plus == 3 || moins == 3 { return true }
    }
    return false
  }

  /** Les trois plus grandes baies qui donnent sur ce sol : celle de la pièce d'à côté ne s'y mire pas. */
  private static func baiesDuSol(_ baies: [Float], _ tris: [Float]) -> [[Float]] {
    var dedans: [[Float]] = []
    for b in 0..<(baies.count / 8) {
      let w: [Float] = Array(baies[(b * 8)..<(b * 8 + 8)])
      if surCeSol(tris, x: w[0] + w[6] * 0.25, z: w[2] + w[7] * 0.25) { dedans.append(w) }
    }
    func aire(_ w: [Float]) -> Float { sqrtf(w[3] * w[3] + w[4] * w[4]) * w[5] }
    dedans.sort { aire($0) > aire($1) }
    return Array(dedans.prefix(3))
  }

  /** Les quatre lampes les plus fortes au-dessus de ce sol, à plus d'un mètre vingt : une veilleuse ne s'y mire pas. */
  private static func lampesDuSol(_ foyers: [Float], _ tris: [Float]) -> [[Float]] {
    guard tris.count >= 9 else { return [] }
    var dedans: [[Float]] = []
    for f in 0..<(foyers.count / 12) {
      let w: [Float] = Array(foyers[(f * 12)..<(f * 12 + 12)])
      if w[1] - tris[1] > 1.2, surCeSol(tris, x: w[0], z: w[2]) { dedans.append(w) }
    }
    dedans.sort { $0[6] > $1[6] }
    return Array(dedans.prefix(4))
  }

  // --------------------------------------------------------------- images

  /// Un tirage au sort toujours le même : la même image à chaque ouverture.
  private struct Tirage {
    var graine: UInt64
    mutating func suivant() -> CGFloat {
      graine = graine &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
      return CGFloat((graine >> 33) & 0xFF_FFFF) / CGFloat(0xFF_FFFF)
    }
  }

  private static func entre(_ a: [CGFloat], _ b: [CGFloat], _ t: CGFloat) -> [CGFloat] {
    [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  }

  private static func encre(_ c: [CGFloat], _ opacite: CGFloat) -> CGColor {
    UIColor(red: c[0], green: c[1], blue: c[2], alpha: opacite).cgColor
  }

  /// Une tache douce, écrasée de `k` en hauteur.
  private static func tache(
    _ c: CGContext, x: CGFloat, y: CGFloat, rayon: CGFloat, k: CGFloat, couleurs: [CGColor], positions: [CGFloat]
  ) {
    guard let g = CGGradient(
      colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: couleurs as CFArray, locations: positions)
    else { return }
    c.saveGState()
    c.translateBy(x: x, y: y)
    c.scaleBy(x: 1, y: k)
    c.drawRadialGradient(g, startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: rayon, options: [])
    c.restoreGState()
  }

  private static func toile(_ taille: CGSize, _ peindre: (CGContext) -> Void) -> UIImage {
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    format.preferredRange = .standard
    return UIGraphicsImageRenderer(size: taille, format: format).image { ctx in peindre(ctx.cgContext) }
  }

  /// Les carrelages dessinés, par teinte ; le système reprend la mémoire quand il en manque.
  private static let imagesDesCarreaux: NSCache<NSString, UIImage> = {
    let c = NSCache<NSString, UIImage>()
    c.countLimit = 4
    return c
  }()

  /**
   * UN CARRELAGE DE GRÈS — seize carreaux de soixante centimètres : chacun son ton,
   * à trois centièmes près, un nuage à peine visible dans la masse, et un joint de
   * ciment ton sur ton au lieu d'un trait foncé.
   */
  private static func imageDesCarreaux(_ teinte: UIColor) -> UIImage {
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    teinte.getRed(&r, green: &g, blue: &b, alpha: &a)
    let cle = "\(r)-\(g)-\(b)" as NSString
    if let deja = imagesDesCarreaux.object(forKey: cle) { return deja }
    let t: [CGFloat] = [r, g, b]
    let blanc: [CGFloat] = [1, 1, 1]
    let noir: [CGFloat] = [0, 0, 0]
    let cote: CGFloat = 256
    let image = toile(CGSize(width: cote * 4, height: cote * 4)) { c in
      var h = Tirage(graine: 0x3C6E_F372_FE94_F82B)
      for rang in 0..<4 {
        for colonne in 0..<4 {
          let zone = CGRect(x: CGFloat(colonne) * cote, y: CGFloat(rang) * cote, width: cote, height: cote)
          let ton: CGFloat = (h.suivant() - 0.5) * 0.07
          let fond: [CGFloat] = ton >= 0 ? entre(t, blanc, ton) : entre(t, noir, -ton)
          c.saveGState()
          c.clip(to: zone)
          c.setFillColor(encre(fond, 1))
          c.fill(zone)
          for _ in 0..<9 {
            let rayon: CGFloat = 40 + h.suivant() * 90
            let x: CGFloat = zone.minX + h.suivant() * cote
            let y: CGFloat = zone.minY + h.suivant() * cote
            let nuage: [CGFloat] = h.suivant() < 0.5 ? blanc : entre(t, noir, 0.5)
            tache(c, x: x, y: y, rayon: rayon, k: 1, couleurs: [encre(nuage, 0.05), encre(nuage, 0)], positions: [0, 1])
          }
          c.restoreGState()
        }
      }
      let joint = encre(entre(t, [0.42, 0.40, 0.37], 0.42), 1)
      let filet = encre(blanc, 0.16)
      for k in 0..<4 {
        let p = CGFloat(k) * cote
        c.setFillColor(joint)
        c.fill(CGRect(x: p, y: 0, width: 2, height: cote * 4))
        c.fill(CGRect(x: 0, y: p, width: cote * 4, height: 2))
        c.setFillColor(filet)
        c.fill(CGRect(x: p + 2, y: 0, width: 1, height: cote * 4))
        c.fill(CGRect(x: 0, y: p + 2, width: cote * 4, height: 1))
      }
    }
    imagesDesCarreaux.setObject(image, forKey: cle)
    return image
  }

  /**
   * LE DEHORS D'UNE PHOTO DE PIÈCE — relevé du patron : par la porte, un dégradé du
   * vert au beige. Quand on règle la pose sur l'intérieur, le jardin est clair et hors du
   * point, mais on y reconnaît ce qu'on voit (01/01/2027) : des collines au loin, des
   * arbres et leur tronc, une haie, une pelouse, une terrasse claire devant le seuil. Les
   * taches d'avant faisaient un verre dépoli. Rien qui prétende être le vrai jardin.
   * Équirectangulaire : l'horizon est à mi-hauteur. On dessine sur 2048 × 1024 (5,7 points
   * par degré), l'image en garde la moitié : ce flou-là est celui d'un objectif.
   */
  static let imageDuDehors: UIImage = peindreLeDehors(jardin: false)
  /// Depuis un balcon, on voit loin : la pelouse va jusqu'au bas de l'image, sans la
  /// terrasse. À travers les barreaux, son aplat beige se lisait comme un mur.
  static let imageDuJardin: UIImage = peindreLeDehors(jardin: true)

  private static func peindreLeDehors(jardin: Bool) -> UIImage {
    toile(CGSize(width: 1024, height: 512)) { c in
      c.scaleBy(x: 0.5, y: 0.5)
      peindre(c, jardin: jardin)
    }
  }

  private static func peindre(_ c: CGContext, jardin: Bool) {
    let seuil: [CGFloat] = jardin ? [0.76, 0.81, 0.63] : [0.84, 0.82, 0.78]
    let devant: [CGFloat] = jardin ? [0.72, 0.77, 0.58] : [0.84, 0.81, 0.77]
    let bas: [CGFloat] = jardin ? [0.66, 0.71, 0.53] : [0.77, 0.74, 0.70]
    let couches: [(CGFloat, [CGFloat])] = [
      (0, [0.60, 0.75, 0.90]), (0.3, [0.76, 0.86, 0.94]), (0.46, [0.91, 0.94, 0.95]),
      (0.5, [0.95, 0.955, 0.94]), (0.502, [0.70, 0.76, 0.60]), (0.53, [0.72, 0.78, 0.60]),
      (0.612, [0.76, 0.81, 0.63]), (0.622, seuil), (0.75, devant), (1, bas),
    ]
    let teintes: [CGColor] = couches.map { encre($0.1, 1) }
    let hauteurs: [CGFloat] = couches.map { $0.0 }
    if let g = CGGradient(
      colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: teintes as CFArray, locations: hauteurs)
    {
      c.drawLinearGradient(g, start: .zero, end: CGPoint(x: 0, y: 1024), options: [])
    }
    var h = Tirage(graine: 0x2545_F491_4F6C_DD1D)
    // Une tache coupée par un bord de l'image reprend de l'autre côté.
    func poser(_ x: CGFloat, _ y: CGFloat, _ rayon: CGFloat, _ k: CGFloat, _ teinte: [CGFloat], _ opacite: CGFloat) {
      let couleurs: [CGColor] = [encre(teinte, opacite), encre(teinte, opacite * 0.9), encre(teinte, 0)]
      for dx in [CGFloat(-2048), 0, 2048] where x + dx + rayon > 0 && x + dx - rayon < 2048 {
        tache(c, x: x + dx, y: y, rayon: rayon, k: k, couleurs: couleurs, positions: [0, 0.7, 1])
      }
    }
    for _ in 0..<9 {
      let cx: CGFloat = h.suivant() * 2048
      let cy: CGFloat = 250 + h.suivant() * 170
      let large: CGFloat = 70 + h.suivant() * 90
      for _ in 0..<7 {
        let x: CGFloat = cx + (h.suivant() - 0.5) * 2.4 * large
        let y: CGFloat = cy + (h.suivant() - 0.5) * 16
        let rayon: CGFloat = large * (0.35 + h.suivant() * 0.4)
        poser(x, y, rayon, 0.26, [1, 1, 1], 0.20)
      }
    }
    let collines: [(CGFloat, CGFloat, [CGFloat])] = [
      (493, 9, [0.74, 0.81, 0.84]), (501, 6, [0.66, 0.74, 0.70]),
    ]
    for (haut, ample, teinte) in collines {
      let p1 = Double(h.suivant()) * 6.28
      let p2 = Double(h.suivant()) * 6.28
      c.setFillColor(encre(teinte, 1))
      c.beginPath()
      c.move(to: CGPoint(x: 0, y: 520))
      for q in stride(from: 0, through: 2048, by: 16) {
        let t = Double(q) / 2048
        let onde: Double = sin(t * 18.85 + p1) + 0.5 * sin(t * 43.98 + p2)
        c.addLine(to: CGPoint(x: CGFloat(q), y: haut - ample * CGFloat(onde)))
      }
      c.addLine(to: CGPoint(x: 2048, y: 520))
      c.fillPath()
    }
    for _ in 0..<90 {
      let x: CGFloat = h.suivant() * 2048
      let y: CGFloat = 508 - h.suivant() * 7
      let rayon: CGFloat = 7 + h.suivant() * 9
      poser(x, y, rayon, 0.9, entre([0.52, 0.61, 0.50], [0.66, 0.73, 0.60], h.suivant()), 0.8)
    }
    let ciel: [CGFloat] = [0.84, 0.88, 0.86]
    for i in 0..<13 {
      let cx: CGFloat = (CGFloat(i) + 0.15 + h.suivant() * 0.7) * 157.5
      let loin: CGFloat = h.suivant()
      let haut: CGFloat = 120 - 60 * loin
      let large: CGFloat = haut * (0.40 + h.suivant() * 0.18)
      let pied: CGFloat = 540 - 14 * loin
      let voile: CGFloat = 0.10 + 0.30 * loin
      let vif: CGFloat = h.suivant()
      c.setFillColor(encre(entre([0.44, 0.38, 0.32], [0.80, 0.84, 0.82], voile), 1))
      c.fill(CGRect(x: cx - haut * 0.025, y: pied - haut * 0.4, width: haut * 0.05, height: haut * 0.4))
      let sombre = entre([0.30, 0.39, 0.26], [0.35, 0.41, 0.23], vif)
      let clair = entre([0.66, 0.74, 0.47], [0.74, 0.77, 0.49], vif)
      let masse = entre(entre(sombre, clair, 0.3), ciel, voile)
      poser(cx, pied - haut * 0.60, large * 0.95, (haut * 0.36) / (large * 0.95), masse, 0.9)
      for _ in 0..<110 {
        let angle = Double(h.suivant()) * 6.283
        let ra: CGFloat = h.suivant().squareRoot()
        let v: CGFloat = ra * CGFloat(sin(angle))
        let u: CGFloat = ra * CGFloat(cos(angle))
        // Le soleil vient d'en haut à gauche.
        let brut: CGFloat = 0.42 - 0.42 * v - 0.25 * u + (h.suivant() - 0.5) * 0.6
        let jour: CGFloat = max(0, min(1, brut))
        let rayon: CGFloat = haut * (0.05 + h.suivant() * 0.055)
        let feuille = entre(entre(sombre, clair, jour), ciel, voile)
        poser(cx + large * u, pied - haut * 0.62 + haut * 0.38 * v, rayon, 0.85, feuille, 0.7)
      }
    }
    c.setFillColor(encre([0.50, 0.58, 0.40], 1))
    c.fill(CGRect(x: 0, y: 529, width: 2048, height: 20))
    for i in 0..<420 {
      let t: CGFloat = CGFloat(i) / 420
      let x: CGFloat = h.suivant() * 2048
      let y: CGFloat = 547 - t * 20 + h.suivant() * 3
      let rayon: CGFloat = 5 + h.suivant() * 5
      poser(x, y, rayon, 0.8, entre([0.38, 0.47, 0.32], [0.64, 0.71, 0.48], t * 0.7 + h.suivant() * 0.3), 0.6)
    }
    for _ in 0..<60 {
      let x: CGFloat = h.suivant() * 2048
      let y: CGFloat = 560 + h.suivant() * 60
      let rayon: CGFloat = 30 + h.suivant() * 60
      let herbe: [CGFloat] = h.suivant() < 0.5 ? [0.60, 0.68, 0.46] : [0.86, 0.89, 0.70]
      poser(x, y, rayon, 0.10, herbe, 0.35)
    }
    c.setFillColor(encre([1, 1, 1], 0.17))
    c.fill(CGRect(x: 0, y: 0, width: 2048, height: 1024))
  }
}
