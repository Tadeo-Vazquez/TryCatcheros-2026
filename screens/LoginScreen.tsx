declare const process: { env: Record<string, string | undefined> };
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import type { AuthStackParamList } from '../navigation/types';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import AccesoRapidoAccordion from '@/components/AccesoRapidoAccordion';
import LoadingOverlay from '@/components/LoadingOverlay';
import { useAuth } from '@/lib/context/AuthContext';
import HomeScreen from './HomeScreen';
import QuickAccessButton from '@/components/QuickAccessButton';
import { red } from 'react-native-reanimated/lib/typescript/Colors';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: LoginScreenProps) {
  //  Estados de memoria
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  //funcion para guardar el usuario de forma global
  const {guardarUsuario} = useAuth();

  //  Función de envío
  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Campos incompletos', 'Por favor ingresa correo y contraseña.');
      return;
    }

  setCargando(true);
    try {
      const { data, error } = await supabase.rpc('iniciar_sesion', {
        p_email: email,
        p_password: password,
      });

      if (error) throw error;

      // Si data tiene al menos un elemento, el inicio de sesión fue exitoso
      if (data && data.length > 0) {
        const usuarioLogueado = data[0];
        //GUARDAR EL USUARIO EN EL ESTADO GLOBAL
        guardarUsuario(usuarioLogueado);
        //REDIRIGIR AL HOME
        //se redirige al usar la navegación condicional en index.tsx
        console.log(' Sesión iniciada con éxito:', usuarioLogueado);

        // CAMBIAR ESTO A MODAL O ELIMINAR
        Alert.alert(
          '¡Bienvenido!',
          `Hola ${usuarioLogueado.nombre}, ingresaste con el rol de ${usuarioLogueado.perfil}.`
        );
      }
    } catch (err: any) {
      console.error('❌ Error de login:', err.message);
      Alert.alert('Error al iniciar sesión', err.message || 'Credenciales incorrectas');
    } finally {
      setCargando(false);
    }
  };

  const handleSeleccion = (emailSel?: string, passSel?: string) => {
    if (!emailSel || !passSel) {
      Alert.alert('Configuración faltante', 'Las variables de entorno de este rol no están definidas.');
      return;
    }
    setEmail(emailSel);
    setPassword(passSel);
  };


  return (
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      {/* Capa de carga sobre la pantalla */}
      {cargando && <LoadingOverlay mensaje="Verificando credenciales..." />}

      <Text style={styles.title}>Iniciar Sesión</Text>
      {/* <Text style={styles.subtitle}>Ingresa con tu cuenta o selecciona un rol de prueba</Text> */}

      {/* Menú acordeón de roles */}
      {/* <AccesoRapidoAccordion
        onSelectUser={(emailSel, passSel) => {
          setEmail(emailSel);
          setPassword(passSel);
          }}
          /> */}

      {/* Formulario */}
      <View style={styles.form}>
        <Input
          etiqueta="Correo electrónico"
          placeholder="ejemplo@restaurante.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Input
          etiqueta="Contraseña"
          placeholder="••••••••"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <Button titulo="Ingresar" onPress={handleLogin} />
      </View>

      {/* Enlace hacia Registro */}
      <Text style={styles.linkText} onPress={() => navigation.navigate('Registro')}>
        ¿No tienes cuenta? <Text style={styles.linkHighlight}>Regístrate aquí</Text>
      </Text>
      <Text style={styles.subtitle}>Ingresa con un rol de prueba</Text>
      <QuickAccessButton onSelectRole={handleSeleccion} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1, // Hace que el gradiente ocupe toda la pantalla real
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#FFF7ED',
    fontSize: 36,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    color: '#D9F4E7',
    fontSize: 14,
    textAlign: 'center',
    margin: 24,
    marginBottom: 10,
  },
  form: {
    gap: 16,
    width: '100%',
    marginVertical: 20,
  },
  linkText: {
    color: '#D9F4E7',
    textAlign: 'center',
    marginTop: 5,
    fontSize: 16,
  },
  linkHighlight: {
    color: '#F4A261',
    fontWeight: '700',
  },
});
