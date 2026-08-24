import { StyleSheet, View } from 'react-native';

export default function RegistroScreen() {
  return (
    <View style={styles.container}>
      {/* TODO: agregar aquí el formulario de registro y conectarlo con services/auth.ts. */}
      {/* TODO: agregar aquí la navegación de regreso al inicio de sesión cuando exista el formulario. */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#5c4300', flex: 1, padding: 28 },
});
