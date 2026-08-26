import { useEffect, useState } from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Session } from '@supabase/supabase-js';
import AuthStack from './AuthStack';
import AppStack from './AppStack';
import LoadingOverlay from '../components/LoadingOverlay';
import { getSupabase } from '../services/supabase';

const temaAplicacion = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: '#197B7D', card: '#197B7D', text: '#FFF7ED', border: '#197B7D', primary: '#D95D39' },
};

export default function AppNavigation() {
  const [session, setSession] = useState<Session | null>(null);
  const [verificando, setVerificando] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();

    // 1. Verificamos si ya hay una sesión guardada al abrir la app
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setVerificando(false);
    });

    // 2. Nos suscribimos a cualquier cambio (login o logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    // Limpiamos la suscripción cuando se desmonta el componente
    return () => subscription.unsubscribe();
  }, []);

  // Muestra una capa de carga mientras lee SQLite para ver si hay sesión
  if (verificando) {
    return <LoadingOverlay mensaje="Verificando credenciales..." />;
  }

  return (
    <NavigationContainer theme={temaAplicacion}>
      {/* LA MAGIA: Si hay sesión mostramos la app privada, si no, mostramos el login */}
      {session && session.user ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
  );
}
