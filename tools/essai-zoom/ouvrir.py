# Pour l'essai seulement : « -pro 1 » rend le dossier net, « -tableau 1 » ouvre le tableau fini avec le plan.
p = 'src/store/accountStore.ts'; s = open(p).read()
a = "useAccountStore((a) => !!((a.compte || a.invite) && a.pro));"; assert s.count(a) >= 1
i = s.index('export const useDossierNet'); s = s[:i] + s[i:].replace(a, "useAccountStore((a) => !!((a.compte || a.invite) && a.pro)) || !!require('react-native').Settings.get('pro');", 1); open(p, 'w').write(s)
p = 'src/screens/ResultScreen.tsx'; s = open(p).read()
a = "const [tableauFini, setTableauFini] = useState(false);"; assert a in s
s = s.replace(a, "const [tableauFini, setTableauFini] = useState(!!require('react-native').Settings.get('tableau'));"); open(p, 'w').write(s)
