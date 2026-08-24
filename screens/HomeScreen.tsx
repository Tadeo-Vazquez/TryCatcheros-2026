import { StyleSheet, Text, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.routeTitle}>Ruta actual: Inicio</Text>
      <Text style={styles.description}>Pantalla principal de la aplicación</Text>
    </View>
  );
}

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
