export type LoadingConfig = {
  mensaje?: string;
  visible?: boolean;
};

type LoadingListener = (config: LoadingConfig | null) => void;

let currentConfig: LoadingConfig | null = null;
const listeners = new Set<LoadingListener>();

function notify() {
  listeners.forEach((listener) => listener(currentConfig));
}

export const loadingService = {
  subscribe(listener: LoadingListener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  show(mensaje = 'CARGANDO') {
    currentConfig = { mensaje, visible: true };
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
