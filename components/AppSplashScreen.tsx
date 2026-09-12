import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const integrantes = [
  'Monzón Alan Joel',
  'Moyano Darío Sergio',
  'García Nahuel Emiliano',
  'Vázquez Tadeo',
];

type AppSplashScreenProps = {
  // Función que App.tsx ejecuta cuando termina el tiempo de presentación.
  onFinish: () => void;
};

// Presentación animada que aparece antes de la navegación principal.
export default function AppSplashScreen({ onFinish }: AppSplashScreenProps) {
  // Mantiene el logo centrado al principio y luego lo desplaza hacia arriba.
  const logoPosition = useRef(new Animated.Value(0)).current;
  
  // Controla la aparición de los datos del grupo después de mover el logo.
  const datosOpacity = useRef(new Animated.Value(0)).current;
  
  // Representa el avance de las brasas mientras se prepara la aplicación.
  const carga = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Mantiene primero el logo solo en el centro para imitar la splash estática.
    Animated.sequence([
      Animated.delay(1200),
      // Levanta el logo y muestra los datos de la aplicación al mismo tiempo.
      Animated.parallel([
        Animated.timing(logoPosition, {
          toValue: -170, //para que no se pegue tanto arriba, le saque algunos px
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(datosOpacity, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
      // La barra comienza cuando ya apareció la información de la splash.
      Animated.timing(carga, {
        toValue: 1,
        duration: 2200,
        useNativeDriver: false,
      }),
    ]).start();

    // Después de 4200 milisegundos, informa a App.tsx que puede mostrar la navegación.
    const timer = setTimeout(onFinish, 4200);

    // Cancela el temporizador si el componente se desmonta antes de terminar.
    return () => clearTimeout(timer);
  }, [carga, datosOpacity, logoPosition, onFinish]);

  return (
    // Contenedor principal de la splash animada.
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      end={{ x: 0.5, y: 1 }}
      start={{ x: 0.5, y: 0 }}
      style={styles.container}
    >
      {/* El logo comienza en el centro, como la splash estática, y luego sube. */}
      <Animated.View
        style={[styles.logoCentered, { transform: [{ translateY: logoPosition }] }]}
      >
        <Image
          accessibilityElementsHidden
          source={require('../assets/images/icon.png')}
          style={styles.logoSilhouette}
        />
        <Image
          accessibilityLabel="Logotipo de TryCatcheros"
          source={require('../assets/images/icon.png')}
          style={styles.logo}
        />
      </Animated.View>

      {/* Estos datos permanecen ocultos durante la etapa estática y aparecen después. */}
      <Animated.View style={[styles.content, { opacity: datosOpacity }]}>
        {/* Identidad visual y descripción breve de la aplicación. */}
        <Text style={styles.groupTitle}>TFI - TryCatcheros</Text>

        <View style={styles.divider} />

        {/* Información solicitada para la presentación del Trabajo Final Integrador. */}
        <Text style={styles.groupTitle}>Integrantes</Text>
        <View style={styles.names}>
          {integrantes.map((integrante) => (
            <Text key={integrante} style={styles.name}>
              {integrante}
            </Text>
          ))}
        </View>

        {/* La barra representa cómo las brasas toman calor mientras carga la aplicación. */}
        <View style={styles.grillLoading}>

          <View style={styles.grillTrack}>
            <Animated.View
              style={[
                styles.grillProgress,
                {
                  width: carga.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 240],
                  }),
                },
              ]}
            />
          </View>
          <View style={styles.grillLines}>
            <View style={styles.grillLine} />
            <View style={styles.grillLine} />
            <View style={styles.grillLine} />
          </View>
        </View>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 28,
  },
  content: {
    alignItems: 'center',
    marginTop: 22,
    position: 'absolute',
    top: '50%',
  },
  logoCentered: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    alignItems: 'center',
    marginTop: -163,
  },
  logo: {
    height: 336,
    width: 336,
  },
  logoSilhouette: {
    height: 340,
    opacity: 0.62,
    position: 'absolute',
    tintColor: '#FFF7ED',
    width: 340,
  },
  title: {
    color: '#FFF7ED',
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: 0,
  },
  subtitle: {
    color: '#D9F4E7',
    fontSize: 16,
    marginTop: 8,
    textAlign: 'center',
  },
  divider: {
    backgroundColor: '#F4A261',
    height: 3,
    marginVertical: 22,
    width: 74,
  },
  groupTitle: {
    color: '#FFF7ED',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 10,
    textAlign:'center' //para centrar el texto.
  },
  names: {
    alignItems: 'center',
    gap: 3,
    marginTop: 6
  },
  name: {
    color: '#D9F4E7',
    fontSize: 22,
    textAlign:'center' //para centrar los nombres
  },
  grillLoading: {
    alignItems: 'center',
    marginTop: 20, //Lo achique para tener mas espacio
    width: 260,
  },
  loadingHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 9,
  },
  fire: {
    fontSize: 18,
  },
  grillTrack: {
    backgroundColor: '#104F51',
    borderColor: '#F4A261',
    borderRadius: 8,
    borderWidth: 1,
    height: 12, //para estilizar la barra.
    marginTop: 10,
    overflow: 'hidden',
    width: 240,
  },
  grillProgress: {
    backgroundColor: '#E76F2F',
    borderRadius: 8,
    height: '100%',
  },
  grillLines: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 5,
  },
  grillLine: {
    backgroundColor: '#F4A261',
    height: 2,
    width: 76,
  },
  loadingText: {
    color: '#FFF7ED',
    fontSize: 14,
  },
  loadingHint: {
    color: '#D9F4E7',
    fontSize: 12,
    marginTop: 9,
  },
});