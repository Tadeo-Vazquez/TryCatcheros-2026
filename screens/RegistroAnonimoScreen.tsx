import { useState } from 'react';
import { Alert, Image, Modal, StyleSheet, Text, TouchableOpacity, View, Vibration } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import LoadingOverlay from '../components/LoadingOverlay';
import { useAuth } from '../lib/context/AuthContext';
import { supabase } from '../lib/supabase';
import type { AuthStackParamList } from '../navigation/types';
import { modalService } from '../services/modal';
import { subirFotoPerfil } from '../services/uploadImage';
import { validarNombre, validarFoto } from '@/utils/validations';

type Props = NativeStackScreenProps<AuthStackParamList, 'RegistroAnonimo'>;

export default function RegistroAnonimoScreen({ navigation }: Props) {
  const { guardarUsuario } = useAuth();
  const [nombre, setNombre] = useState('');
  const [fotoBase64, setFotoBase64] = useState<string | null>(null);

  const [errorNombre, setErrorNombre] = useState('');
  const [errorFoto, setErrorFoto] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mostrarCamara, setMostrarCamara] = useState(false);
  const [camaraRef, setCamaraRef] = useState<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const mostrarModal = (title: string, message: string) => {
    modalService.show({
      title,
      message,
      confirmText: 'Aceptar',
      showCancel: false,
    });
  };

  const abrirCamara = async () => {
    if (!permission?.granted) {
      const resultado = await requestPermission();
      if (!resultado.granted) {
        Vibration.vibrate(400);
        Alert.alert('Permiso denegado', 'Se necesita acceso a la cámara para tomar la foto.');
        return;
      }
    }
    setMostrarCamara(true);
  };

  const sacarFoto = async () => {
    if (!camaraRef) return;
    try {
      const foto = await camaraRef.takePictureAsync({ base64: true, quality: 0.7 });
      if (foto?.base64) {
        setFotoBase64(foto.base64);
        setErrorFoto('');
        setMostrarCamara(false);
      }
    } catch (error) {
      Vibration.vibrate(400);
      Alert.alert('No se pudo tomar la foto', 'Intenta nuevamente.');
    }
  };

  const registrarAnonimo = async () => {
    const errNombre = validarNombre(nombre);
    const errFoto = validarFoto(fotoBase64);

    setErrorNombre(errNombre);
    setErrorFoto(errFoto);

    if (errNombre || errFoto) {
      mostrarModal('Datos Incompletos', 'Ingresa tu nombre y saca una foto para identificarte.');
      return;
    }

    setCargando(true);
    try {
      const emailTemporal = `anonimo_${Date.now()}@trycatcheros.local`;
      const passwordTemporal = `${Date.now()}Anonimo!`;
      const fotoUrl = await subirFotoPerfil(fotoBase64!, `anonimo_${Date.now()}`);

      const { error: registroError } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombre.trim(),
        p_apellido: '',
        p_dni: null,
        p_cuil: null,
        p_email: emailTemporal,
        p_password: passwordTemporal,
        p_perfil: 'cliente_anonimo',
        p_foto_url: fotoUrl,
        p_estado_aprobacion: 'aprobado',
      });
      if (registroError) throw registroError;

      const { data, error: loginError } = await supabase.rpc('iniciar_sesion', {
        p_email: emailTemporal,
        p_password: passwordTemporal,
      });
      if (loginError) throw loginError;
      if (!data?.length) throw new Error('No se pudo iniciar la sesión anónima.');

      guardarUsuario({ ...data[0], perfil: 'cliente_anonimo', estado_aprobacion: 'aprobado' });
    } catch (error: any) {
      mostrarModal('Error de Conexión', error.message || 'No se pudo completar el ingreso.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <LinearGradient colors={['#C27800', '#814C44', '#460000']} style={styles.container}>
      {cargando && <LoadingOverlay mensaje="Ingresando..." />}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={27} color="#FFF7ED" />
        </TouchableOpacity>
        <Text style={styles.title}>Ingreso anónimo</Text>
      </View>
      <Text style={styles.subtitle}>Solo necesitamos tu nombre y una foto para identificarte en el local.</Text>

      <View style={styles.photoBox}>
        {fotoBase64 ? (
          <Image source={{ uri: `data:image/jpeg;base64,${fotoBase64}` }} style={styles.photo} />
        ) : (
          <Ionicons name="person" size={55} color="#FFF7ED" />
        )}
      </View>
      {errorFoto ? <Text style={styles.error}>{errorFoto}</Text> : null}

      <TouchableOpacity style={styles.cameraButton} onPress={abrirCamara}>
        <Ionicons name="camera-outline" size={20} color="#FFF7ED" />
        <Text style={styles.cameraText}>{fotoBase64 ? 'Cambiar foto' : 'Tomar foto'}</Text>
      </TouchableOpacity>

      <View style={styles.form}>
        <Input
          etiqueta="Nombre *"
          placeholder="¿Cómo te llamamos?"
          value={nombre}
          maxLength={25}
          onChangeText={(texto) => {
            setNombre(texto);
            setErrorNombre(validarNombre(texto));
          }}
          error={errorNombre}
        />
        <Button titulo="Ingresar como invitado" onPress={registrarAnonimo} />
      </View>

      <Text style={styles.footerLink} onPress={() => navigation.navigate('Registro')}>
        ¿Querés registrarte? <Text style={styles.highlight}>Crear cuenta</Text>
      </Text>

      <Modal visible={mostrarCamara} animationType="slide" onRequestClose={() => setMostrarCamara(false)}>
        <View style={styles.cameraScreen}>
          <CameraView ref={setCamaraRef} style={StyleSheet.absoluteFill} facing="front" />
          <View style={styles.cameraActions}>
            <Button titulo="Tomar foto" onPress={sacarFoto} />
            <Button titulo="Cancelar" onPress={() => setMostrarCamara(false)} style={styles.cancelButton} />
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, paddingTop: 58 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 15 },
  title: { color: '#FFF7ED', fontSize: 27, fontWeight: '800' },
  subtitle: { color: '#D9F4E7', fontSize: 14, lineHeight: 20, marginBottom: 20, marginTop: 10 },
  photoBox: { alignItems: 'center', alignSelf: 'center', backgroundColor: 'rgba(18,5,3,0.42)', borderColor: '#B86B5C', borderRadius: 60, borderWidth: 1, height: 120, justifyContent: 'center', overflow: 'hidden', width: 120 },
  photo: { height: 120, width: 120 },
  error: { color: '#FF9A8B', fontSize: 12, marginTop: 7, textAlign: 'center' },
  cameraButton: { alignItems: 'center', alignSelf: 'center', backgroundColor: '#D95D39', borderRadius: 10, flexDirection: 'row', gap: 8, marginTop: 12, paddingHorizontal: 16, paddingVertical: 10 },
  cameraText: { color: '#FFF7ED', fontSize: 13, fontWeight: '700' },
  form: { gap: 16, marginTop: 25 },
  footerLink: { color: '#D9F4E7', fontSize: 14, marginTop: 20, textAlign: 'center' },
  highlight: { color: '#F4A261', fontWeight: '800' },
  cameraScreen: { backgroundColor: '#180806', flex: 1 },
  cameraActions: { bottom: 35, gap: 12, left: 24, position: 'absolute', right: 24 },
  cancelButton: { backgroundColor: '#52261E' },
});