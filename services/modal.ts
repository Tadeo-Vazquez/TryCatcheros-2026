export type ModalConfig = {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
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
  },
  hide() {
    currentConfig = null;
    notify();
  },
  getState() {
    return currentConfig;
  },
};
