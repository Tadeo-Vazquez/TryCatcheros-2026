import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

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
      <LinearGradient
        colors={['#C27800', '#814c44', '#460000']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.overlay}
        accessibilityRole="progressbar"
      >

        <View style={styles.panel}>
          {/* ActivityIndicator muestra la animación visual de espera. */}
          <ActivityIndicator color="#F4A261" size="large" />

          {/* Se muestra el mensaje recibido o "Cargando" si no se envió ninguno. */}
          <Text style={styles.text}>{mensaje}</Text>
        </View>
      </LinearGradient>
    </View> 
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  panel: {
    alignItems: 'center',
    backgroundColor: 'rgba(22, 101, 104, 0.1)',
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