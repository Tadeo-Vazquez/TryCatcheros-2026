import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Platform, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { File } from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
import { procesarQR_DNI, calcularCuilExacto } from '../utils/dniUtils';
import { useLivePhoto } from '../hooks/useLivePhoto';
import QRScannerModal from '../components/QRScannerModal';
import { modalService } from '../services/modal';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import {
  validarNombre,
  validarApellido,
  validarDni,
  validarCuil,
  validarEmail,
  validarPassword,
  validarConfirmPassword,
  validarFoto,
  verificarDniExistente,
  verificarEmailExistente,
} from '../utils/validations';

const ROLES_EMPLEADOS = [
  { label: 'Dueño', value: 'dueño' },
  { label: 'Supervisor', value: 'supervisor' },
  { label: 'Metre', value: 'metre' },
  { label: 'Mozo', value: 'mozo' },
  { label: 'Cocinero', value: 'cocinero' },
  { label: 'Cantinero', value: 'cantinero' },
];

export default function AltaEmpleadosScreen() {
  const { usuario } = useAuth();
  const perfilActivo = usuario?.perfil?.toLowerCase() || '';
  const rolValido = perfilActivo === 'dueño' || perfilActivo === 'dueno' || perfilActivo === 'supervisor';

  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [dni, setDni] = useState('');
  const [cuil, setCuil] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [puesto, setPuesto] = useState('cocinero');
  const [fotoUri, setFotoUri] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [scannerVisible, setScannerVisible] = useState(false);
  const { tomarFoto } = useLivePhoto();
  const navigation = useNavigation();

  const mostrarModal = (title: string, message: string) => {
    modalService.show({
      title,
      message,
      showCancel: false,
      confirmText: 'Aceptar',
    });
  };

  const handleTomarFoto = async () => {
    const result = await tomarFoto();
    if (result.error && result.error !== 'Captura cancelada') {
      mostrarModal('Error de Cámara', result.error);
    } else if (result.uri) {
      setFotoUri(result.uri);
      setErrors((prev) => ({ ...prev, foto: '' }));
    }
  };

  const handleEscaneo = (data: string) => {
    setScannerVisible(false);
    const resultado = procesarQR_DNI(data);
    if (resultado.exito) {
      if (resultado.nombre) {
        setNombre(resultado.nombre);
        setErrors((e) => ({ ...e, nombre: validarNombre(resultado.nombre) }));
      }
      if (resultado.apellido) {
        setApellido(resultado.apellido);
        setErrors((e) => ({ ...e, apellido: validarApellido(resultado.apellido) }));
      }
      if (resultado.dni) {
        setDni(resultado.dni);
        setErrors((e) => ({ ...e, dni: validarDni(resultado.dni) }));
      }
      if (resultado.cuil) {
        setCuil(resultado.cuil);
        setErrors((e) => ({ ...e, cuil: validarCuil(resultado.cuil, resultado.dni, true) }));
      }
      mostrarModal('Escaneo Exitoso', 'Los datos del DNI y CUIL fueron cargados.');
    } else {
      mostrarModal('Lectura Parcial', 'Verifique los datos manualmente.');
    }
  };

  const validarFormularioReactivo = (): boolean => {
    const errNombre = validarNombre(nombre);
    const errApellido = validarApellido(apellido);
    const errDni = validarDni(dni);
    const errCuil = validarCuil(cuil, dni, true);
    const errEmail = validarEmail(email);
    const errPass = validarPassword(password);
    const errConfirm = validarConfirmPassword(password, confirmPassword);
    const errFoto = validarFoto(fotoUri);

    const nuevosErrores = {
      nombre: errNombre,
      apellido: errApellido,
      dni: errDni,
      cuil: errCuil,
      email: errEmail,
      password: errPass,
      confirmPassword: errConfirm,
      foto: errFoto,
    };

    setErrors(nuevosErrores);
    return Object.values(nuevosErrores).every((err) => err === '');
  };

  const validarYRegistrar = async () => {
    if (usuario && !rolValido) {
      mostrarModal('Acceso Denegado', 'Solo Dueño o Supervisor pueden dar de alta a un empleado.');
      return;
    }

    if (!validarFormularioReactivo()) {
      mostrarModal('Formulario Incompleto', 'Por favor revise todos los campos marcados en rojo.');
      return;
    }

    // 1. Verificación asíncrona de DNI duplicado
    const dniDuplicado = await verificarDniExistente(dni);
    if (dniDuplicado) {
      setErrors((prev) => ({ ...prev, dni: dniDuplicado }));
      mostrarModal('DNI Existente', dniDuplicado);
      return;
    }

    // 2. Verificación asíncrona de Email duplicado
    const emailDuplicado = await verificarEmailExistente(email);
    if (emailDuplicado) {
      setErrors((prev) => ({ ...prev, email: emailDuplicado }));
      mostrarModal('Correo Existente', emailDuplicado);
      return;
    }

    const uriConfirmada = fotoUri as string;
    try {
      mostrarModal('Procesando...', 'Registrando empleado y subiendo fotografía...');

      const fotoPath = `empleados/${Date.now()}_${dni.trim()}.jpg`;
      const archivoFoto = new File(uriConfirmada);
      const base64 = await archivoFoto.base64();

      const { error: storageError } = await supabase.storage
        .from('fotos-usuarios')
        .upload(fotoPath, decode(base64), {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (storageError) throw new Error(`Error al subir imagen: ${storageError.message}`);

      const { data: urlData } = supabase.storage
        .from('fotos-usuarios')
        .getPublicUrl(fotoPath);

      const { error: dbError } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombre.trim(),
        p_apellido: apellido.trim(),
        p_dni: dni.trim(),
        p_cuil: cuil.trim(),
        p_email: email.trim().toLowerCase(),
        p_password: password.trim(),
        p_perfil: puesto,
        p_foto_url: urlData.publicUrl,
        p_estado_aprobacion: 'aprobado',
      });

      if (dbError) throw new Error(`Error en base de datos: ${dbError.message}`);

      const rolNombre = ROLES_EMPLEADOS.find((r) => r.value === puesto)?.label || puesto;
      mostrarModal(
        '¡Empleado Registrado!',
        `El ${rolNombre} ${nombre.trim()} ${apellido.trim()} fue dado de alta con éxito.`
      );

      limpiarFormulario();
    } catch (error: any) {
      mostrarModal('Error de Registro', error.message || 'Ocurrió un error inesperado.');
    }
  };

  const limpiarFormulario = () => {
    setNombre('');
    setApellido('');
    setDni('');
    setCuil('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setFotoUri(null);
    setPuesto('cocinero');
    setErrors({});
  };

  const rolActualTexto = ROLES_EMPLEADOS.find((r) => r.value === puesto)?.label || 'Cocinero';

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      <KeyboardAwareScrollView
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 80}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Alta de Empleados</Text>
            <Text style={styles.subtitle}>Rol seleccionado: {rolActualTexto}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
            <Ionicons name="arrow-back" size={26} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.avatarContainer}>
          <Text style={styles.label}>FOTO PERSONAL (OBLIGATORIA) *</Text>
          <TouchableOpacity
            style={[styles.avatarPlaceholder, errors.foto ? styles.inputError : null]}
            onPress={handleTomarFoto}
          >
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.photoPreview} />
            ) : (
              <View style={styles.placeholderInner}>
                <Ionicons name="camera-outline" size={36} color="#885A46" />
                <Text style={styles.placeholderText}>Tomar foto con cámara</Text>
              </View>
            )}
          </TouchableOpacity>
          {errors.foto ? <Text style={styles.errorText}>{errors.foto}</Text> : null}
        </View>

        <TouchableOpacity style={styles.scanButton} onPress={() => setScannerVisible(true)}>
          <Ionicons name="qr-code-outline" size={20} color="#FFF" />
          <Text style={styles.scanButtonText}>Escanear código QR / DNI</Text>
        </TouchableOpacity>

        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>NOMBRES *</Text>
            <TextInput
              style={[styles.input, errors.nombre ? styles.inputError : null]}
              value={nombre}
              placeholder="Juan"
              placeholderTextColor="#664335"
              onChangeText={(t) => {
                setNombre(t);
                setErrors((prev) => ({ ...prev, nombre: validarNombre(t) }));
              }}
            />
            {errors.nombre ? <Text style={styles.errorText}>{errors.nombre}</Text> : null}
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>APELLIDOS *</Text>
            <TextInput
              style={[styles.input, errors.apellido ? styles.inputError : null]}
              value={apellido}
              placeholder="Pérez"
              placeholderTextColor="#664335"
              onChangeText={(t) => {
                setApellido(t);
                setErrors((prev) => ({ ...prev, apellido: validarApellido(t) }));
              }}
            />
            {errors.apellido ? <Text style={styles.errorText}>{errors.apellido}</Text> : null}
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>DNI *</Text>
            <TextInput
              style={[styles.input, errors.dni ? styles.inputError : null]}
              value={dni}
              keyboardType="numeric"
              maxLength={8}
              placeholder="12345678"
              placeholderTextColor="#664335"
              onChangeText={(t) => {
                const val = t.replace(/\D/g, '');
                setDni(val);
                setErrors((prev) => ({ ...prev, dni: validarDni(val) }));
                if (val.length >= 7) {
                  const cuilCalculado = calcularCuilExacto(val, 'M');
                  setCuil(cuilCalculado);
                  setErrors((prev) => ({ ...prev, cuil: validarCuil(cuilCalculado, val, true) }));
                }
              }}
            />
            {errors.dni ? <Text style={styles.errorText}>{errors.dni}</Text> : null}
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>CUIL *</Text>
            <TextInput
              style={[styles.input, errors.cuil ? styles.inputError : null]}
              value={cuil}
              keyboardType="numeric"
              maxLength={11}
              placeholder="20123456789"
              placeholderTextColor="#664335"
              onChangeText={(t) => {
                const val = t.replace(/\D/g, '');
                setCuil(val);
                setErrors((prev) => ({ ...prev, cuil: validarCuil(val, dni, true) }));
              }}
            />
            {errors.cuil ? <Text style={styles.errorText}>{errors.cuil}</Text> : null}
          </View>
        </View>

        <View style={styles.inputGroupCompleto}>
          <Text style={styles.label}>PERFIL ASIGNADO *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillCarousel}>
            {ROLES_EMPLEADOS.map((rol) => {
              const seleccionado = puesto === rol.value;
              return (
                <TouchableOpacity
                  key={rol.value}
                  style={[styles.pill, seleccionado && styles.pillSelected]}
                  onPress={() => setPuesto(rol.value)}
                >
                  <Text style={[styles.pillText, seleccionado && styles.pillTextSelected]}>{rol.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.inputGroupCompleto}>
          <Text style={styles.label}>CORREO ELECTRÓNICO *</Text>
          <TextInput
            style={[styles.input, errors.email ? styles.inputError : null]}
            value={email}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="empleado@local.com"
            placeholderTextColor="#664335"
            onChangeText={(t) => {
              setEmail(t);
              setErrors((prev) => ({ ...prev, email: validarEmail(t) }));
            }}
          />
          {errors.email ? <Text style={styles.errorText}>{errors.email}</Text> : null}
        </View>

        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>CONTRASEÑA *</Text>
            <TextInput
              style={[styles.input, errors.password ? styles.inputError : null]}
              value={password}
              secureTextEntry
              placeholder="Mínimo 6 car."
              placeholderTextColor="#664335"
              onChangeText={(t) => {
                setPassword(t);
                setErrors((prev) => ({
                  ...prev,
                  password: validarPassword(t),
                  confirmPassword: validarConfirmPassword(t, confirmPassword),
                }));
              }}
            />
            {errors.password ? <Text style={styles.errorText}>{errors.password}</Text> : null}
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>REPETIR CONTRASEÑA *</Text>
            <TextInput
              style={[styles.input, errors.confirmPassword ? styles.inputError : null]}
              value={confirmPassword}
              secureTextEntry
              placeholder="Repite clave"
              placeholderTextColor="#664335"
              onChangeText={(t) => {
                setConfirmPassword(t);
                setErrors((prev) => ({ ...prev, confirmPassword: validarConfirmPassword(password, t) }));
              }}
            />
            {errors.confirmPassword ? <Text style={styles.errorText}>{errors.confirmPassword}</Text> : null}
          </View>
        </View>

        <TouchableOpacity style={styles.submitButton} onPress={validarYRegistrar}>
          <Text style={styles.submitButtonText}>Registrar {rolActualTexto}</Text>
        </TouchableOpacity>

        <QRScannerModal visible={scannerVisible} onClose={() => setScannerVisible(false)} onScan={handleEscaneo} />
      </KeyboardAwareScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 80 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, marginTop: 40 },
  titleContainer: { flex: 1 },
  title: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
  subtitle: { color: '#E0C9B8', fontSize: 12 },
  avatarContainer: { alignItems: 'center', marginBottom: 20 },
  avatarPlaceholder: { width: 120, height: 120, borderRadius: 60, backgroundColor: '#120503', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#D37340', borderStyle: 'dashed', overflow: 'hidden' },
  placeholderInner: { alignItems: 'center' },
  placeholderText: { color: '#885A46', fontSize: 10, marginTop: 4, textAlign: 'center', fontWeight: 'bold' },
  photoPreview: { width: '100%', height: '100%', borderRadius: 60 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  inputGroup: { flex: 0.48, marginBottom: 12 },
  inputGroupCompleto: { marginBottom: 15 },
  label: { color: '#B38A76', fontSize: 10, fontWeight: 'bold', marginBottom: 6 },
  input: { backgroundColor: '#120503', color: '#FFF', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#3A160F' },
  inputError: { borderColor: '#FF5252' },
  errorText: { color: '#FF5252', fontSize: 10, marginTop: 3 },
  scanButton: { backgroundColor: '#16283B', flexDirection: 'row', padding: 14, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 18, borderWidth: 1, borderColor: '#233D59' },
  scanButtonText: { color: '#FFF', marginLeft: 8, fontWeight: 'bold', fontSize: 14 },
  submitButton: { backgroundColor: '#E59E55', padding: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  submitButtonText: { color: '#000', fontSize: 15, fontWeight: 'bold' },
  pillCarousel: { paddingVertical: 4, paddingRight: 10, gap: 8 },
  pill: { minWidth: 95, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: '#120503', borderWidth: 1, borderColor: '#3A160F', justifyContent: 'center', alignItems: 'center' },
  pillSelected: { backgroundColor: '#E59E55', borderColor: '#E59E55' },
  pillText: { color: '#B38A76', fontSize: 12, fontWeight: 'bold', textAlign: 'center' },
  pillTextSelected: { color: '#000' },
});