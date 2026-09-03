import { useEffect, useState } from 'react';
import LoadingOverlay from './LoadingOverlay';
import { loadingService, type LoadingConfig } from '@/services/loading';

export default function LoadingProvider() {
  const [config, setConfig] = useState<LoadingConfig | null>(null);

  useEffect(() => {
    const unsubscribe = loadingService.subscribe(setConfig);
    return unsubscribe;
  }, []);

  if (!config?.visible) {
    return null;
  }

  return <LoadingOverlay mensaje={config.mensaje ?? 'CARGANDO'} visible={config.visible} />;
}
