import { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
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

type Props = NativeStackScreenProps<AuthStackParamList, 'RegistroAnonimo'>;
const NOMBRE_VALIDO = /^[A-Za-zÀ-ÿ]+(?:[ '-][A-Za-zÀ-ÿ]+)*$/;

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

  const abrirCamara = async () => {
    if (!permission?.granted) {
      const resultado = await requestPermission();
      if (!resultado.granted) {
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
      console.error('Error al capturar foto anónima:', error);
      Alert.alert('No se pudo tomar la foto', 'Intenta nuevamente.');
    }
  };

  const registrarAnonimo = async () => {
    const nombreLimpio = nombre.trim();
    const nombreValido = nombreLimpio.length >= 2 && NOMBRE_VALIDO.test(nombreLimpio);
    setErrorNombre(nombreValido ? '' : 'Ingresá un nombre válido.');
    setErrorFoto(fotoBase64 ? '' : 'La foto es obligatoria.');
    if (!nombreValido || !fotoBase64) return;

    setCargando(true);
    try {
      const emailTemporal = `anonimo_${Date.now()}@trycatcheros.local`;
      const passwordTemporal = `${Date.now()}Anonimo!`;
      const fotoUrl = await subirFotoPerfil(fotoBase64, `anonimo_${Date.now()}`);

      const { error: registroError } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombreLimpio,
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
    } catch (error: unknown) {
      console.error('Error registrando cliente anónimo:', error);
      modalService.show({
        title: 'No se pudo completar el ingreso',
        message: 'Revisá la conexión e intentá nuevamente.',
        confirmText: 'Aceptar',
        showCancel: false,
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <LinearGradient colors={['#C27800', '#814C44', '#460000']} style={styles.container}>
      {cargando && <LoadingOverlay mensaje="Ingresando como cliente anónimo..." />}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={27} color="#FFF7ED" />
        </TouchableOpacity>
        <Text style={styles.title}>Ingreso anónimo</Text>
      </View>
      <Text style={styles.subtitle}>Solo necesitamos tu nombre y una foto para identificarte.</Text>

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
          etiqueta="Nombre"
          placeholder="¿Cómo te llamamos?"
          value={nombre}
          onChangeText={(texto) => {
            setNombre(texto);
            setErrorNombre('');
          }}
          error={errorNombre}
        />
        <Button titulo="Ingresar como cliente anónimo" onPress={registrarAnonimo} />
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
  subtitle: { color: '#D9F4E7', fontSize: 15, lineHeight: 22, marginBottom: 25, marginTop: 13 },
  photoBox: { alignItems: 'center', alignSelf: 'center', backgroundColor: 'rgba(18,5,3,0.42)', borderColor: '#B86B5C', borderRadius: 70, borderWidth: 1, height: 140, justifyContent: 'center', overflow: 'hidden', width: 140 },
  photo: { height: 140, width: 140 },
  error: { color: '#FF9A8B', fontSize: 12, marginTop: 7, textAlign: 'center' },
  cameraButton: { alignItems: 'center', alignSelf: 'center', backgroundColor: '#D95D39', borderRadius: 11, flexDirection: 'row', gap: 8, marginTop: 15, paddingHorizontal: 17, paddingVertical: 11 },
  cameraText: { color: '#FFF7ED', fontSize: 14, fontWeight: '700' },
  form: { gap: 18, marginTop: 35 },
  footerLink: { color: '#D9F4E7', fontSize: 15, marginTop: 24, textAlign: 'center' },
  highlight: { color: '#F4A261', fontWeight: '800' },
  cameraScreen: { backgroundColor: '#180806', flex: 1 },
  cameraActions: { bottom: 35, gap: 12, left: 24, position: 'absolute', right: 24 },
  cancelButton: { backgroundColor: '#52261E' },
});
