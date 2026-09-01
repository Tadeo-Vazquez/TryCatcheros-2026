import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AuthStackParamList } from '../navigation/types';
import { modalService } from '@/services/modal';

type RegistroScreenProps = NativeStackScreenProps<AuthStackParamList, 'Registro'>;

export default function RegistroScreen({ navigation }: RegistroScreenProps) {
  const handleBackToLogin = () => {
    modalService.show({
      title: 'Volver al inicio',
      message: '¿Deseas volver a la pantalla de inicio de sesión?',
      confirmText: 'Sí, volver',
      cancelText: 'Cancelar',
      onConfirm: () => navigation.navigate('Login'),
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.routeTitle}>Ruta actual: Registro</Text>
      <Text style={styles.description}>Pantalla de creación de cuenta</Text>

      <Pressable onPress={handleBackToLogin} style={styles.link}>
        <Text style={styles.linkText}>Volver a Login</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#5c4300',
    flex: 1,
    justifyContent: 'center',
    padding: 28,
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
  link: {
    backgroundColor: '#F4A261',
    borderRadius: 8,
    marginTop: 28,
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  linkText: {
    color: '#3D1F00',
    fontSize: 16,
    fontWeight: '700',
  },
});
