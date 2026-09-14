import { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient'; // <-- 1. Importación agregada
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import type { AuthStackParamList } from '../navigation/types';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import LoadingOverlay from '@/components/LoadingOverlay';
import DniScannerModal from '@/components/DniScannerModal';
import { modalService } from '@/services/modal';
import { subirFotoPerfil } from '@/services/uploadImage';
import type { DatosDni } from '@/utils/validations';

type RegistroScreenProps = NativeStackScreenProps<AuthStackParamList, 'Registro'>;

const NOMBRE_VALIDO = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/;
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOLO_NUMEROS = /^\d+$/; // <-- Definido globalmente
const CUIL_PREFIJOS_VALIDOS = new Set(['20', '23', '24', '27']);

function esCuilValido(cuil: string, dni: string) {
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

export default function RegistroScreen({ navigation }: RegistroScreenProps) {
  // Estados de los campos
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [dni, setDni] = useState('');
  const [cuil, setCuil] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  // Estados de cámara y escaneo QR/DNI
  const [fotoBase64, setFotoBase64] = useState<string | null>(null);
  const [mostrarEscaner, setMostrarEscaner] = useState(false);
  const [mostrarCamara, setMostrarCamara] = useState(false);
  const [camaraRef, setCamaraRef] = useState<any>(null);
  const [permission, requestPermission] = useCameraPermissions();

  // Estados de errores
  const [errorNombre, setErrorNombre] = useState('');
  const [errorApellido, setErrorApellido] = useState('');
  const [errorDni, setErrorDni] = useState('');
  const [errorCuil, setErrorCuil] = useState('');
  const [errorEmail, setErrorEmail] = useState('');
  const [errorPassword, setErrorPassword] = useState('');
  const [errorConfirmPassword, setErrorConfirmPassword] = useState('');
  const [errorFoto, setErrorFoto] = useState('');

  // Validaciones reactivas
  const validarNombre = (texto: string) => {
    if (!texto.trim()) setErrorNombre('El nombre es obligatorio.');
    else if (texto.trim().length < 2) setErrorNombre('Debe tener al menos 2 letras.');
    else if (texto.trim().length > 20) setErrorNombre('Debe tener un máximo de 20 letras.');
    else if (!NOMBRE_VALIDO.test(texto.trim())) setErrorNombre('Solo puede contener letras, espacios, apóstrofes o guiones.');
    else setErrorNombre('');
  };

  const validarApellido = (texto: string) => {
    if (!texto.trim()) setErrorApellido('El apellido es obligatorio.');
    else if (texto.trim().length < 2) setErrorApellido('Debe tener al menos 2 letras.');
    else if (texto.trim().length > 20) setErrorApellido('Debe tener un máximo de 20 letras.');
    else if (!NOMBRE_VALIDO.test(texto.trim())) setErrorApellido('Solo puede contener letras, espacios, apóstrofes o guiones.');
    else setErrorApellido('');
  };

  const validarDni = (texto: string) => {
    if (!texto.trim()) setErrorDni('El DNI es obligatorio.');
    else if (!SOLO_NUMEROS.test(texto) || texto.length < 7 || texto.length > 8)
      setErrorDni('El DNI debe tener entre 7 y 8 números.');
    else setErrorDni('');
  };

  const validarCuil = (texto: string, dniActual = dni) => {
    const valor = texto.trim();
    if (!valor) {
      setErrorCuil('El CUIL es obligatorio.');
    } else if (!/^\d{11}$/.test(valor)) {
      setErrorCuil('El CUIL debe tener exactamente 11 números.');
    } else if (!esCuilValido(valor, dniActual.trim())) {
      setErrorCuil('El CUIL no coincide con el DNI o es inválido.');
    } else {
      setErrorCuil('');
    }
  };

  const validarEmail = (texto: string) => {
    if (!texto.trim()) setErrorEmail('El correo es obligatorio.');
    else if (!EMAIL_VALIDO.test(texto.trim())) setErrorEmail('Ingresa un correo válido.');
    else setErrorEmail('');
  };

  const validarPassword = (texto: string) => {
    if (!texto) setErrorPassword('La contraseña es obligatoria.');
    else if (texto.length < 6) setErrorPassword('Debe tener al menos 6 caracteres.');
    else setErrorPassword('');

    if (confirmPassword && texto !== confirmPassword) setErrorConfirmPassword('Las contraseñas no coinciden.');
    else if (confirmPassword && texto === confirmPassword) setErrorConfirmPassword('');
  };

  const validarConfirmPassword = (texto: string) => {
    if (!texto) setErrorConfirmPassword('Confirma tu contraseña.');
    else if (texto !== password) setErrorConfirmPassword('Las contraseñas no coinciden.');
    else setErrorConfirmPassword('');
  };

  const validarFoto = (foto: string | null) => {
    if (!foto) {
      setErrorFoto('La foto de perfil es obligatoria.');
      return false;
    } else {
      setErrorFoto('');
      return true;
    }
  };

  // Apertura y disparo de cámara
  const handleAbrirCamara = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Permiso denegado', 'Se necesita acceso a la cámara para tomar tu foto de perfil.');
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
          quality: 0.7,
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

  const handleScanSuccess = (datos: DatosDni) => {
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
    }
  };

  // Registro en Supabase
  const handleRegistro = async () => {
    validarNombre(nombre);
    validarApellido(apellido);
    validarDni(dni);
    validarCuil(cuil);
    validarEmail(email);
    validarPassword(password);
    validarConfirmPassword(confirmPassword);
    const fotoValida = validarFoto(fotoBase64);

    const nombreValido = NOMBRE_VALIDO.test(nombre.trim());
    const apellidoValido = NOMBRE_VALIDO.test(apellido.trim());

    // 2. Se corrigen las referencias a las regex guardadas al inicio
    const formularioValido =
      nombreValido &&
      apellidoValido &&
      nombre.trim().length >= 2 &&
      nombre.trim().length <= 20 &&
      apellido.trim().length >= 2 &&
      apellido.trim().length <= 20 &&
      SOLO_NUMEROS.test(dni) &&
      dni.length >= 7 &&
      dni.length <= 8 &&
      SOLO_NUMEROS.test(cuil) &&
      cuil.length === 11 &&
      esCuilValido(cuil.trim(), dni.trim()) &&
      EMAIL_VALIDO.test(email.trim()) &&
      password.length >= 6 &&
      password === confirmPassword &&
      fotoValida;

    if (!formularioValido) {
      modalService.show({
        title: 'Formulario inválido',
        message: 'Revisa los campos marcados antes de continuar.',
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

      const { data, error } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombre.trim(),
        p_apellido: apellido.trim(),
        p_dni: dni.trim(),
        p_cuil: cuil.trim(),
        p_email: email.trim(),
        p_password: password,
        p_perfil: 'cliente_registrado',
        p_foto_url: fotoUrl,
        p_estado_aprobacion: 'pendiente',
      });

      if (error) throw error;

      modalService.show({
        title: '¡Registro exitoso!',
        message: 'Tu cuenta fue creada correctamente y está pendiente de aprobación.',
        confirmText: 'Ir al inicio de sesión',
        showCancel: false,
        onConfirm: () => navigation.navigate('Login'),
      });
      console.log('Registro exitoso', data);
    } catch (err: any) {
      modalService.show({
        title: 'No se pudo completar el registro',
        message: err.message || 'Verifica los datos ingresados e inténtalo nuevamente.',
        confirmText: 'Aceptar',
        showCancel: false,
        onConfirm: () => undefined,
      });
    } finally {
      setCargando(false);
    }
  };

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
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.flex}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {cargando && <LoadingOverlay mensaje="Creando tu cuenta..." />}

        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Crear Cuenta</Text>
          <Text style={styles.subtitle}>Completa tus datos para registrarte en el sistema</Text>

          <View style={styles.form}>
            {/* Botón Escáner DNI */}
            <Button
              titulo="Escanear DNI"
              onPress={() => setMostrarEscaner(true)}
              style={styles.scannerBtn}
            />

            {/* Contenedor Individual y Centrado de la Foto */}
            <View style={styles.photoContainer}>
              {fotoBase64 ? (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${fotoBase64}` }}
                  style={styles.previewImage}
                />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Text style={styles.photoPlaceholderText}>Foto</Text>
                </View>
              )}

              <Button
                titulo={fotoBase64 ? 'Cambiar Foto' : 'Tomar Foto'}
                onPress={handleAbrirCamara}
                style={styles.photoBtn}
              />
              {errorFoto ? <Text style={styles.photoErrorText}>{errorFoto}</Text> : null}
            </View>

            <Input
              etiqueta="Nombre"
              placeholder="Juan"
              value={nombre}
              onChangeText={(texto) => {
                setNombre(texto);
                validarNombre(texto);
              }}
              error={errorNombre}
            />
            <Input
              etiqueta="Apellido"
              placeholder="Pérez"
              value={apellido}
              onChangeText={(texto) => {
                setApellido(texto);
                validarApellido(texto);
              }}
              error={errorApellido}
            />
            <Input
              etiqueta="DNI"
              placeholder="12345678"
              value={dni}
              onChangeText={(texto) => {
                const valor = texto.replace(/\D/g, '');
                setDni(valor);
                validarDni(valor);
                validarCuil(cuil, valor);
              }}
              keyboardType="numeric"
              maxLength={8}
              error={errorDni}
            />
            <Input
              etiqueta="CUIL"
              placeholder="20123456789"
              value={cuil}
              onChangeText={(texto) => {
                const valor = texto.replace(/\D/g, '');
                setCuil(valor);
                validarCuil(valor);
              }}
              keyboardType="numeric"
              maxLength={11}
              error={errorCuil}
            />
            <Input
              etiqueta="Correo electrónico"
              placeholder="juan.perez@ejemplo.com"
              value={email}
              onChangeText={(texto) => {
                setEmail(texto);
                validarEmail(texto);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              error={errorEmail}
            />
            <Input
              etiqueta="Contraseña"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChangeText={(texto) => {
                setPassword(texto);
                validarPassword(texto);
              }}
              secureTextEntry
              error={errorPassword}
            />
            <Input
              etiqueta="Repetir Contraseña"
              placeholder="Repite tu contraseña"
              value={confirmPassword}
              onChangeText={(texto) => {
                setConfirmPassword(texto);
                validarConfirmPassword(texto);
              }}
              secureTextEntry
              error={errorConfirmPassword}
            />

            <Button titulo="Registrarme" onPress={handleRegistro} style={styles.submitBtn} />
          </View>

          <Text style={styles.linkText} onPress={handleBackToLogin}>
            ¿Ya tienes cuenta? <Text style={styles.linkHighlight}>Inicia sesión</Text>
          </Text>
        </ScrollView>

        {/* Modal de Escaneo DNI */}
        <DniScannerModal
          visible={mostrarEscaner}
          onClose={() => setMostrarEscaner(false)}
          onScanSuccess={handleScanSuccess}
        />

        {/* Modal de Cámara para Capturar Foto */}
        <Modal
          visible={mostrarCamara}
          animationType="slide"
          onRequestClose={() => setMostrarCamara(false)}
        >
          <View style={styles.fullScreenCam}>
            {!permission?.granted ? (
              <View style={styles.camPermissionContainer}>
                <Text style={styles.camPermissionText}>
                  Se requiere permiso de cámara para tomar tu foto personal.
                </Text>
                <Button titulo="Conceder Permiso" onPress={requestPermission} />
                <Button
                  titulo="Cancelar"
                  onPress={() => setMostrarCamara(false)}
                  style={{ backgroundColor: '#52261E', marginTop: 10 }}
                />
              </View>
            ) : (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="front"
                ref={(ref) => setCamaraRef(ref)}
              >
                <View style={styles.camOverlay}>
                  <TouchableOpacity
                    style={styles.camCloseBtn}
                    onPress={() => setMostrarCamara(false)}
                  >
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
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContainer: {
    padding: 24,
    paddingBottom: 40,
  },
  title: {
    color: '#FFF7ED',
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 4 },
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 20,
  },
  subtitle: {
    color: '#FFD6C9',
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 4 },
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    marginTop: 6,
  },
  form: {
    gap: 14,
    width: '100%',
  },
  scannerBtn: {
    backgroundColor: '#D95D39',
    marginBottom: 4,
  },
  photoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(70, 0, 0, 0.35)',
    borderColor: '#D95D39',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 16,
    gap: 12,
    width: '100%',
  },
  previewImage: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: '#F4A261',
    backgroundColor: '#814c44',
    resizeMode: 'cover',
  },
  photoPlaceholder: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(217, 93, 57, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholderText: {
    color: '#FFD6C9',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  photoBtn: {
    minHeight: 44,
    width: '100%',
  },
  photoErrorText: {
    color: '#FF4D4D',
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  submitBtn: {
    marginTop: 10,
  },
  linkText: {
    color: '#FFD6C9',
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
  },
  linkHighlight: {
    color: '#F4A261',
    fontWeight: '700',
  },
  fullScreenCam: {
    flex: 1,
    backgroundColor: '#000',
  },
  camPermissionContainer: {
    flex: 1,
    backgroundColor: '#460000',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 16,
  },
  camPermissionText: {
    color: '#FFF7ED',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 22,
  },
  camOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 50,
    paddingHorizontal: 20,
  },
  camCloseBtn: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  camBtnText: {
    color: '#FFF7ED',
    fontSize: 15,
    fontWeight: '700',
  },
  captureBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#FFF7ED',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    marginBottom: 20,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
  captureInnerCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#D95D39',
  },
});