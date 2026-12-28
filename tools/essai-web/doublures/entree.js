import React from 'react';
import { AppRegistry } from 'react-native';
import { SERVEUR } from '../../../src/config/serveur';
import App from '../../../App';
import { useScanStore } from '../../../src/store/scanStore';
import { useAccountStore } from '../../../src/store/accountStore';
import { useUsage } from '../../../src/store/usage';
// JAMAIS LE VRAI SERVEUR : comptes fantômes et notifications chez le client.
SERVEUR.url = ''; SERVEUR.tarifsDuJour = '';
Object.assign(window.essai, { scan: useScanStore, compte: useAccountStore, usage: useUsage });
AppRegistry.registerComponent('RoomScanner', () => App);
AppRegistry.runApplication('RoomScanner', { rootTag: document.getElementById('app') });
