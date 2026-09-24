import { createNavigationContainerRef, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import AuthStack from './AuthStack';
import { useAuth } from '@/lib/context/AuthContext';
import AppStack from './AppStack';
import type { AppStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<AppStackParamList>();

const temaAplicacion = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: '#197B7D', card: '#197B7D', text: '#FFF7ED', border: '#197B7D', primary: '#D95D39' },
};

export default function AppNavigation() {
  const { usuario } = useAuth();
  return (
    <NavigationContainer ref={navigationRef} theme={temaAplicacion}>
      {/* Si hay usuario autenticado entra a la app, si no, va al Login/Registro */}
      {usuario ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
  );
}
