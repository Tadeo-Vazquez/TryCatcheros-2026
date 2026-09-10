import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import CargarProductosScreen from '../screens/CargarProductosScreen';
import type { AppStackParamList } from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export default function AppStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {/* TODO: registrar aquí las páginas privadas disponibles después de iniciar sesión. */}
      {/* TODO: separar la navegación por rol si dueño, supervisor, empleado y cliente tienen accesos distintos. */}
      <Stack.Screen name="Inicio" component={HomeScreen} />
      <Stack.Screen name="CargarProductos" component={CargarProductosScreen} />
    </Stack.Navigator>
  );
}
