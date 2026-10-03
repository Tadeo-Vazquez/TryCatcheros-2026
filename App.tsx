import 'react-native-gesture-handler';

import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import AppSplashScreen from './components/AppSplashScreen';
import AppModal from './components/AppModal';
import IntroMusic from './components/IntroMusic';
import LoadingProvider from './components/LoadingProvider';
import AppNavigation from './navigation';
import { AuthProvider } from './lib/context/AuthContext';
import { registerForPushNotificationsAsync, setupNotificationHandler } from './src/services/notifications';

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
  
  return (
    <AuthProvider>
      <SafeAreaProvider>
        <IntroMusic />
        <StatusBar style="light" />
        {presentacionFinalizada ? (
          // Cuando termina la presentación, se muestra la navegación normal.
          <>
            <SafeAreaView edges={['bottom']} style={{ flex: 1 }}>
              <AppNavigation />
            </SafeAreaView>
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