import { StyleSheet, View } from 'react-native';

export default function LoginScreen() {
  return <View style={styles.container}>
    {/* TODO: agregar aquí el formulario de inicio de sesión y conectarlo con services/auth.ts. */}
  </View>;
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#5c4300',
    flex: 1,
    padding: 28,
  },});
