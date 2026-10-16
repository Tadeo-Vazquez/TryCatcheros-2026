import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, Text, View, DeviceEventEmitter } from 'react-native';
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
import { validarEmail, validarPassword } from '@/utils/validations';
import { useAudioPlayer } from 'expo-audio';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorEmail, setErrorEmail] = useState('');
  const [errorPassword, setErrorPassword] = useState('');
  const { guardarUsuario } = useAuth();
  const loginPlayer = useAudioPlayer(require('../assets/sonidos/login.mp3'));

  const mostrarModal = (titulo: string, mensaje: string) => {
    modalService.show({
      title: titulo,
      message: mensaje,
      confirmText: 'Aceptar',
      showCancel: false,
    });
  };

  const handleSeleccion = (emailSeleccionado?: string, passwordSeleccionada?: string) => {
    if (emailSeleccionado && passwordSeleccionada) {
      setEmail(emailSeleccionado);
      setPassword(passwordSeleccionada);
      setErrorEmail(validarEmail(emailSeleccionado));
      setErrorPassword(validarPassword(passwordSeleccionada));
    }
  };

  const handleLogin = async () => {
    const errMail = validarEmail(email);
    const errPass = validarPassword(password);

    setErrorEmail(errMail);
    setErrorPassword(errPass);

    if (errMail || errPass) {
      mostrarModal('Error al iniciar sesión', 'Por favor intente nuevamente');    
      return;
    }

    try {
      await withLoading('VERIFICANDO CREDENCIALES', async () => {
        const { data, error } = await supabase.rpc('iniciar_sesion', {
          p_email: email.trim().toLowerCase(),
          p_password: password,
        });
        if (error) throw error;

        if (data && data.length > 0) {
          let usuarioLogueado = data[0];
          const esClienteRegistrado =
            usuarioLogueado.perfil?.trim().toLowerCase() === 'cliente' ||
            usuarioLogueado.perfil?.trim().toLowerCase() === 'cliente_registrado';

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
            mostrarModal(
              cuentaRechazada ? 'Registro rechazado' : 'Cuenta pendiente',
              cuentaRechazada
                ? 'Tu registro fue rechazado por el dueño o supervisor. Comunicate con el restaurante para más información.'
                : 'Tu cuenta está pendiente de aprobación por el dueño o supervisor.'
            );
            return;
          }
          DeviceEventEmitter.emit('silenciarIntro');
          loginPlayer.seekTo(0);
          loginPlayer.play();
          await new Promise((resolve) => setTimeout(resolve, 1200));

          guardarUsuario(usuarioLogueado);

          const nombresPerfil: Record<string, string> = {
            cliente_registrado: 'Cliente registrado',
            cliente_anonimo: 'Cliente anónimo',
          };

          mostrarModal(
            '¡Bienvenido!',
            `Hola ${usuarioLogueado.nombre}, ingresaste como ${nombresPerfil[usuarioLogueado.perfil] || usuarioLogueado.perfil}.`
          );
        }
      });
    } catch (err: any) {
      mostrarModal('Error al Iniciar Sesión', err.message || 'Credenciales incorrectas.');
    }
  };

  return (
    <LinearGradient colors={['#C27800', '#814c44', '#460000']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.container}>
      <Text style={styles.title}>Iniciar Sesión</Text>
      <View style={styles.form}>
        <Input style={{ paddingHorizontal: 10 }}  
          etiqueta="Correo electrónico"
          placeholder="ejemplo@restaurante.com"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            setErrorEmail(validarEmail(t));
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          error={errorEmail}
        />
        <Input style={{ paddingHorizontal: 10 }}
          etiqueta="Contraseña"
          placeholder="••••••"
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            setErrorPassword(validarPassword(t));
          }}
          secureTextEntry
          error={errorPassword}
        />
        <Button titulo="Ingresar" onPress={handleLogin} />
      </View>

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
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { color: '#FFF7ED', fontSize: 36, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  subtitle: { color: '#D9F4E7', fontSize: 14, textAlign: 'center', margin: 24, marginBottom: 10 },
  form: { gap: 14, width: '100%', marginVertical: 14 },
  linkText: { color: '#D9F4E7', textAlign: 'center', marginTop: 5, fontSize: 16 },
  anonymousLink: { color: '#D9F4E7', fontSize: 14, marginTop: 12, textAlign: 'center' },
  linkHighlight: { color: '#F4A261', fontWeight: '700' },
});