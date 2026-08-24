import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

// Define las propiedades que puede recibir el indicador de carga.
// El signo "?" indica que el mensaje es opcional.
type LoadingOverlayProps = {
  mensaje?: string;
};

// Muestra una capa de espera sobre la pantalla actual.
// Se utiliza mientras la aplicación realiza una operación que puede tardar,
// por ejemplo, una consulta o un guardado en Supabase.
export default function LoadingOverlay({ mensaje = 'Cargando' }: LoadingOverlayProps) {
  return (
    // accessibilityRole permite que los lectores de pantalla identifiquen
    // este componente como un indicador de progreso.
    <View accessibilityRole="progressbar" style={styles.overlay}>
      <View style={styles.panel}>
        {/* ActivityIndicator muestra la animación visual de espera. */}
        <ActivityIndicator color="#F4A261" size="large" />

        {/* Se muestra el mensaje recibido o "Cargando" si no se envió ninguno. */}
        <Text style={styles.text}>{mensaje}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    backgroundColor: 'rgba(25, 123, 125, 0.94)',
    justifyContent: 'center',
    zIndex: 10,
  },
  panel: {
    alignItems: 'center',
    backgroundColor: '#166568',
    borderColor: '#F4A261',
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 28,
    paddingVertical: 24,
  },
  text: {
    color: '#FFF7ED',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 14,
  },
});