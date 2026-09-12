// import { Button } from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { modalService } from '@/services/modal';
import { withLoading } from '@/services/loadingHelper';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Button } from '../components/Button'; // Asegurate de ajustar la ruta si es necesario
import type { AppStackParamList } from '../navigation/types';

type HomeScreenProps = NativeStackScreenProps<AppStackParamList, 'Inicio'>;

export default function HomeScreen({ navigation }: HomeScreenProps) {
  const { usuario, cerrarSesion } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const esCantinero = usuario?.perfil?.toLowerCase() === 'cantinero';
  const esCocinero = usuario?.perfil?.toLowerCase() === 'cocinero';


  const handleLogoutRequest = () => {
    modalService.show({
      title: 'Cerrar sesión',
      message: '¿Deseas salir de tu cuenta?',
      confirmText: 'Sí, cerrar sesión',
      cancelText: 'Cancelar',
      onConfirm: async () => {
        await withLoading('CERRANDO SESIÓN', async () => {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          cerrarSesion();
        });
      },
    });
  };

  return (
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Bienvenido</Text>

        <View style={styles.userBadge}>
          <Text style={styles.userInitial}>{usuario?.nombre?.charAt(0)?.toUpperCase() || 'U'}</Text>
        </View>

        <Text style={styles.routeTitle}>{usuario?.nombre} {usuario?.apellido}</Text>
        <Text style={styles.description}>Rol: {usuario?.perfil}</Text>

        {(usuario?.perfil === 'dueño' || usuario?.perfil === 'supervisor') && (
          <Button
            titulo="Gestionar mesas"
            onPress={() => navigation.navigate('GestionMesas')}
            style={{ marginTop: 16, width: '100%' }}
        {(esCocinero || esCantinero) && (
          <Button
            titulo={esCantinero ? '+ Agregar bebida' : '+ Agregar comida'}
            onPress={() => navigation.navigate('CargarProductos')}
            style={{ marginTop: 24, width: '100%' }}
          />
        )}

        <Button
          titulo="Cerrar Sesión"
          onPress={handleLogoutRequest}
          style={{ marginTop: 24, width: '100%' }}
        />
      </View>
    </LinearGradient>
  );
}



// import { StyleSheet, Text, View } from 'react-native';

// export default function HomeScreen() {
//   return (
//     <View style={styles.container}>
//       <Text style={styles.routeTitle}>Ruta actual: Inicio</Text>
//       <Text style={styles.description}>Pantalla principal de la aplicación</Text>
//     </View>
//   );
// }

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  title: {
    color: '#FFF7ED',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 20,
  },
  userBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 16,
  },
  userInitial: {
    color: '#FFF7ED',
    fontSize: 28,
    fontWeight: '800',
  },
  routeTitle: {
    color: '#FFF7ED',
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    color: '#D9F4E7',
    fontSize: 18,
    marginTop: 12,
    marginBottom: 8,
    textAlign: 'center',
  },
  button: {
    marginTop: 24,
    width: '100%',
  },
});