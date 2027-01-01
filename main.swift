import Foundation
import Vision
import CoreImage
// Ce que Vision sait nommer, puis ce qu'il dit de quelques images.
let q = VNClassifyImageRequest()
let noms = try q.supportedIdentifiers()
print("NOMS \(noms.count) rev \(q.revision)")
let mots = ["stove","cook","hob","kitchen","oven","sink","burner","induction","counter","range","faucet","appliance","grill","fridge","refriger","washer","laundry","microwave","hood"]
print("UTILES " + noms.filter { n in mots.contains { n.contains($0) } }.joined(separator: " "))
for d in CommandLine.arguments.dropFirst() {
  let fichiers = ((try? FileManager.default.contentsOfDirectory(atPath: d)) ?? []).sorted()
  for f in fichiers {
    let r = VNClassifyImageRequest()
    let t = Date()
    do { try VNImageRequestHandler(url: URL(fileURLWithPath: d + "/" + f)).perform([r]) } catch { print("ERREUR \(f)"); continue }
    let ms = Int(Date().timeIntervalSince(t) * 1000)
    let o = (r.results ?? []).filter { $0.confidence > 0.1 }.prefix(9).map { "\($0.identifier) \(Int($0.confidence * 100))" }
    print("IMAGE \(d)/\(f) \(ms)ms \(o.joined(separator: ", "))")
  }
}
