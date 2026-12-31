// ESSAI SEULEMENT, jamais fusionné : les propositions des planches, écrites dans le vrai code avant de bâtir le banc, puis ôtées.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const APP = path.join(__dirname, '../..');
const ecrire = (f, ...paires) => { const p = path.join(APP, f); let s = fs.readFileSync(p, 'utf8'); for (const [a, b] of paires) { if (!s.includes(a)) throw new Error('absent de ' + f + ' : ' + a.slice(0, 60)); s = s.replace(a, () => b); } fs.writeFileSync(p, s); };
const PALETTE = 'M12 2.500C6.700 2.500 2.500 6.600 2.500 11.700S6.700 21.500 11.800 21.500C13.200 21.500 14.200 20.500 14.200 19.200C14.200 18.500 13.900 18 13.500 17.500C13.200 17.100 13 16.700 13 16.200C13 15.100 13.900 14.300 15 14.300H17C19.500 14.300 21.500 12.300 21.500 9.900C21.500 5.700 17.200 2.500 12 2.500ZM8.200 11.200A1.500 1.500 0 1 1 5.200 11.200A1.500 1.500 0 1 1 8.200 11.200ZM11.200 7A1.500 1.500 0 1 1 8.200 7A1.500 1.500 0 1 1 11.200 7ZM15.800 7A1.500 1.500 0 1 1 12.800 7A1.500 1.500 0 1 1 15.800 7ZM18.800 10.500A1.500 1.500 0 1 1 15.800 10.500A1.500 1.500 0 1 1 18.800 10.500Z';
const CHOIX = `<View style={{ flexDirection: 'row', height: 30, padding: 3, borderRadius: 15, backgroundColor: c.surfaceSunken }}>
        {['Cette pièce', 'Toutes'].map((m, i) => (
          <Presse key={m} accessibilityRole="button" accessibilityLabel={m} style={{ paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center', backgroundColor: partout === !!i ? c.blue : 'transparent' }} onPress={() => setPartout(!!i)}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: partout === !!i ? '#FFFFFF' : c.inkSoft }} maxFontSizeMultiplier={PLAFOND_BARRE}>{m}</Text>
          </Presse>
        ))}
      </View>`;
