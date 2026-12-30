/**
 * LES DIAGNOSTICS ARRIVÉS — pannes automatiques et rapports filmés, dans le
 * dépôt PRIVÉ des diagnostics. Rien d'ici ne se recopie dans ce dépôt-ci.
 *
 *   node tools/diagnostics/lire.js                 ce qui n'est pas encore lu
 *   node tools/diagnostics/lire.js --pile <dossier>  la pile d'une panne, en `fichier:ligne`
 *
 * « Lu » s'écrit au carnet : la ligne « Dernier diagnostic lu : <dossier> ».
 * `--depot` donne le chemin de la copie (par défaut, à côté de ce dépôt).
 */
const fs = require('fs'); const path = require('path'); const { execFileSync, execSync } = require('child_process');
const RACINE = path.resolve(__dirname, '../..');
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const DEPOT = arg('depot') || ['../echoplan-diagnostics', '../../echoplan-diagnostics'].map((d) => path.resolve(RACINE, d)).find((d) => fs.existsSync(d));
if (!DEPOT) { console.log('Copie du dépôt privé des diagnostics introuvable : la rattacher à la session, puis --depot <chemin>.'); process.exit(1); }
try { execFileSync('git', ['-C', DEPOT, 'pull', '-q', '--ff-only'], { stdio: 'pipe' }); } catch (e) { console.log('Mise à jour impossible, lecture de la copie : ' + String(e.stderr || e).slice(0, 200)); }
const rapports = path.join(DEPOT, 'rapports');
const lireJournal = (d) => JSON.parse(fs.readFileSync(path.join(rapports, d, 'journal.json'), 'utf8'));

/** Refait le programme de la version qui est tombée, avec sa carte : l'IPA n'embarque pas la sienne. */
function carteDe(version) {
  const n = (String(version || '').match(/\((\d+)\)/) || [])[1];
  if (!n) throw new Error('Version sans numéro de compilation : ' + version);
  const run = JSON.parse(execFileSync('gh', ['api', 'repos/jere0208-png/RoomScanner/actions/workflows/build-ios-unsigned.yml/runs?per_page=100'], { encoding: 'utf8', maxBuffer: 5e7 })).workflow_runs.find((r) => String(r.run_number) === n);
  if (!run) throw new Error('Compilation introuvable : ' + n);
  const d = path.join(require('os').tmpdir(), 'carte-' + n), carte = path.join(d, 'carte.map');
  if (fs.existsSync(carte)) return { carte, commit: run.head_sha };
  fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  const src = path.join(d, 'src'); execFileSync('git', ['-C', RACINE, 'worktree', 'add', '-q', '--detach', src, run.head_sha]);
  try {
    execFileSync('cp', ['-al', fs.realpathSync(path.join(RACINE, 'node_modules')), path.join(src, 'node_modules')]);
    const js = path.join(d, 'main.jsbundle'), nm = path.join(src, 'node_modules');
    execSync(`npx react-native bundle --platform ios --dev false --minify false --entry-file index.js --bundle-output ${js} --sourcemap-output ${js}.packager.map --reset-cache`, { cwd: src, stdio: 'pipe' });
    execSync(`${nm}/hermes-compiler/hermesc/linux64-bin/hermesc -emit-binary -max-diagnostic-width=80 -O -output-source-map -out ${js}.hbc ${js}`, { stdio: 'pipe' });
    execSync(`node ${nm}/react-native/scripts/compose-source-maps.js ${js}.packager.map ${js}.hbc.map -o ${carte}`, { stdio: 'pipe' });
  } finally { execFileSync('git', ['-C', RACINE, 'worktree', 'remove', '--force', src]); }
  return { carte, commit: run.head_sha };
}

const pile = arg('pile');
if (pile) {
  const j = lireJournal(pile); const { carte, commit } = carteDe(j.instant && j.instant.app);
  console.log(`Version ${j.instant.app}, commit ${commit.slice(0, 7)}`);
  for (const p of j.pannes || []) console.log(`\n${p.message}\n` + execFileSync('npx', ['metro-symbolicate', carte], { cwd: RACINE, input: p.pile, encoding: 'utf8' }));
} else {
  const lu = (fs.readFileSync(path.join(RACINE, 'docs/qualite/carnet.md'), 'utf8').match(/Dernier diagnostic lu : (\S+)/) || [])[1] || '';
  const neufs = fs.readdirSync(rapports).filter((d) => d > lu).sort();
  console.log(neufs.length ? `${neufs.length} diagnostic(s) à lire (après ${lu || 'aucun'}) :` : `Rien de nouveau depuis ${lu}.`);
  for (const d of neufs) {
    let j = {}; try { j = lireJournal(d); } catch { /* un rapport sans journal se lit par son message.md */ }
    console.log(`\n=== ${d}${j.automatique ? ' (panne automatique)' : ' (envoyé à la main)'} : version ${j.instant?.app ?? '?'}, ${j.instant?.appareil ?? '?'}, iOS ${j.instant?.systeme ?? '?'}`);
    if (j.automatique) { for (const p of j.pannes || []) console.log(`- ${p.message}  [${p.ecran}]${p.fatale ? ' PAGE D’ERREUR' : ''} × ${p.fois}`); console.log('  Étapes : ' + (j.evenements || []).slice(-12).map((e) => e.quoi).join(' → ')); }
    else console.log(fs.readFileSync(path.join(rapports, d, 'message.md'), 'utf8').split('\n').slice(2, 6).join('\n'));
  }
}
