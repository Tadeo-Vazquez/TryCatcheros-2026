import 'react-native-gesture-handler';

import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AppSplashScreen from './components/AppSplashScreen';
import AppModal from './components/AppModal';
import LoadingProvider from './components/LoadingProvider';
import AppNavigation from './navigation';
import { AuthProvider } from './lib/context/AuthContext';
import {
  registerForPushNotificationsAsync,
  getInitialNotificationResponse,
  setupNotificationHandler,
  setupNotificationListeners,
} from './src/services/notifications';
import { navigationRef } from './navigation';

function navegarDesdeNotificacion(response: unknown, intento = 0) {
  const datos = (response as {
    notification?: { request?: { content?: { data?: Record<string, unknown> } } };
  }).notification?.request?.content?.data;
  const tipo = typeof datos?.tipo === 'string' ? datos.tipo : '';

  if (!navigationRef.isReady()) {
    if (intento < 20) setTimeout(() => navegarDesdeNotificacion(response, intento + 1), 250);
    return;
  }
  if (tipo === 'cliente_pendiente') {
    navigationRef.navigate('GestionClientes');
  } else if (tipo === 'lista_espera' || tipo === 'mesa_asignada') {
    navigationRef.navigate('ListaEspera');
  }
}

// Mantiene visible la splash nativa de Expo mientras se monta la aplicación.
void SplashScreen.preventAutoHideAsync();

export default function App() {
  // Controla si todavía se muestra la presentación animada del grupo.
  const [presentacionFinalizada, setPresentacionFinalizada] = useState(false);

  // AppSplashScreen llama esta función cuando termina su temporizador.
  const finalizarPresentacion = useCallback(() => {
    setPresentacionFinalizada(true);
  }, []);

  useEffect(() => {
    // Oculta la splash nativa para permitir que se vea la splash animada propia.
    void SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    try {
      setupNotificationHandler();
    } catch {
      // Las notificaciones son opcionales para iniciar la aplicación.
    }
  }, []);

  useEffect(() => {
    void registerForPushNotificationsAsync().catch(() => undefined);
  }, []);

  useEffect(() => {
    const procesarNotificacionInicial = async () => {
      const response = await getInitialNotificationResponse();
      if (response) {
        navegarDesdeNotificacion(response);
      }
    };
    void procesarNotificacionInicial();
  }, []);

  useEffect(() => {
    const limpiarListeners = setupNotificationListeners(
      (notification: unknown) => {
        console.log('[Push] Notificación recibida con la aplicación abierta:', notification);
      },
      (response: unknown) => {
        navegarDesdeNotificacion(response);
      },
    );
    return limpiarListeners;
  }, []);
  
  return (
    <AuthProvider>
    <SafeAreaProvider>
      <StatusBar style="light" />
      {presentacionFinalizada ? (
        // Cuando termina la presentación, se muestra la navegación normal.
        <>
          <AppNavigation />
          <AppModal />
          <LoadingProvider />
        </>
      ) : (
        // Mientras tanto, se muestra la splash animada con logo e integrantes.
        <>
          <AppSplashScreen onFinish={finalizarPresentacion} />
          <AppModal />
          <LoadingProvider />
        </>
      )}
    </SafeAreaProvider>
      </AuthProvider>
  );
}