const decor = (mot, place, gros, rond) => () => {
  const f = 'src/components/DecorSheet.tsx', s = fs.readFileSync(path.join(APP, f), 'utf8');
  const debut = s.indexOf('<Presse\n        accessibilityRole="switch"\n        accessibilityLabel="Tout le logement"'), fin = s.indexOf('</Presse>', debut) + 9;
  if (debut < 0) throw new Error('portée introuvable');
  ecrire(f, [s.slice(debut, fin), CHOIX], ["{tuile('ambiances', 'Ambiance', ambianceActuelle?.nom ?? 'Libre', rondTuile(c.blueSoft, null, SOLAIRES.baguette))}", `{tuile('ambiances', '${mot}', ambianceActuelle?.nom ?? 'Libre', ${rond})}`], ['Ambiance: 70', `${mot}: ${place}`], ['Ambiance: 84', `${mot}: ${gros}`], ['ligneTitre: {', 'ligneTitre: { flexWrap: \'wrap\', rowGap: 8,'], ['>Ambiances</Text>', `>${mot.replace(/s?$/, 's')}</Text>`]);
};
const nommer = (geste) => () => ecrire('src/screens/LibraryScreen.tsx',
  ['}: RowProps) {\n', `}: RowProps) {
  const [ecrit, setEcrit] = useState<string | null>(null);
  const deLApp = / · \\d\\d\\/\\d\\d$/.test(item.name);
  const nomLu = item.name.replace(/ · (\\d\\d)\\/(\\d\\d)$/, (_, j, m) => ' du ' + +j + ' ' + ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][m - 1]);\n`],
  [`<Text style={styles.rowName} numberOfLines={1}>
            {item.name}
          </Text>`, `{ecrit !== null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput autoFocus value={ecrit} onChangeText={setEcrit} placeholder="Nom du plan" placeholderTextColor={palette.inkFaint} accessibilityLabel="Nom du plan"
                style={{ flex: 1, minWidth: 0, height: 34, borderRadius: 10, borderWidth: 1.5, borderColor: palette.blue, paddingHorizontal: 10, paddingVertical: 0, fontSize: 16, fontWeight: '700', color: palette.ink }} />
              <Presse accessibilityRole="button" accessibilityLabel="OK" onPress={() => setEcrit(null)} style={{ height: 34, borderRadius: 17, paddingHorizontal: 13, justifyContent: 'center', backgroundColor: palette.blue }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }} maxFontSizeMultiplier={PLAFOND_BARRE}>OK</Text>
              </Presse>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8, rowGap: 4 }}>
              <Text style={styles.rowName} numberOfLines={1}>{nomLu}</Text>
              {deLApp ? (
                <Presse accessibilityRole="button" accessibilityLabel="Donner un nom" hitSlop={10} onPress={() => setEcrit('')} style={${geste === 'mot' ? "{ height: 26, borderRadius: 13, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: palette.blueSoft }" : "{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.blueSoft }"}}>
                  ${geste === 'mot' ? `<Text style={{ color: palette.blue, fontSize: 12.5, fontWeight: '700' }} maxFontSizeMultiplier={PLAFOND_BARRE}>Donner un nom</Text>` : `<Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 2.800 0l.7.700a2 2 0 0 1 0 2.800L8.500 19z" fill="none" stroke={palette.blue} strokeWidth={2.2} strokeLinejoin="round" /></Svg>`}
                </Presse>
              ) : null}
            </View>
          )}`],
  ['<Text style={styles.triText} maxFontSizeMultiplier={PLAFOND_BARRE}>{LIBELLE_DU_TRI[tri].court}</Text>', `<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M7 4v16M3.500 16.500L7 20l3.500-3.500M17 20V4M13.500 7.500L17 4l3.500 3.500" fill="none" stroke={palette.blue} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>
              <Text style={styles.triText} maxFontSizeMultiplier={PLAFOND_BARRE}>{LIBELLE_DU_TRI[tri].court}</Text>
            </View>`]);
const FAMILLES = ['Séjour', 'Cuisine', 'Chambre', 'Salle d’eau', 'Enfant', 'Bureau', 'Entrée', 'Buanderie et garage', 'Balcon et jardin', 'Décoration', 'Confort', 'Sport et animaux', 'Accessibilité'];
/** Le meuble choisi ouvre la même fiche que la porte ; les ronds quittent le plan. Sous « Mesures », les poignées et la rotation libre reviennent. */
const ficheMeuble = () => {
  ecrire('src/components/FloorplanEditor.tsx', [`                    return (
                      <>
                        {!fige && (
                        <ObjectDragHandle`, `                    if (!showObjectDims) return fige ? null : (
                      <ObjectDragHandle objectId={o.id} center={p} half={{ x: hw, y: hh }} mapping={mapping} raw={o} onRefus={signalerRefus} onTap={onSelectObject ? () => onSelectObject(null) : undefined} />
                    );
                    return (
                      <>
                        {!fige && (
                        <ObjectDragHandle`]);
  ecrire('src/screens/ResultScreen.tsx', ['(!!selectedObject && showFurniture && objDims) ||', '(!!selectedObject && showFurniture) ||'],
    ["{vue === '2d' && selectedObject && showFurniture && objDims && !capturing && (", `{vue === '2d' && selectedObject && showFurniture && !objDims && !capturing && (
          <StripBar key={'fiche-' + selectedObject.id} styles={stylesBarres} icone={SOLAIRES.meubles}
            strong={nomDuMeuble(selectedObject)} note={\`\${fr(selectedObject.width, 2)} × \${fr(selectedObject.depth, 2)} m\`} onFermer={fermerLaCarte}
            actions={[
              { label: 'Tourner le meuble', mot: 'Tourner', icone: SOLAIRES.pivoter, sansMot: true, ghost: true, onPress: () => useScanStore.getState().rotateObject(selectedObject.id) },
              { label: 'Dupliquer le meuble', mot: 'Dupliquer', icone: SOLAIRES.dupliquer, sansMot: true, ghost: true, onPress: () => { const copie = useScanStore.getState().dupliquerMeuble(selectedObject.id); if (copie) setSelectedObjectId(copie); } },
              { label: 'Sélectionner plusieurs meubles', mot: 'Plusieurs', icone: SOLAIRES.selection, sansMot: true, ghost: true, onPress: () => { setMeublesChoisis([selectedObject.id]); setSelectedObjectId(null); } },
              { label: 'Mesures du meuble', mot: 'Mesures', icone: SOLAIRES.cotes, sansMot: true, ghost: true, onPress: () => setObjDims(true) },
              { label: 'Retirer le meuble', mot: 'Retirer', icone: SOLAIRES.supprimer, danger: true, sansMot: true, ghost: true, onPress: () => retirerLeMeuble(selectedObject.id, () => { removeObject(selectedObject.id); setSelectedObjectId(null); }) },
            ]}
          />
        )}
        {vue === '2d' && selectedObject && showFurniture && objDims && !capturing && (`]);
};
const PROTO = {
  ficheC: ficheMeuble,
  decorA: decor('Style', 60, 58, `<View style={s.tuileRond}><View style={{ flex: 1, alignSelf: 'stretch', backgroundColor: peinture?.hex ?? '#FFFFFF' }} /><View style={{ flex: 1, alignSelf: 'stretch', backgroundColor: sol?.hex ?? '#D9CBB4' }} /></View>`),
  decorB: decor('Palettes', 68, 80, `rondTuile(c.blueSoft, null, '${PALETTE}')`),
  nomA: nommer('mot'), nomB: nommer('crayon'),
  familles: () => fs.appendFileSync(path.join(APP, 'src/geometry/catalogue.ts'), `\nconst ORDRE_ESSAI = ${JSON.stringify(FAMILLES)};\nCATALOGUE.sort((a, b) => ORDRE_ESSAI.indexOf(a.name) - ORDRE_ESSAI.indexOf(b.name));\n`),
};
/** Le code d'origine, ou la proposition nommée : le banc se rebâtit tout seul. */
exports.poser = (nom) => { execSync('git checkout -q HEAD -- src', { cwd: APP }); if (nom) PROTO[nom](); execSync(`touch ${path.join(APP, 'App.tsx')}`); };
if (require.main === module) { for (const n of process.argv.slice(2)) { exports.poser(n); console.log(n, execSync('git diff --stat', { cwd: APP }).toString()); } exports.poser(null); }
