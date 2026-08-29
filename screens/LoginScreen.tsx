import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AuthStackParamList } from '../navigation/types';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import AccesoRapidoAccordion from '@/components/AccesoRapidoAccordion';
import LoadingOverlay from '@/components/LoadingOverlay';
import { useAuth } from '@/context/AuthContext';
import HomeScreen from './HomeScreen';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: LoginScreenProps) {
  //  Estados de memoria
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  //mensajes de error para formulario
  const [errorEmail, setErrorEmail] = useState('');
  const [errorPassword, setErrorPassword] = useState('');


  //funcion de validación de datos
    const validarFormulario = (): boolean => {
    let esValido = true;

    // Validación de Correo
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      setErrorEmail('El correo electrónico es obligatorio.');
      esValido = false;
    } else if (!regexEmail.test(email.trim())) {
      setErrorEmail('Ingresa un correo electrónico válido.');
      esValido = false;
    } else {
      setErrorEmail('');
    }

    // Validación de Contraseña
    if (!password) {
      setErrorPassword('La contraseña es obligatoria.');
      esValido = false;
    } else if (password.length < 6) {
      setErrorPassword('La contraseña debe tener al menos 6 caracteres.');
      esValido = false;
    } else {
      setErrorPassword('');
    }

    return esValido;
  };

  //limpieza de errores en tiempo real
  const handleEmailChange = (texto: string) => {
  setEmail(texto);
  if (errorEmail) setErrorEmail('');
};

const handlePasswordChange = (texto: string) => {
  setPassword(texto);
  if (errorPassword) setErrorPassword('');
};


  //funcion para guardar el usuario de forma global
  const {guardarUsuario} = useAuth();

  //  Función de envío (FUNCIÓN PRINCIPAL)
  const handleLogin = async () => {

  //antes de consultar con la bd, revisamos el formulario
  if(!validarFormulario()) {
    return;
  }
  

  setCargando(true);
  try {
    const { data, error } = await supabase.rpc('iniciar_sesion', {
      p_email: email.trim(),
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
      //AGREGAR MODAL DE EXITO
    }
  } catch (err: any) {
    console.error(' Error de login:', err.message);
    //AGREGAR MODAL DE ERROR
  } finally {
    setCargando(false);
  }
};


  return (
    <View style={styles.container}>
      {/* Capa de carga sobre la pantalla */}
      {cargando && <LoadingOverlay mensaje="Verificando credenciales..." />}

      <Text style={styles.title}>Iniciar Sesión</Text>
      <Text style={styles.subtitle}>Ingresa con tu cuenta o selecciona un rol de prueba</Text>

      {/* Menú acordeón de roles */}
      <AccesoRapidoAccordion
        onSelectUser={(emailSel, passSel) => {
          setEmail(emailSel);
          setPassword(passSel);
          setErrorEmail('');
          setErrorPassword('');
        }}
      />

      {/* Formulario */}
      <View style={styles.form}>
        <Input
          etiqueta="Correo electrónico"
          placeholder="ejemplo@restaurante.com"
          value={email}
          onChangeText={(texto) => {
            setEmail(texto);
            if(errorEmail) setErrorEmail('');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          error={errorEmail}
        />

        <Input
          etiqueta="Contraseña"
          placeholder="••••••••"
          value={password}
          onChangeText={(texto) => {
            setPassword(texto);
            if(errorPassword) setErrorPassword('');
          }}
          secureTextEntry
          error={errorPassword}
        />

        <Button titulo="Ingresar" onPress={handleLogin} />
      </View>

      {/* Enlace hacia Registro */}
      <Text style={styles.linkText} onPress={() => navigation.navigate('Registro')}>
        ¿No tienes cuenta? <Text style={styles.linkHighlight}>Regístrate aquí</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#104F51',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    color: '#FFF7ED',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: '#D9F4E7',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
    marginTop: 6,
  },
  form: {
    gap: 16,
    width: '100%',
  },
  linkText: {
    color: '#D9F4E7',
    textAlign: 'center',
    marginTop: 20,
    fontSize: 14,
  },
  linkHighlight: {
    color: '#F4A261',
    fontWeight: '700',
  },
});