import { useAuth } from '@/context/AuthContext';
import { AuthStackParamList } from '@/navigation/types';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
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
    <View style={styles.container}>
      <Text style={styles.routeTitle}>Bienvenido, {usuario?.nombre} {usuario?.apellido}</Text>
      <Text style={styles.description}>Rol: {usuario?.perfil}</Text>

      <Button titulo="Cerrar Sesión" onPress={handleLogout} style={{ marginTop: 24 }} />
    </View>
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
    alignItems: 'center',
    backgroundColor: '#104F51',
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  routeTitle: {
    color: '#FFF7ED',
    fontSize: 24,
    fontWeight: '800',
  },
  description: {
    color: '#D9F4E7',
    fontSize: 18,
    marginTop: 8,
  },
});
