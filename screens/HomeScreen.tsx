import { StyleSheet, Text, View } from 'react-native';
import { signOut } from '../services/auth';
import { Button } from '../components/Button'; // Asegurate de ajustar la ruta si es necesario

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.routeTitle}>Ruta actual: Inicio</Text>
      <Text style={styles.description}>Pantalla principal de la aplicación</Text>
      
      <Button 
        titulo="Cerrar Sesión" 
        onPress={() => signOut()} 
        style={{ marginTop: 30, backgroundColor: '#5c4300' }} // Un color distinto para diferenciar
      />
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
    backgroundColor: '#ff3030',
    flex: 1,
    justifyContent: 'center',
  },
  routeTitle: {
    color: '#FFF7ED',
    fontSize: 30,
    fontWeight: '800',
  },
  description: {
    color: '#FFF7ED',
    fontSize: 17,
    marginTop: 12,
  },
});
