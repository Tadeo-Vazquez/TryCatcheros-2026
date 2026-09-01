// import { Button } from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { AuthStackParamList } from '@/navigation/types';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { signOut } from '../services/auth';
import { Button } from '../components/Button'; // Asegurate de ajustar la ruta si es necesario

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Inicio'>;

export default function HomeScreen({navigation}: any) {

  //invocamos a useAuth para leer los datos de usuario desde la pantalla home
  const {usuario, cerrarSesion} = useAuth();

  const handleLogout = () => {
    cerrarSesion();
    //no hace falta redirigir porque se hace de forma condicional en Index.tsx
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
        <Text style={styles.routeTitle}>{usuario?.nombre} {usuario?.apellido}</Text>
        <Text style={styles.description}>Rol: {usuario?.perfil}</Text>

        {/* <Button titulo="Cerrar Sesión" onPress={handleLogout} style={{ marginTop: 24, width: '100%' }} /> */}
        <Button titulo="Cerrar Sesión" onPress={handleLogout} style={styles.button} />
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
    marginBottom: 8,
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
    textAlign: 'center',
  },
  button: {
    marginTop: 24,
    width: '100%',
  },
});