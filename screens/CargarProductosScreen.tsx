import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Image, Modal, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { withLoading } from '@/services/loadingHelper';
import {
  validarNombreProducto,
  validarDescripcionProducto,
  validarTiempoProducto,
  validarPrecioProducto,
  validarFotosProducto,
} from '@/utils/validations';

type TipoNotificacion = 'exito' | 'error';
const BUCKET_FOTOS_PRODUCTOS = 'product-images';

async function subirFoto(uri: string, tipoProducto: string, indice: number): Promise<string> {
  const respuesta = await fetch(uri);
  const archivo = await respuesta.blob();
  const extension = uri.split('.').pop()?.split('?')[0] || 'jpg';
  const ruta = `${tipoProducto}/${Date.now()}-${indice}.${extension}`;

  const { error } = await supabase.storage
    .from(BUCKET_FOTOS_PRODUCTOS)
    .upload(ruta, archivo, { contentType: archivo.type || 'image/jpeg', upsert: false });

  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET_FOTOS_PRODUCTOS).getPublicUrl(ruta);
  return data.publicUrl;
}

export default function CargaProductosScreen() {
  const navigation = useNavigation();
  const { usuario } = useAuth();
  const esCantinero = usuario?.perfil?.toLowerCase() === 'cantinero';
  const tipoProducto = esCantinero ? 'bebida' : 'comida';
  const nombreProducto = esCantinero ? 'bebida' : 'plato';

  const [paso, setPaso] = useState<1 | 2>(1);
  const [fotoActiva, setFotoActiva] = useState(0);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tiempo, setTiempo] = useState('');
  const [precio, setPrecio] = useState('');
  const [fotos, setFotos] = useState<(string | null)[]>([null, null, null]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [modalNotiVisible, setModalNotiVisible] = useState(false);
  const [modalNotiInfo, setModalNotiInfo] = useState<{ titulo: string; mensaje: string; tipo: TipoNotificacion }>({
    titulo: '',
    mensaje: '',
    tipo: 'exito',
  });

  const mostrarMensaje = (titulo: string, mensaje: string, tipo: TipoNotificacion) => {
    setModalNotiInfo({ titulo, mensaje, tipo });
    setModalNotiVisible(true);
  };

  const gestionarFoto = async (modo: 'galeria' | 'camara') => {
    let result;
    if (modo === 'galeria') {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        mostrarMensaje('Permiso denegado', 'Se requiere acceso a la galería.', 'error');
        return;
      }
      result = await ImagePicker.launchImageLibraryAsync({ allowsEditing: true, quality: 0.7 });
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        mostrarMensaje('Permiso denegado', 'Se requiere acceso a la cámara.', 'error');
        return;
      }
      result = await ImagePicker.launchCameraAsync({ allowsEditing: false, quality: 0.7 });
    }

    if (!result.canceled && result.assets && result.assets[0].uri) {
      const nuevasFotos = [...fotos];
      nuevasFotos[fotoActiva] = result.assets[0].uri;
      setFotos(nuevasFotos);
      setErrors((prev) => ({ ...prev, fotos: validarFotosProducto(nuevasFotos) }));
    }
  };

  const avanzarPaso2 = () => {
    const errNombre = validarNombreProducto(nombre);
    const errDesc = validarDescripcionProducto(descripcion);
    const errFotos = validarFotosProducto(fotos);

    setErrors({ nombre: errNombre, descripcion: errDesc, fotos: errFotos });
    if (errNombre || errDesc || errFotos) {
      mostrarMensaje('Error al Registrar cliente', 'Verifique nombre, descripción y las 3 fotos obligatorias.', 'error');
      return;
    }
    setPaso(2);
  };

  const validarYAgregar = async () => {
    const errTiempo = validarTiempoProducto(tiempo);
    const errPrecio = validarPrecioProducto(precio);

    setErrors((prev) => ({ ...prev, tiempo: errTiempo, precio: errPrecio }));
    if (errTiempo || errPrecio) {
      mostrarMensaje('Valores Inválidos', 'Verifique el tiempo y precio ingresados.', 'error');
      return;
    }

    try {
      const { data: productos, error: errorProductos } = await supabase
        .from('productos')
        .select('nombre');
      if (errorProductos) throw errorProductos;

      const nombreNormalizado = nombre.trim().toLowerCase();
      const existe = productos.some((p) => p.nombre.trim().toLowerCase() === nombreNormalizado);
      if (existe) {
        mostrarMensaje('Producto Duplicado', `El producto "${nombre}" ya existe en el menú.`, 'error');
        return;
      }

      await withLoading('GUARDANDO PRODUCTO', async () => {
        const fotosSeleccionadas = fotos.filter((f): f is string => f !== null);
        const fotosUrls = await Promise.all(
          fotosSeleccionadas.map((f, i) => subirFoto(f, tipoProducto, i))
        );

        const { error } = await supabase.from('productos').insert({
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          tiempo_elaboracion: Number(tiempo.trim()),
          precio: Number(precio.trim().replace(',', '.')),
          tipo: tipoProducto,
          fotos_urls: fotosUrls,
        });

        if (error) throw error;
      });

      mostrarMensaje('¡Agregado!', `El producto "${nombre}" fue registrado con éxito.`, 'exito');
      setNombre('');
      setDescripcion('');
      setTiempo('');
      setPrecio('');
      setFotos([null, null, null]);
      setFotoActiva(0);
      setPaso(1);
      setErrors({});
    } catch (error: any) {
      mostrarMensaje('Error al guardar', error.message || 'No se pudo guardar el producto.', 'error');
    }
  };

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      <KeyboardAwareScrollView
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 60}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Carga de {esCantinero ? 'Bebidas' : 'Comidas'}</Text>
            <Text style={styles.subtitle}>Paso {paso} de 2: {paso === 1 ? 'Fotos y Datos' : 'Tiempo y Precio'}</Text>
          </View>
          <TouchableOpacity style={styles.backButton} onPress={() => (paso === 2 ? setPaso(1) : navigation.goBack())}>
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>

        {paso === 1 ? (
          <>
            <View style={[styles.photoSection, errors.fotos ? styles.inputErrorBorder : null]}>
              <View style={styles.mainPhotoPlaceholder}>
                {fotos[fotoActiva] ? (
                  <Image source={{ uri: fotos[fotoActiva] }} style={styles.mainImage} />
                ) : (
                  <View style={styles.centerIconPlaceholder}>
                    <Ionicons name="camera-outline" size={36} color="#555" />
                    <Text style={styles.photoHint}>Foto {fotoActiva + 1} de 3 obligatorias</Text>
                  </View>
                )}
                <View style={styles.photoArrows}>
                  <TouchableOpacity onPress={() => setFotoActiva(Math.max(0, fotoActiva - 1))}>
                    <Ionicons name="chevron-back" size={22} color="#FFF" style={styles.arrowIcon} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setFotoActiva(Math.min(2, fotoActiva + 1))}>
                    <Ionicons name="chevron-forward" size={22} color="#FFF" style={styles.arrowIcon} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.thumbnailsRow}>
                {[0, 1, 2].map((idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.thumbnail, fotoActiva === idx ? styles.thumbnailActive : null]}
                    onPress={() => setFotoActiva(idx)}
                  >
                    {fotos[idx] ? (
                      <Image source={{ uri: fotos[idx] }} style={styles.thumbImage} />
                    ) : (
                      <Ionicons name="image-outline" size={16} color="#777" />
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.mediaButtonsRow}>
                <TouchableOpacity style={styles.mediaButton} onPress={() => gestionarFoto('galeria')}>
                  <Ionicons name="cloud-upload-outline" size={16} color="#FFF" />
                  <Text style={styles.mediaButtonText}> Galería</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.mediaButton} onPress={() => gestionarFoto('camara')}>
                  <Ionicons name="camera-outline" size={16} color="#FFF" />
                  <Text style={styles.mediaButtonText}> Cámara</Text>
                </TouchableOpacity>
              </View>
            </View>
            {errors.fotos ? <Text style={styles.errorTextCentered}>{errors.fotos}</Text> : null}

            <View style={styles.inputGroupCompact}>
              <Text style={styles.label}>NOMBRE *</Text>
              <TextInput
                style={[styles.input, errors.nombre ? styles.inputErrorBorder : null]}
                placeholder={esCantinero ? 'Ej: Fernet con Coca' : 'Ej: Risotto de setas'}
                placeholderTextColor="#885A46"
                value={nombre}
                onChangeText={(t) => {
                  setNombre(t);
                  setErrors((prev) => ({ ...prev, nombre: validarNombreProducto(t) }));
                }}
              />
              {errors.nombre ? <Text style={styles.errorText}>{errors.nombre}</Text> : null}
            </View>

            <View style={styles.inputGroupCompact}>
              <Text style={styles.label}>DESCRIPCIÓN (INGREDIENTES Y ALÉRGENOS) *</Text>
              <TextInput
                style={[styles.input, styles.textArea, errors.descripcion ? styles.inputErrorBorder : null]}
                placeholder="Detalla ingredientes, modo de cocción o alérgenos..."
                placeholderTextColor="#885A46"
                multiline={true}
                numberOfLines={3}
                value={descripcion}
                onChangeText={(t) => {
                  setDescripcion(t);
                  setErrors((prev) => ({ ...prev, descripcion: validarDescripcionProducto(t) }));
                }}
              />
              {errors.descripcion ? <Text style={styles.errorText}>{errors.descripcion}</Text> : null}
            </View>

            <TouchableOpacity style={styles.submitButton} onPress={avanzarPaso2}>
              <Text style={styles.submitButtonText}>Continuar al Paso 2 →</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View style={styles.resumenCard}>
              <Text style={styles.resumenTitulo}>Producto en preparación:</Text>
              <Text style={styles.resumenTexto}>• {nombreProducto}: {nombre}</Text>
              <Text style={styles.resumenTexto}>• 3 fotos listas para subir</Text>
            </View>

            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>TIEMPO (MINUTOS) *</Text>
                <TextInput
                  style={[styles.input, errors.tiempo ? styles.inputErrorBorder : null]}
                  placeholder="25"
                  placeholderTextColor="#885A46"
                  keyboardType="numeric"
                  maxLength={3}
                  value={tiempo}
                  onChangeText={(t) => {
                    const val = t.replace(/\D/g, '');
                    setTiempo(val);
                    setErrors((prev) => ({ ...prev, tiempo: validarTiempoProducto(val) }));
                  }}
                />
                {errors.tiempo ? <Text style={styles.errorText}>{errors.tiempo}</Text> : null}
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>PRECIO ($ ARS) *</Text>
                <TextInput
                  style={[styles.input, errors.precio ? styles.inputErrorBorder : null]}
                  placeholder="4500"
                  placeholderTextColor="#885A46"
                  keyboardType="decimal-pad"
                  maxLength={8}
                  value={precio}
                  onChangeText={(t) => {
                    setPrecio(t);
                    setErrors((prev) => ({ ...prev, precio: validarPrecioProducto(t) }));
                  }}
                />
                {errors.precio ? <Text style={styles.errorText}>{errors.precio}</Text> : null}
              </View>
            </View>

            <TouchableOpacity style={styles.submitButton} onPress={validarYAgregar}>
              <Text style={styles.submitButtonText}>✓ Guardar {esCantinero ? 'Bebida' : 'Comida'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnVolverPaso} onPress={() => setPaso(1)}>
              <Text style={styles.btnVolverPasoText}>← Volver al Paso 1</Text>
            </TouchableOpacity>
          </>
        )}

        <Modal visible={modalNotiVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.alertCard}>
              <View style={[styles.alertIconBox, modalNotiInfo.tipo === 'error' ? styles.alertIconError : styles.alertIconSuccess]}>
                <Ionicons
                  name={modalNotiInfo.tipo === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'}
                  size={30}
                  color={modalNotiInfo.tipo === 'error' ? '#FF5252' : '#4CAF50'}
                />
              </View>
              <Text style={styles.alertTitle}>{modalNotiInfo.titulo}</Text>
              <Text style={styles.alertMessage}>{modalNotiInfo.mensaje}</Text>
              <TouchableOpacity style={styles.alertButton} onPress={() => setModalNotiVisible(false)}>
                <Text style={styles.alertButtonText}>Entendido</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </KeyboardAwareScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, marginTop: 24 },
  backButton: { marginRight: 10, padding: 6, backgroundColor: '#3A160F', borderRadius: 8 },
  titleContainer: { flex: 1 },
  title: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  subtitle: { color: '#E0C9B8', fontSize: 12 },
  photoSection: { backgroundColor: '#1A0805', borderRadius: 10, padding: 8, marginBottom: 6, borderWidth: 1, borderColor: '#3A160F' },
  mainPhotoPlaceholder: { height: 180, backgroundColor: '#0D0402', borderRadius: 8, justifyContent: 'center', overflow: 'hidden', position: 'relative' },
  mainImage: { width: '100%', height: '100%' },
  centerIconPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  photoHint: { color: '#885A46', fontSize: 11, marginTop: 4 },
  photoArrows: { position: 'absolute', left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-between' },
  arrowIcon: { backgroundColor: 'rgba(26, 8, 5, 0.8)', borderRadius: 16, padding: 4 },
  thumbnailsRow: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginVertical: 8 },
  thumbnail: { width: 50, height: 50, backgroundColor: '#0D0402', borderRadius: 6, borderWidth: 1.5, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbnailActive: { borderColor: '#D95D39' },
  thumbImage: { width: '100%', height: '100%' },
  mediaButtonsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  mediaButton: { flex: 1, flexDirection: 'row', backgroundColor: '#2E0C0A', paddingVertical: 8, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  mediaButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 13 },
  inputGroupCompact: { marginBottom: 10 },
  label: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 3 },
  input: { backgroundColor: '#1A0805', color: '#FFF', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#2E0C0A', fontSize: 14, minHeight: 44 },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  inputErrorBorder: { borderColor: '#FF5252', borderWidth: 1 },
  errorText: { color: '#FF5252', fontSize: 11, marginTop: 2 },
  errorTextCentered: { color: '#FF5252', fontSize: 11, textAlign: 'center', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  col: { flex: 1 },
  resumenCard: { backgroundColor: '#1A0805', borderRadius: 10, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#3A160F' },
  resumenTitulo: { color: '#E59E55', fontWeight: 'bold', fontSize: 14, marginBottom: 4 },
  resumenTexto: { color: '#FFF7ED', fontSize: 13, marginBottom: 2 },
  submitButton: { backgroundColor: '#D95D39', paddingVertical: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  submitButtonText: { color: '#000', fontSize: 15, fontWeight: 'bold' },
  btnVolverPaso: { alignItems: 'center', marginTop: 12 },
  btnVolverPasoText: { color: '#E0C9B8', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertCard: { backgroundColor: '#160806', width: '100%', maxWidth: 300, borderRadius: 14, padding: 18, alignItems: 'center' },
  alertIconBox: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  alertIconSuccess: { backgroundColor: '#162E1F' },
  alertIconError: { backgroundColor: '#331515' },
  alertTitle: { color: '#FFF', fontSize: 16, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  alertMessage: { color: '#E0C9B8', fontSize: 12, textAlign: 'center', marginBottom: 14 },
  alertButton: { backgroundColor: '#E59E55', width: '100%', padding: 10, borderRadius: 6, alignItems: 'center' },
  alertButtonText: { color: '#000', fontWeight: 'bold', fontSize: 13 },
});