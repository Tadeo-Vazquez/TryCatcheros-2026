import { useEffect, useState } from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import type { Session } from '@supabase/supabase-js';
import AuthStack from './AuthStack';
import { useAuth } from '@/lib/context/AuthContext';
import AppStack from './AppStack';

const temaAplicacion = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: '#197B7D', card: '#197B7D', text: '#FFF7ED', border: '#197B7D', primary: '#D95D39' },
};

export default function AppNavigation() {
  const { usuario } = useAuth();
  return (
    <NavigationContainer theme={temaAplicacion}>
      {/* Si hay usuario autenticado entra a la app, si no, va al Login/Registro */}
      {usuario ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
  );
}
