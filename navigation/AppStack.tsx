import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import AltaEmpleadosScreen from '../screens/AltaEmpleadosScreen';
import CargarProductosScreen from '../screens/CargarProductosScreen';
import GestionMesasScreen from '../screens/GestionMesasScreen';
import GestionClientesScreen from '../screens/GestionClientesScreen';
import CodigoIngresoScreen from '../screens/CodigoIngresoScreen';
import ListaEsperaScreen from '../screens/ListaEsperaScreen';
import { MenuScreen } from '../screens/MenuScreen';
import type { AppStackParamList } from './types';
import RegistroScreen from '../screens/RegistroScreen';
import ConsultasMozoScreen from '../screens/ConsultasMozoScreen';
import PedidosScreen from '../screens/PedidosScreen';
import ResultadosEncuestasScreen from '../screens/ResultadosEncuestasScreen';
import Ahorcado from '../screens/Ahorcado';
import MemoTest from '../screens/memoTest';
import AtrapaPedidos from '../screens/AtrapaPedidos';

const Stack = createNativeStackNavigator<AppStackParamList>();

export default function AppStack() {
  return (
    <Stack.Navigator initialRouteName="Inicio" screenOptions={{ headerShown: false }}>

    {/* Creado con modificaciones para probar la nueva vista en mod DESARROLLO.  */}
    {/* <Stack.Navigator initialRouteName="Menu" screenOptions={{ headerShown: false }}>  */}


      {/* TODO: registrar aquí las páginas privadas disponibles después de iniciar sesión. */}
      {/* TODO: separar la navegación por rol si dueño, supervisor, empleado y cliente tienen accesos distintos. */}
      <Stack.Screen name="Inicio" component={HomeScreen} />
      <Stack.Screen name="GestionMesas" component={GestionMesasScreen} />
      <Stack.Screen name="CodigoIngreso" component={CodigoIngresoScreen} />
      <Stack.Screen name="ListaEspera" component={ListaEsperaScreen} />
      <Stack.Screen name="AltaEmpleados" component={AltaEmpleadosScreen} />
      <Stack.Screen name="CargarProductos" component={CargarProductosScreen} />
      <Stack.Screen name="GestionClientes" component={GestionClientesScreen} />
      <Stack.Screen name="RegistroClienteMetre" component={RegistroScreen} />
      <Stack.Screen name="ConsultasMozo" component={ConsultasMozoScreen} />
      <Stack.Screen name="Pedidos" component={PedidosScreen} />
      <Stack.Screen name="JuegoAhorcado" component={Ahorcado} />
      <Stack.Screen name="JuegoMemotest" component={MemoTest} />
      <Stack.Screen name="JuegoAtrapaPedidos" component={AtrapaPedidos} />
      <Stack.Screen name="ResultadosEncuestas" component={ResultadosEncuestasScreen} />

      {/* esta es la vista que debe desplegarse al escanear el QR de la mesa */}
      <Stack.Screen name="Menu" component={MenuScreen} />

    {/* Creado con modificaciones para probar la nueva vista en mod DESARROLLO. */}
      {/* <Stack.Screen name="Menu" component={MenuScreen} initialParams={{ numeroMesa: 3 }} /> */}
    </Stack.Navigator>
  );
}
