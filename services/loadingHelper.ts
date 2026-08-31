import { loadingService } from './loading';

export async function withLoading<T>(
  mensaje: string,
  accion: () => Promise<T>
): Promise<T> {
  loadingService.show(mensaje);

  try {
    return await accion();
  } finally {
    loadingService.hide();
  }
}

export function startLoading(mensaje: string) {
  loadingService.show(mensaje);
}

export function stopLoading() {
  loadingService.hide();
}
