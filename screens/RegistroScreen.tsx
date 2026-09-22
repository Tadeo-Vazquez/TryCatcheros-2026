import { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import LoadingOverlay from '@/components/LoadingOverlay';
import DniScannerModal from '@/components/DniScannerModal';
import { modalService } from '@/services/modal';
import { subirFotoPerfil } from '@/services/uploadImage';
import { enviarMailRegistroPendiente } from '@/services/email';
import { notificarPerfiles, registrarDispositivoParaNotificaciones } from '@/src/services/notifications';
import { useAuth } from '@/lib/context/AuthContext';
import type { DatosDni } from '@/utils/validations';

const NOMBRE_VALIDO = /^[A-Za-zÁÉÍÓÚáéíóúñÑ ]+(?:[ '-][A-Za-zÁÉÍÓÚáéíóúñÑ ]+)*$/;
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOLO_NUMEROS = /^\d+$/;
const CUIL_PREFIJOS_VALIDOS = new Set(['20', '23', '24', '27']);

function esCuilValido(cuil: string, dni: string) {
  if (!cuil) return true; // CUIL opcional para el cliente si solo tiene DNI
  if (!/^\d{11}$/.test(cuil) || !CUIL_PREFIJOS_VALIDOS.has(cuil.slice(0, 2))) {
    return false;
  }
  const dniEsperado = dni.padStart(8, '0');
  if (cuil.slice(2, 10) !== dniEsperado) {
    return false;
  }
  const suma = cuil
    .slice(0, 10)
    .split('')
    .reduce((total, digito, indice) => total + Number(digito) * [5, 4, 3, 2, 7, 6, 5, 4, 3, 2][indice], 0);
  const resto = 11 - (suma % 11);
  const digitoVerificador = resto === 11 ? 0 : resto;
  return digitoVerificador === Number(cuil[10]);
}

export default function RegistroScreen({ navigation }: any) {
  const { usuario } = useAuth();
  const esMetre = usuario?.perfil?.toLowerCase() === 'metre';

  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [dni, setDni] = useState('');
  const [cuil, setCuil] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  const [fotoBase64, setFotoBase64] = useState<string | null>(null);
  const [mostrarEscaner, setMostrarEscaner] = useState(false);
  const [mostrarCamara, setMostrarCamara] = useState(false);
  const [camaraRef, setCamaraRef] = useState<any>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [errorNombre, setErrorNombre] = useState('');
  const [errorApellido, setErrorApellido] = useState('');
  const [errorDni, setErrorDni] = useState('');
  const [errorCuil, setErrorCuil] = useState('');
  const [errorEmail, setErrorEmail] = useState('');
  const [errorPassword, setErrorPassword] = useState('');
  const [errorConfirmPassword, setErrorConfirmPassword] = useState('');
  const [errorFoto, setErrorFoto] = useState('');

  const validarNombre = (texto: string) => {
    if (!texto.trim()) setErrorNombre('Requerido.');
    else if (texto.trim().length < 2) setErrorNombre('Mín 2 letras.');
    else if (!NOMBRE_VALIDO.test(texto.trim())) setErrorNombre('Inválido.');
    else setErrorNombre('');
  };

  const validarApellido = (texto: string) => {
    if (!texto.trim()) setErrorApellido('Requerido.');
    else if (texto.trim().length < 2) setErrorApellido('Mín 2 letras.');
    else if (!NOMBRE_VALIDO.test(texto.trim())) setErrorNombre('Inválido.');
    else setErrorApellido('');
  };

  const validarDni = (texto: string) => {
    if (!texto.trim()) setErrorDni('Requerido.');
    else if (!SOLO_NUMEROS.test(texto) || texto.length < 7 || texto.length > 8)
      setErrorDni('7 u 8 dígitos.');
    else setErrorDni('');
  };

  const validarCuil = (texto: string, dniActual = dni) => {
    const valor = texto.trim();
    if (!valor) {
      setErrorCuil('');
      return;
    }
    if (!/^\d{11}$/.test(valor)) setErrorCuil('11 dígitos.');
    else if (!esCuilValido(valor, dniActual.trim())) setErrorCuil('CUIL/DNI no coincide.');
    else setErrorCuil('');
  };

  const validarEmail = (texto: string) => {
    if (!texto.trim()) setErrorEmail('Requerido.');
    else if (!EMAIL_VALIDO.test(texto.trim())) setErrorEmail('Correo inválido.');
    else setErrorEmail('');
  };

  const validarPassword = (texto: string) => {
    if (!texto) setErrorPassword('Requerida.');
    else if (texto.length < 6) setErrorPassword('Mín 6 car.');
    else setErrorPassword('');
    if (confirmPassword && texto !== confirmPassword) setErrorConfirmPassword('No coinciden.');
    else if (confirmPassword && texto === confirmPassword) setErrorConfirmPassword('');
  };

  const validarConfirmPassword = (texto: string) => {
    if (!texto) setErrorConfirmPassword('Requerida.');
    else if (texto !== password) setErrorConfirmPassword('No coinciden.');
    else setErrorConfirmPassword('');
  };

  const handleAbrirCamara = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Permiso denegado', 'Se necesita acceso a la cámara.');
        return;
      }
    }
    setMostrarCamara(true);
  };

  const sacarFoto = async () => {
    if (camaraRef) {
      try {
        const photo = await camaraRef.takePictureAsync({
          base64: true,
          quality: 0.6,
        });
        if (photo?.base64) {
          setFotoBase64(photo.base64);
          setErrorFoto('');
          setMostrarCamara(false);
        }
      } catch (err) {
        console.error('Error al capturar foto:', err);
      }
    }
  };

  const handleScanSuccess = (datos: { nombre: string; apellido: string; dni: string; cuil: string }) => {
    if (datos.nombre) {
      setNombre(datos.nombre);
      validarNombre(datos.nombre);
    }
    if (datos.apellido) {
      setApellido(datos.apellido);
      validarApellido(datos.apellido);
    }
    if (datos.dni) {
      setDni(datos.dni);
      validarDni(datos.dni);
      if (datos.cuil) {
        setCuil(datos.cuil);
        validarCuil(datos.cuil, datos.dni);
      }
    }
  };

  const handleRegistro = async () => {
    validarNombre(nombre);
    validarApellido(apellido);
    validarDni(dni);
    validarCuil(cuil);
    validarEmail(email);
    validarPassword(password);
    validarConfirmPassword(confirmPassword);

    const fotoValida = !!fotoBase64;
    if (!fotoValida) setErrorFoto('Foto obligatoria.');

    const formularioValido =
      NOMBRE_VALIDO.test(nombre.trim()) &&
      NOMBRE_VALIDO.test(apellido.trim()) &&
      SOLO_NUMEROS.test(dni) &&
      dni.length >= 7 &&
      dni.length <= 8 &&
      EMAIL_VALIDO.test(email.trim()) &&
      password.length >= 6 &&
      password === confirmPassword &&
      fotoValida;

    if (!formularioValido) {
      modalService.show({
        title: 'Formulario incompleto',
        message: 'Revisa todos los campos obligatorios antes de continuar.',
        confirmText: 'Aceptar',
        showCancel: false,
        onConfirm: () => undefined,
      });
      return;
    }

    setCargando(true);
    try {
      let fotoUrl = null;
      if (fotoBase64) {
        fotoUrl = await subirFotoPerfil(fotoBase64, dni.trim());
      }

      // Registro en BD mediante RPC con estado pendiente
      const { data, error } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombre.trim(),
        p_apellido: apellido.trim(),
        p_dni: dni.trim(),
        p_cuil: cuil.trim() || null,
        p_email: email.trim(),
        p_password: password,
        p_perfil: 'cliente_registrado',
        p_foto_url: fotoUrl,
        p_estado_aprobacion: 'pendiente', // 👈 Consigna: pendiente de aprobación
      });
      if (error) throw error;

      const usuarioCreado = Array.isArray(data) ? data[0] : data;
      if (usuarioCreado?.id) {
        void registrarDispositivoParaNotificaciones(usuarioCreado.id).catch((err: unknown) => {
          console.warn('No se pudo registrar dispositivo push:', err);
        });
      }

      // Push a Dueños y Supervisores
      void notificarPerfiles(['dueño', 'dueno', 'supervisor'], {
        titulo: 'Nuevo cliente pendiente',
        mensaje: `${nombre.trim()} ${apellido.trim()} espera aprobación.`,
        datos: { tipo: 'cliente_pendiente' },
      }).catch((err: unknown) => console.warn('Push error:', err));

      // Envío de correo automático avisando del estado 'pendiente'
      void enviarMailRegistroPendiente(email.trim(), `${nombre.trim()} ${apellido.trim()}`).catch((err: unknown) => {
        console.error('Mail error:', err);
      });

      modalService.show({
        title: '¡Registro completado!',
        message: esMetre
          ? `El cliente ${nombre.trim()} fue registrado y quedó pendiente de aprobación por el dueño o supervisor.`
          : 'Tu cuenta fue creada correctamente y está pendiente de aprobación.',
        confirmText: esMetre ? 'Volver al panel' : 'Ir a Iniciar Sesión',
        showCancel: false,
        onConfirm: () => {
          if (esMetre) {
            navigation.goBack();
          } else {
            navigation.navigate('Login');
          }
        },
      });
    } catch (err: any) {
      modalService.show({
        title: 'Error de registro',
        message: err.message || 'Verifica los datos ingresados.',
        confirmText: 'Aceptar',
        showCancel: false,
        onConfirm: () => undefined,
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.flex}
    >
      {cargando && <LoadingOverlay mensaje="Registrando cliente..." />}
      <KeyboardAwareScrollView
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 60}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          {esMetre && (
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={24} color="#FFF7ED" />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{esMetre ? 'Registrar Cliente' : 'Crear Cuenta'}</Text>
            <Text style={styles.subtitle}>
              {esMetre ? 'Alta presencial de cliente registrado (Metre)' : 'Completa tus datos o escanea tu DNI'}
            </Text>
          </View>
        </View>

        {/* Foto personal individual, centrada y con lector QR */}
        <View style={styles.fotoRowCompacta}>
          <View style={[styles.avatarMini, errorFoto ? styles.avatarError : null]}>
            {fotoBase64 ? (
              <Image source={{ uri: `data:image/jpeg;base64,${fotoBase64}` }} style={styles.avatarImg} />
            ) : (
              <Ionicons name="person" size={32} color="#FFF7ED" />
            )}
          </View>
          <View style={styles.accionesFotoCol}>
            <TouchableOpacity style={styles.btnAccionMini} onPress={handleAbrirCamara}>
              <Ionicons name="camera" size={16} color="#FFF7ED" />
              <Text style={styles.btnAccionText}>{fotoBase64 ? 'Cambiar Foto' : 'Tomar Foto'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btnAccionMini, styles.btnEscanerDni]} onPress={() => setMostrarEscaner(true)}>
              <Ionicons name="qr-code-outline" size={16} color="#FFF7ED" />
              <Text style={styles.btnAccionText}>Escanear DNI</Text>
            </TouchableOpacity>
          </View>
        </View>
        {errorFoto ? <Text style={styles.errorFotoText}>{errorFoto}</Text> : null}

        <View style={styles.form}>
          <View style={styles.row}>
            <View style={styles.col}>
              <Input
                etiqueta="Nombre"
                placeholder="Juan"
                value={nombre}
                onChangeText={(t) => {
                  setNombre(t);
                  validarNombre(t);
                }}
                error={errorNombre}
              />
            </View>
            <View style={styles.col}>
              <Input
                etiqueta="Apellido"
                placeholder="Pérez"
                value={apellido}
                onChangeText={(t) => {
                  setApellido(t);
                  validarApellido(t);
                }}
                error={errorApellido}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.col}>
              <Input
                etiqueta="DNI"
                placeholder="12345678"
                value={dni}
                onChangeText={(t) => {
                  const val = t.replace(/\D/g, '');
                  setDni(val);
                  validarDni(val);
                  validarCuil(cuil, val);
                }}
                keyboardType="numeric"
                maxLength={8}
                error={errorDni}
              />
            </View>
            <View style={styles.col}>
              <Input
                etiqueta="CUIL (opcional)"
                placeholder="20123456789"
                value={cuil}
                onChangeText={(t) => {
                  const val = t.replace(/\D/g, '');
                  setCuil(val);
                  validarCuil(val);
                }}
                keyboardType="numeric"
                maxLength={11}
                error={errorCuil}
              />
            </View>
          </View>

          <Input
            etiqueta="Correo electrónico"
            placeholder="juan.perez@ejemplo.com"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              validarEmail(t);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errorEmail}
          />

          <View style={styles.row}>
            <View style={styles.col}>
              <Input
                etiqueta="Contraseña"
                placeholder="••••••"
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  validarPassword(t);
                }}
                secureTextEntry
                error={errorPassword}
              />
            </View>
            <View style={styles.col}>
              <Input
                etiqueta="Repetir contraseña"
                placeholder="••••••"
                value={confirmPassword}
                onChangeText={(t) => {
                  setConfirmPassword(t);
                  validarConfirmPassword(t);
                }}
                secureTextEntry
                error={errorConfirmPassword}
              />
            </View>
          </View>

          <Button titulo={esMetre ? "Registrar Cliente" : "Registrarme"} onPress={handleRegistro} style={styles.submitBtn} />
        </View>

        {!esMetre && (
          <Text style={styles.linkText} onPress={() => navigation.navigate('Login')}>
            ¿Ya tienes cuenta? <Text style={styles.linkHighlight}>Inicia sesión</Text>
          </Text>
        )}
      </KeyboardAwareScrollView>

      <DniScannerModal
        visible={mostrarEscaner}
        onClose={() => setMostrarEscaner(false)}
        onScanSuccess={handleScanSuccess}
      />

      <Modal
        visible={mostrarCamara}
        animationType="slide"
        onRequestClose={() => setMostrarCamara(false)}
      >
        <View style={styles.fullScreenCam}>
          {!permission?.granted ? (
            <View style={styles.camPermissionContainer}>
              <Text style={styles.camPermissionText}>Se requiere permiso de cámara.</Text>
              <Button titulo="Conceder Permiso" onPress={requestPermission} />
              <Button
                titulo="Cancelar"
                onPress={() => setMostrarCamara(false)}
                style={{ backgroundColor: '#52261E', marginTop: 10 }}
              />
            </View>
          ) : (
            <CameraView style={StyleSheet.absoluteFill} facing="front" ref={(ref) => setCamaraRef(ref)}>
              <View style={styles.camOverlay}>
                <TouchableOpacity style={styles.camCloseBtn} onPress={() => setMostrarCamara(false)}>
                  <Text style={styles.camBtnText}>✕ Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.captureBtn} onPress={sacarFoto}>
                  <View style={styles.captureInnerCircle} />
                </TouchableOpacity>
              </View>
            </CameraView>
          )}
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backBtn: {
    paddingRight: 12,
  },
  title: {
    color: '#FFF7ED',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    color: '#FFD6C9',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 14,
    marginTop: 2,
  },
  fotoRowCompacta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(70, 0, 0, 0.45)',
    borderRadius: 14,
    padding: 10,
    gap: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#D95D39',
  },
  avatarMini: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(217, 93, 57, 0.3)',
    borderWidth: 1.5,
    borderColor: '#F4A261',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarError: { borderColor: '#FF4D4D', borderWidth: 2 },
  avatarImg: { width: '100%', height: '100%' },
  accionesFotoCol: { flex: 1, gap: 8 },
  btnAccionMini: {
    backgroundColor: '#D95D39',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    borderRadius: 8,
  },
  btnEscanerDni: { backgroundColor: '#814c44' },
  btnAccionText: { color: '#FFF7ED', fontSize: 13, fontWeight: '700' },
  errorFotoText: { color: '#FF4D4D', fontSize: 11, textAlign: 'center', marginBottom: 8 },
  form: { gap: 10, width: '100%' },
  row: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  submitBtn: { marginTop: 8, minHeight: 46 },
  linkText: { color: '#FFD6C9', textAlign: 'center', marginTop: 16, fontSize: 14 },
  linkHighlight: { color: '#F4A261', fontWeight: '700' },
  fullScreenCam: { flex: 1, backgroundColor: '#000' },
  camPermissionContainer: {
    flex: 1,
    backgroundColor: '#460000',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  camPermissionText: { color: '#FFF7ED', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  camOverlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 40, paddingHorizontal: 20 },
  camCloseBtn: { alignSelf: 'flex-start', backgroundColor: 'rgba(0, 0, 0, 0.65)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  camBtnText: { color: '#FFF7ED', fontSize: 14, fontWeight: '700' },
  captureBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: '#FFF7ED',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  captureInnerCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#D95D39' },
});