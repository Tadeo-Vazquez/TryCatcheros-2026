import { StyleSheet, View } from 'react-native';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      {/* TODO: agregar aquí la página principal y los accesos según el rol del usuario. */}
      {/* TODO: agregar aquí las páginas de dueño, supervisor, empleados y clientes. */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#ff3030', flex: 1 },
});
