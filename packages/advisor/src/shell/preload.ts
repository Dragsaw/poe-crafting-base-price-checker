import { contextBridge, ipcRenderer } from 'electron';

import { BADGE_BRIDGE_KEY, type BadgeBridge, type BadgeMessage } from '../domain/badge-message.ts';
import { BADGE_MESSAGE_CHANNEL, BADGE_PAINTED_CHANNEL } from './badge-channels.ts';

const bridge: BadgeBridge = {
  onMessage(listener) {
    ipcRenderer.on(BADGE_MESSAGE_CHANNEL, (_event, message: BadgeMessage) => {
      listener(message);
    });
  },
  painted(showId) {
    ipcRenderer.send(BADGE_PAINTED_CHANNEL, showId);
  },
};

contextBridge.exposeInMainWorld(BADGE_BRIDGE_KEY, bridge);
