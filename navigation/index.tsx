import { DefaultTheme, NavigationContainer } from '@react-navigation/native';

import AuthStack from './AuthStack';

const temaAplicacion = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: '#197B7D', card: '#197B7D', text: '#FFF7ED', border: '#197B7D', primary: '#D95D39' },
};

export default function AppNavigation() {
  return (
    <NavigationContainer theme={temaAplicacion}>
      {/* TODO: reemplazar por un RootNavigator que observe la sesión real de Supabase. */}
      <AuthStack />
    </NavigationContainer>
  );
}
