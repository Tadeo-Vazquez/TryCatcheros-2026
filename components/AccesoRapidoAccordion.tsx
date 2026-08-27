import { useRef, useState } from "react";
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface AccesoRapidoProps{
    onSelectUser: (email: string, pass: string) => void;
}

const ROLES_PRUEBA = [
    { label: 'Dueño', email: process.env.EXPO_PUBLIC_DUENO_EMAIL, pass: process.env.EXPO_PUBLIC_DUENO_PASSWORD },
  { label: 'Supervisor', email: process.env.EXPO_PUBLIC_SUPERVISOR_EMAIL, pass: process.env.EXPO_PUBLIC_SUPERVISOR_PASSWORD },
  { label: 'Metre', email: process.env.EXPO_PUBLIC_METRE_EMAIL, pass: process.env.EXPO_PUBLIC_METRE_PASSWORD },
  { label: 'Mozo', email: process.env.EXPO_PUBLIC_MOZO_EMAIL, pass: process.env.EXPO_PUBLIC_MOZO_PASSWORD },
  { label: 'Cocinero', email: process.env.EXPO_PUBLIC_COCINERO_EMAIL, pass: process.env.EXPO_PUBLIC_COCINERO_PASSWORD },
  { label: 'Cantinero', email: process.env.EXPO_PUBLIC_CANTINERO_EMAIL, pass: process.env.EXPO_PUBLIC_CANTINERO_PASSWORD },
  { label: 'Cliente Registrado', email: process.env.EXPO_PUBLIC_CLIENTE_EMAIL, pass: process.env.EXPO_PUBLIC_CLIENTE_PASSWORD },
  { label: 'Cliente Anónimo', email: process.env.EXPO_PUBLIC_ANONIMO_EMAIL, pass: process.env.EXPO_PUBLIC_ANONIMO_PASSWORD },
];

export default function AccesoRapidoAccordion({onSelectUser}: AccesoRapidoProps) {
    const [abierto, setAbierto] = useState(false);
    const animValue = useRef(new Animated.Value(0)).current;

    const toggleAccordion = (abrir: boolean) => {
        Animated.timing(animValue, {
            toValue: abrir ? 1: 0,
            duration: 300,
            useNativeDriver: false,

        }).start();
        setAbierto(abrir);
    }

    const handleSeleccion = (email?: string, pass?: string) => {
        if(email && pass) {
            onSelectUser(email,pass);

        }
        toggleAccordion(false);
    }

    const bodyOpacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const bodyHeight = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 320],
  });

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => toggleAccordion(!abierto)}
      >
        <Text style={styles.headerText}>⚡ Accesos Rápidos de Prueba</Text>
        <Text style={styles.headerIcon}>{abierto ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      <Animated.View style={[styles.body, { maxHeight: bodyHeight, opacity: bodyOpacity }]}>
        {ROLES_PRUEBA.map((item) => (
          <TouchableOpacity
            key={item.label}
            style={styles.roleButton}
            onPress={() => handleSeleccion(item.email, item.pass)}
          >
            <Text style={styles.roleText}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
  },
  headerText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  headerIcon: {
    fontSize: 16,
  },
  body: {
    overflow: 'hidden',
  },
  roleButton: {
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  roleText: {
    fontSize: 14,
  },
});