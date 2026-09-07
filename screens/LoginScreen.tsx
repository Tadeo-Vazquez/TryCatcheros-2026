declare const process: { env: Record<string, string | undefined> };
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import type { AuthStackParamList } from '../navigation/types';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import AccesoRapidoAccordion from '@/components/AccesoRapidoAccordion';
import { useAuth } from '@/lib/context/AuthContext';
import { modalService } from '@/services/modal';
import { withLoading } from '@/services/loadingHelper';
import QuickAccessButton from '@/components/QuickAccessButton';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: LoginScreenProps) {
  //  Estados de memoria
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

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

  //  Función para seleccionar rol de prueba
  const handleSeleccion = (emailSel?: string, passSel?: string) => {
    setEmail(emailSel || '');
    setPassword(passSel || '');
    setErrorEmail('');
    setErrorPassword('');
  };

  //  Función de envío (FUNCIÓN PRINCIPAL)
  const handleLogin = async () => {

  //antes de consultar con la bd, revisamos el formulario
  if(!validarFormulario()) {
    return;
  }
  

  try {
    await withLoading('VERIFICANDO CREDENCIALES', async () => {
      const { data, error } = await supabase.rpc('iniciar_sesion', {
        p_email: email,
        p_password: password,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        const usuarioLogueado = data[0];
        guardarUsuario(usuarioLogueado);
        console.log(' Sesión iniciada con éxito:', usuarioLogueado);

        modalService.show({
          title: '¡Bienvenido!',
          message: `Hola ${usuarioLogueado.nombre}, ingresaste con el rol de ${usuarioLogueado.perfil}.`,
          confirmText: 'Continuar',
          showCancel: false,
          onConfirm: () => undefined,
        });
      }
    });
  } catch (err: any) {
    console.error('❌ Error de login:', err.message);
    modalService.show({
      title: 'Error al iniciar sesión',
      message: err.message || 'Credenciales incorrectas',
      confirmText: 'Aceptar',
      showCancel: false,
      onConfirm: () => undefined,
    });
  }
};


  return (
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      <Text style={styles.title}>Iniciar Sesión</Text>
      {/* <Text style={styles.subtitle}>Ingresa con tu cuenta o selecciona un rol de prueba</Text> */}

      {/* Menú acordeón de roles */}
      {/* <AccesoRapidoAccordion
        onSelectUser={(emailSel, passSel) => {
          setEmail(emailSel);
          setPassword(passSel);
          setErrorEmail('');
          setErrorPassword('');
        }}
      />
          }}
          /> */}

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
