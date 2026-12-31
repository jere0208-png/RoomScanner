// Les échecs seulement, chacun court.
const r = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
console.log('BILAN', r.numPassedTests, 'passent,', r.numFailedTests, 'échouent,', r.numPassedTestSuites, 'fichiers verts,', r.numFailedTestSuites, 'rouges');
for (const f of r.testResults) {
  if (f.status !== 'failed') continue;
  console.log('ROUGE', f.name.split('/').pop());
  if (!f.assertionResults.length) console.log('  ', f.message.slice(0, 1500));
  for (const t of f.assertionResults) if (t.status === 'failed') {
    const m = t.failureMessages.join('\n').replace(/\x1b\[[0-9;]*m/g, '');
    console.log('  -', t.fullName, '\n', m.length > 2200 ? m.slice(0, 1200) + '\n   […]\n' + m.slice(-700) : m);
  }
}
