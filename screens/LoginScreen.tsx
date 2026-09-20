import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import type { AuthStackParamList } from '../navigation/types';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import QuickAccessButton from '@/components/QuickAccessButton';
import { useAuth } from '@/lib/context/AuthContext';
import { modalService } from '@/services/modal';
import { withLoading } from '@/services/loadingHelper';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: LoginScreenProps) {
  //  Estados de memoria
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  //funcion para guardar el usuario de forma global
  const {guardarUsuario} = useAuth();

  const handleSeleccion = (emailSeleccionado?: string, passwordSeleccionada?: string) => {
    if (emailSeleccionado && passwordSeleccionada) {
      setEmail(emailSeleccionado);
      setPassword(passwordSeleccionada);
    }
  };



  //  Función de envío (FUNCIÓN PRINCIPAL)
  const handleLogin = async () => {
  if (!email || !password) {
    modalService.show({
      title: 'Campos incompletos',
      message: 'Por favor ingresa correo y contraseña.',
      confirmText: 'Aceptar',
      showCancel: false,
      onConfirm: () => undefined,
    });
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
        let usuarioLogueado = data[0];
        const esClienteRegistrado =
          usuarioLogueado.perfil?.trim().toLowerCase() === 'cliente' ||
          usuarioLogueado.perfil?.trim().toLowerCase() === 'cliente_registrado';

        // La RPC de inicio de sesión no incluye el estado de aprobación.
        // Se consulta el valor real antes de decidir si el cliente puede ingresar.
        if (esClienteRegistrado && !usuarioLogueado.estado_aprobacion) {
          const { data: estadoCliente, error: estadoError } = await supabase
            .from('usuarios')
            .select('estado_aprobacion')
            .eq('id', usuarioLogueado.id)
            .maybeSingle();

          if (estadoError) throw estadoError;
          usuarioLogueado = { ...usuarioLogueado, estado_aprobacion: estadoCliente?.estado_aprobacion };
        }

        const estadoAprobacion = usuarioLogueado.estado_aprobacion?.trim().toLowerCase();

        if (esClienteRegistrado && estadoAprobacion !== 'aprobado') {
        const cuentaRechazada = estadoAprobacion === 'rechazado';
        modalService.show({
          title: cuentaRechazada ? 'Registro rechazado' : 'Cuenta pendiente',
          message: cuentaRechazada
            ? 'Tu registro fue rechazado por el dueño o supervisor. No puedes ingresar a la aplicación. Comunicate con el restaurante para obtener más información.'
            : 'Tu cuenta está pendiente de aprobación por el dueño o supervisor.',
          confirmText: 'Entendido',
          showCancel: false,
          onConfirm: () => undefined,
        });
        return;
        }

        guardarUsuario(usuarioLogueado);
        console.log(' Sesión iniciada con éxito:', usuarioLogueado);

        const nombresPerfil: Record<string, string> = {
          cliente_registrado: 'Cliente registrado',
          cliente_anonimo: 'Cliente anónimo',
        };
        modalService.show({
          title: '¡Bienvenido!',
          message: `Hola ${usuarioLogueado.nombre}, ingresaste como ${nombresPerfil[usuarioLogueado.perfil] || usuarioLogueado.perfil}.`,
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

      {/* Formulario */}
      <View style={styles.form}>
        <Input style={{ paddingHorizontal: 10 }}
          etiqueta="Correo electrónico"
          placeholder="ejemplo@restaurante.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Input style={{ paddingHorizontal: 10 }}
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
      <Text style={styles.anonymousLink} onPress={() => navigation.navigate('RegistroAnonimo')}>
        <Text style={styles.linkHighlight}>Ingresá como invitado</Text>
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
  anonymousLink: {
    color: '#D9F4E7',
    fontSize: 14,
    marginTop: 14,
    textAlign: 'center',
  },
  linkHighlight: {
    color: '#F4A261',
    fontWeight: '700',
  },
});