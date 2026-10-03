import { Vibration } from 'react-native';

export type ModalConfig = {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
  showConfetti?: boolean;
  dismissOnBackdropPress?: boolean;
  vibrate?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
};

type ModalListener = (config: ModalConfig | null) => void;

let currentConfig: ModalConfig | null = null;
const listeners = new Set<ModalListener>();

function notify() {
  listeners.forEach((listener) => listener(currentConfig));
}

type ModalService = {
  subscribe: (listener: ModalListener) => () => void;
  show: (config: ModalConfig) => void;
  hide: () => void;
  getState: () => ModalConfig | null;
};

export const modalService: ModalService = {
  subscribe(listener: ModalListener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  show(config: ModalConfig) {
    currentConfig = config;
    notify();

    const texto = `${config.title} ${config.message}`.toLowerCase();
    const pareceError =
      /error|no se pudo|no pudieron|no encontramos|no se encontr[oó]|no corresponde|no hay|no existe|inv[aá]lid|denegad|duplicad|rechazad|fall[oó]|perdiste|quemaste|problema|falt[ae]|incomplet[oa]|requerid[oa]/.test(texto);
    if (config.vibrate ?? pareceError) {
      Vibration.vibrate(400);
    }
  },
  hide() {
    currentConfig = null;
    notify();
  },
  getState() {
    return currentConfig;
  },
};
