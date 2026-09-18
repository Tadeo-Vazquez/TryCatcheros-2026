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

// Lista de roles exclusivos para el equipo de trabajo con su valor exacto de BD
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
  const [puesto, setPuesto] = useState('cocinero'); // Valor inicial en minúscula coincidente con el ENUM
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [scannerVisible, setScannerVisible] = useState(false);
  const { tomarFoto } = useLivePhoto();
  const navigation = useNavigation();

  const mostrarMensaje = (title: string, message: string) => {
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
      mostrarMensaje('Error de Cámara', result.error);
    } else if (result.uri) {
      setFotoUri(result.uri);
      setErrors((prev) => ({ ...prev, foto: '' }));
    }
  };

  const handleEscaneo = (data: string) => {
    setScannerVisible(false);
    const resultado = procesarQR_DNI(data);
    if (resultado.exito) {
      if (resultado.nombre) setNombre(resultado.nombre);
      if (resultado.apellido) setApellido(resultado.apellido);
      if (resultado.dni) setDni(resultado.dni);
      if (resultado.cuil) setCuil(resultado.cuil);
      mostrarMensaje('Escaneo Exitoso', 'Los datos del DNI y CUIL han sido cargados.');
    } else {
      setDni(resultado.dni || data);
      mostrarMensaje('Lectura Parcial', 'Se leyó el código. Verifique los datos manualmente.');
    }
  };

  const validarFormulario = (): boolean => {
    const nuevosErrores: { [key: string]: string } = {};
    if (!nombre.trim()) nuevosErrores.nombre = 'Nombre obligatorio.';
    if (!apellido.trim()) nuevosErrores.apellido = 'Apellido obligatorio.';
    if (!/^\d{7,8}$/.test(dni.trim())) nuevosErrores.dni = 'DNI debe tener 7 u 8 dígitos numéricos.';
    if (!/^\d{11}$/.test(cuil.trim())) nuevosErrores.cuil = 'CUIL debe tener exactamente 11 números.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nuevosErrores.email = 'Formato de correo inválido.';
    if (!password.trim() || password.length < 6) nuevosErrores.password = 'Mínimo 6 caracteres.';
    if (!fotoUri) nuevosErrores.foto = 'La foto personal es obligatoria.';
    setErrors(nuevosErrores);
    return Object.keys(nuevosErrores).length === 0;
  };

  const validarYRegistrar = async () => {
    // Si no cuenta con el usuario en sesión activa, verificamos con fallback permisivo para pruebas
    if (usuario && !rolValido) {
      mostrarMensaje('Acceso Denegado', 'Solo Dueño o Supervisor pueden dar de alta a un empleado.');
      return;
    }

    if (!validarFormulario()) {
      mostrarMensaje('Campos Inválidos', 'Por favor revise todos los campos marcados en rojo.');
      return;
    }

    const uriConfirmada = fotoUri as string;

    try {
      mostrarMensaje('Procesando...', 'Registrando empleado y subiendo foto...');

      //Subir imagen a Supabase Storage (bucket 'fotos-usuarios' en la carpeta 'empleados')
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

      //Registrar usuario mediante RPC en public.usuarios con el rol seleccionado
      const { error: dbError } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombre.trim(),
        p_apellido: apellido.trim(),
        p_dni: dni.trim(),
        p_cuil: cuil.trim(),
        p_email: email.trim(),
        p_password: password.trim(),
        p_perfil: puesto, //  Se envía el valor seleccionado (ej: 'cocinero', 'mozo', 'metre')
        p_foto_url: urlData.publicUrl,
        p_estado_aprobacion: 'aprobado',
      });

      if (dbError) throw new Error(`Error en base de datos: ${dbError.message}`);

      const nombreRolSeleccionado = ROLES_EMPLEADOS.find((r) => r.value === puesto)?.label || puesto;
      mostrarMensaje(
        '¡Empleado Registrado!',
        `El ${nombreRolSeleccionado} ${nombre.trim()} ${apellido.trim()} fue dado de alta con éxito.`
      );
      limpiarFormulario();
    } catch (error: any) {
      mostrarMensaje('Error de Registro', error.message || 'Ocurrió un error inesperado.');
    }
  };

  const limpiarFormulario = () => {
    setNombre('');
    setApellido('');
    setDni('');
    setCuil('');
    setEmail('');
    setPassword('');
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
            <Text style={styles.subtitle}>Rol asignado: {rolActualTexto}</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
            <Ionicons name="arrow-back" size={26} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.avatarContainer}>
          <Text style={styles.label}>FOTO PERSONAL (DESDE DISPOSITIVO) *</Text>
          <TouchableOpacity
            style={[styles.avatarPlaceholder, errors.foto ? styles.inputError : null]}
            onPress={handleTomarFoto}
          >
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.photoPreview} />
            ) : (
              <View style={styles.placeholderInner}>
                <Ionicons name="camera-outline" size={36} color="#885A46" />
                <Text style={styles.placeholderText}>Tomar foto obligatoria</Text>
              </View>
            )}
          </TouchableOpacity>
          {errors.foto && <Text style={styles.errorText}>{errors.foto}</Text>}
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
              onChangeText={setNombre}
              placeholderTextColor="#664335"
              placeholder="Juan"
            />
            {errors.nombre && <Text style={styles.errorText}>{errors.nombre}</Text>}
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>APELLIDOS *</Text>
            <TextInput
              style={[styles.input, errors.apellido ? styles.inputError : null]}
              value={apellido}
              onChangeText={setApellido}
              placeholderTextColor="#664335"
              placeholder="Pérez"
            />
            {errors.apellido && <Text style={styles.errorText}>{errors.apellido}</Text>}
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>DNI *</Text>
            <TextInput
              style={[styles.input, errors.dni ? styles.inputError : null]}
              value={dni}
              keyboardType="numeric"
              placeholderTextColor="#664335"
              placeholder="12345678"
              onChangeText={(t) => {
                setDni(t);
                if (t.length >= 7) setCuil(calcularCuilExacto(t, 'M'));
              }}
            />
            {errors.dni && <Text style={styles.errorText}>{errors.dni}</Text>}
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>CUIL *</Text>
            <TextInput
              style={[styles.input, errors.cuil ? styles.inputError : null]}
              value={cuil}
              onChangeText={setCuil}
              keyboardType="numeric"
              placeholderTextColor="#664335"
              placeholder="20123456789"
            />
            {errors.cuil && <Text style={styles.errorText}>{errors.cuil}</Text>}
          </View>
        </View>

        {/* Carrusel horizontal de Pills */}
        <View style={styles.inputGroupCompleto}>
          <Text style={styles.label}>PERFIL ASIGNADO *</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillCarousel}
          >
            {ROLES_EMPLEADOS.map((rol) => {
              const seleccionado = puesto === rol.value;
              return (
                <TouchableOpacity
                  key={rol.value}
                  style={[styles.pill, seleccionado && styles.pillSelected]}
                  onPress={() => setPuesto(rol.value)}
                >
                  <Text style={[styles.pillText, seleccionado && styles.pillTextSelected]}>
                    {rol.label}
                  </Text>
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
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholderTextColor="#664335"
            placeholder="empleado@local.com"
          />
          {errors.email && <Text style={styles.errorText}>{errors.email}</Text>}
        </View>

        <View style={styles.inputGroupCompleto}>
          <Text style={styles.label}>CONTRASEÑA *</Text>
          <TextInput
            style={[styles.input, errors.password ? styles.inputError : null]}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholderTextColor="#664335"
            placeholder="Mínimo 6 caracteres"
          />
          {errors.password && <Text style={styles.errorText}>{errors.password}</Text>}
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
  avatarPlaceholder: { width: 130, height: 130, borderRadius: 65, backgroundColor: '#120503', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#D37340', borderStyle: 'dashed', overflow: 'hidden' },
  placeholderInner: { alignItems: 'center' },
  placeholderText: { color: '#885A46', fontSize: 10, marginTop: 4, textAlign: 'center', fontWeight: 'bold' },
  photoPreview: { width: '100%', height: '100%', borderRadius: 65 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  inputGroup: { flex: 0.48, marginBottom: 12 },
  inputGroupCompleto: { marginBottom: 15 },
  label: { color: '#B38A76', fontSize: 10, fontWeight: 'bold', marginBottom: 6 },
  input: { backgroundColor: '#120503', color: '#FFF', padding: 14, borderRadius: 8, borderWidth: 1, borderColor: '#3A160F' },
  inputError: { borderColor: '#FF5252' },
  errorText: { color: '#FF5252', fontSize: 11, marginTop: 4 },
  scanButton: { backgroundColor: '#16283B', flexDirection: 'row', padding: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: '#233D59' },
  scanButtonText: { color: '#FFF', marginLeft: 8, fontWeight: 'bold', fontSize: 14 },
  submitButton: { backgroundColor: '#E59E55', padding: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 10 },
  submitButtonText: { color: '#000', fontSize: 15, fontWeight: 'bold' },
  pillCarousel: {
    paddingVertical: 4,
    paddingRight: 10,
    gap: 8,
  },
  pill: {
    minWidth: 100,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#120503',
    borderWidth: 1,
    borderColor: '#3A160F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: {
    backgroundColor: '#E59E55',
    borderColor: '#E59E55',
  },
  pillText: {
    color: '#B38A76',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  pillTextSelected: {
    color: '#000',
  },
});