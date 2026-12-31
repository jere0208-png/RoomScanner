import React from 'react';
import { AppRegistry } from 'react-native';
import { SERVEUR } from '../../../src/config/serveur';
import App from '../../../App';
import { useScanStore } from '../../../src/store/scanStore';
import { useAccountStore } from '../../../src/store/accountStore';
import { useUsage } from '../../../src/store/usage';
import { useEnVol, useGeste } from '../../../src/store/geste';
import { usePlanEnVol } from '../../../src/store/planEnVol';
import { useAstuce } from '../../../src/ui/astuce';
import * as aEclairer from '../../../src/geometry/pieceAEclairer';
import { proposerEclairage } from '../../../src/geometry/propositionsLumiere';
import { roomParts, planFrameAngle } from '../../../src/geometry/floorplan';
// JAMAIS LE VRAI SERVEUR : comptes fantômes et notifications chez le client.
SERVEUR.url = '';
Object.assign(window.essai, { scan: useScanStore, compte: useAccountStore, usage: useUsage, vol: useEnVol, planEnVol: usePlanEnVol, geste: useGeste, astuce: useAstuce, aEclairer, proposerEclairage, roomParts, planFrameAngle });
/*
  LE DOIGT SURVIT À LA VUE D'OÙ IL PART, comme sur l'iPhone. Une pièce qu'on
  glisse se redessine dans un autre calque : la forme touchée disparaît, et un
  navigateur perd avec elle tous les mouvements suivants — la pièce restait en
  l'air, défaut qui n'existe pas dans l'app.
*/
document.addEventListener('touchstart', (e) => {
  for (const { target } of e.changedTouches) {
    if (target.__suivie) continue;
    target.__suivie = true;
    for (const type of ['touchmove', 'touchend', 'touchcancel']) {
      target.addEventListener(type, (ev) => {
        if (target.isConnected) return;
        document.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: [...ev.touches], targetTouches: [...ev.targetTouches], changedTouches: [...ev.changedTouches] }));
      });
    }
  }
}, true);
AppRegistry.registerComponent('RoomScanner', () => App);
AppRegistry.runApplication('RoomScanner', { rootTag: document.getElementById('app') });
