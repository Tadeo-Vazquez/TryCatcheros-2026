import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import AltaEmpleadosScreen from '../screens/AltaEmpleadosScreen';
import CargarProductosScreen from '../screens/CargarProductosScreen';
import type { AppStackParamList } from './types';

import { useAuth } from '../lib/context/AuthContext';

const Stack = createNativeStackNavigator<AppStackParamList>();

export default function AppStack() {

  const { usuario } = useAuth();
  
  // Normalizamos el rol a minúsculas para comparar
  const perfil = usuario?.perfil?.toLowerCase() || '';
  const esAdmin = perfil === 'dueño' || perfil === 'supervisor' || perfil === 'dueno';


  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}
      initialRouteName={esAdmin ? 'AltaEmpleados' : 'Inicio'}
    >
      {/* TODO: registrar aquí las páginas privadas disponibles después de iniciar sesión. */}
      {/* TODO: separar la navegación por rol si dueño, supervisor, empleado y cliente tienen accesos distintos. */}
      <Stack.Screen name="Inicio" component={HomeScreen} />
      <Stack.Screen name="AltaEmpleados" component={AltaEmpleadosScreen} />
      <Stack.Screen name="CargarProductos" component={CargarProductosScreen} />
    </Stack.Navigator>
  );
}
