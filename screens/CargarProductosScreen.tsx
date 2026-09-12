import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Image, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { withLoading } from '@/services/loadingHelper';

type TipoNotificacion = 'exito' | 'error';
type ErroresFormulario = Partial<Record<'nombre' | 'descripcion' | 'tiempo' | 'precio' | 'fotos', string>>;
const BUCKET_FOTOS_PRODUCTOS = 'product-images';

async function subirFoto(uri: string, tipoProducto: string, indice: number): Promise<string> {
  const respuesta = await fetch(uri);
  const archivo = await respuesta.blob();
  const extension = uri.split('.').pop()?.split('?')[0] || 'jpg';
  const ruta = `${tipoProducto}/${Date.now()}-${indice}.${extension}`;

  const { error } = await supabase.storage
    .from(BUCKET_FOTOS_PRODUCTOS)
    .upload(ruta, archivo, {
      contentType: archivo.type || 'image/jpeg',
      upsert: false,
    });

  if (error) throw error;

  const { data } = supabase.storage
    .from(BUCKET_FOTOS_PRODUCTOS)
    .getPublicUrl(ruta);

  return data.publicUrl;
}

export default function CargaProductosScreen() {
  const navigation = useNavigation();
  const { usuario } = useAuth();
  const esCantinero = usuario?.perfil?.toLowerCase() === 'cantinero';
  const tipoProducto = esCantinero ? 'bebida' : 'comida';
  const nombreProducto = esCantinero ? 'bebida' : 'plato';
  const [fotoActiva, setFotoActiva] = useState(0);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tiempo, setTiempo] = useState('');
  const [precio, setPrecio] = useState('');

  const [fotos, setFotos] = useState<(string | null)[]>([null, null, null]);
  const [errors, setErrors] = useState<ErroresFormulario>({});

  const [modalNotiVisible, setModalNotiVisible] = useState(false);
  const [modalNotiInfo, setModalNotiInfo] = useState<{ titulo: string; mensaje: string; tipo: TipoNotificacion }>({ titulo: '', mensaje: '', tipo: 'exito' });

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
      result = await ImagePicker.launchImageLibraryAsync({ 
        allowsEditing: true, 
        quality: 0.8 
      });
    } else {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        mostrarMensaje('Permiso denegado', 'Se requiere acceso a la cámara.', 'error');
        return;
      }
      result = await ImagePicker.launchCameraAsync({ 
        allowsEditing: false, 
        quality: 0.8 
      });
    }

    if (!result.canceled && result.assets && result.assets[0].uri) {
      const nuevasFotos = [...fotos];
      nuevasFotos[fotoActiva] = result.assets[0].uri;
      setFotos(nuevasFotos);
      setErrors(prev => ({ ...prev, fotos: '' }));
    }
  };

  const validarYAgregar = async () => {
    const nuevosErrores: ErroresFormulario = {};
    const tiempoNumero = Number(tiempo);
    const precioNumero = Number(precio);

    if (!nombre.trim()) nuevosErrores.nombre = 'Obligatorio';
    if (!descripcion.trim()) nuevosErrores.descripcion = 'Obligatorio';
    if (!tiempo.trim() || !Number.isInteger(tiempoNumero) || tiempoNumero <= 0) nuevosErrores.tiempo = 'Inválido';
    if (!precio.trim() || !Number.isFinite(precioNumero) || precioNumero <= 0) nuevosErrores.precio = 'Inválido';
    if (fotos.some(f => f === null)) nuevosErrores.fotos = 'Debe cargar las 3 imágenes.';

    setErrors(nuevosErrores);

    if (Object.keys(nuevosErrores).length > 0) {
      if (nuevosErrores.fotos) {
        mostrarMensaje('Fotografías Faltantes', 'Es obligatorio cargar 3 fotos (navegue con las flechas del carrusel).', 'error');
      } else {
        mostrarMensaje('Campos Incompletos', 'Verifique los campos marcados en rojo.', 'error');
      }
      return;
    }

    try {
      const { data: productos, error: errorProductos } = await supabase
        .from('productos')
        .select('nombre');

      if (errorProductos) throw errorProductos;

      const nombreNormalizado = nombre.trim().toLowerCase();
      const existe = productos.some(
        producto => producto.nombre.trim().toLowerCase() === nombreNormalizado,
      );

      if (existe) {
        mostrarMensaje('Duplicado', `El producto "${nombre}" ya existe en el menú.`, 'error');
        return;
      }

      await withLoading('GUARDANDO PRODUCTO', async () => {
        const fotosSeleccionadas = fotos.filter((foto): foto is string => foto !== null);
        const fotosUrls = await Promise.all(
          fotosSeleccionadas.map((foto, indice) => subirFoto(foto, tipoProducto, indice)),
        );

        const { error } = await supabase.from('productos').insert({
          nombre: nombre.trim(),
          descripcion: descripcion.trim(),
          tiempo_elaboracion: Number(tiempo),
          precio: Number(precio),
          tipo: tipoProducto,
          fotos_urls: fotosUrls,
        });

        if (error) throw error;
      });

      mostrarMensaje('¡Agregado!', `El producto "${nombre}" fue registrado exitosamente.`, 'exito');

      setNombre('');
      setDescripcion('');
      setTiempo('');
      setPrecio('');
      setFotos([null, null, null]);
      setFotoActiva(0);
      setErrors({});
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudo guardar el producto.';
      mostrarMensaje('Error al guardar', mensaje, 'error');
    }
  };

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Volver"
          >
            <Ionicons name="arrow-back" size={22} color="#FFF" />
          </TouchableOpacity>
          <View style={styles.logoIcon}>
            <Ionicons name="restaurant-outline" size={24} color="#D95D39" />
          </View>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Carga de {esCantinero ? 'Bebidas' : 'Comidas'}</Text>
            <Text style={styles.subtitle}>{esCantinero ? 'Bebidas y fotografías' : 'Platos y fotografías'}</Text>
          </View>
        </View>

        <View style={[styles.photoSection, errors.fotos ? styles.inputErrorBorder : null]}>
          <Text style={styles.sectionLabel}>FOTOGRAFÍAS (3 IMÁGENES OBLIGATORIAS)</Text>
          
          <View style={styles.mainPhotoPlaceholder}>
            {fotos[fotoActiva] ? (
              <Image source={{ uri: fotos[fotoActiva] }} style={styles.mainImage} />
            ) : null}

            <Text style={styles.photoCounter}>{fotoActiva + 1}/3</Text>
            
            <View style={styles.photoArrows}>
              <TouchableOpacity onPress={() => setFotoActiva(Math.max(0, fotoActiva - 1))}>
                <Ionicons name="chevron-back" size={24} color="#FFF" style={styles.arrowIcon} />
              </TouchableOpacity>
              
              {!fotos[fotoActiva] ? (
                <View style={styles.centerIconPlaceholder}>
                  <Ionicons name="camera-outline" size={50} color="#555" />
                  <Text style={styles.photoHint}>Foto {fotoActiva + 1} — tocar abajo para cargar</Text>
                </View>
              ) : <View />}

              <TouchableOpacity onPress={() => setFotoActiva(Math.min(2, fotoActiva + 1))}>
                <Ionicons name="chevron-forward" size={24} color="#FFF" style={styles.arrowIcon} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.dotsContainer}>
            {[0, 1, 2].map((dot) => (
              <View key={dot} style={[styles.dot, fotoActiva === dot ? styles.dotActive : null]} />
            ))}
          </View>

          <View style={styles.thumbnailsContainer}>
            {[0, 1, 2].map((index) => (
              <TouchableOpacity 
                key={index} 
                style={[styles.thumbnail, fotoActiva === index ? styles.thumbnailActive : null]}
                onPress={() => setFotoActiva(index)}
              >
                {fotos[index] ? (
                  <Image source={{ uri: fotos[index] }} style={styles.thumbImage} />
                ) : (
                  <Ionicons name="image-outline" size={20} color="#555" />
                )}
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.mediaButtonsRow}>
            <TouchableOpacity style={styles.mediaButton} onPress={() => gestionarFoto('galeria')}>
              <Ionicons name="cloud-upload-outline" size={18} color="#FFF" />
              <Text style={styles.mediaButtonText}> Galería</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.mediaButton} onPress={() => gestionarFoto('camara')}>
              <Ionicons name="camera-outline" size={18} color="#FFF" />
              <Text style={styles.mediaButtonText}> Cámara</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputGroupCompleto}>
          <Text style={styles.label}>NOMBRE DE LA {nombreProducto.toUpperCase()}</Text>
          <TextInput 
            style={[styles.input, errors.nombre ? styles.inputErrorBorder : null]} 
            placeholder={esCantinero ? 'Ej: Fernet con Coca' : 'Ej: Risotto de hongos'} 
            placeholderTextColor="#885A46"
            value={nombre}
            onChangeText={setNombre}
          />
        </View>

        <View style={styles.inputGroupCompleto}>
          <Text style={styles.label}>DESCRIPCIÓN</Text>
          <TextInput 
            style={[styles.input, styles.textArea, errors.descripcion ? styles.inputErrorBorder : null]} 
            placeholder="Ingredientes, preparación, alérgenos..." 
            placeholderTextColor="#885A46"
            multiline={true}
            numberOfLines={4}
            value={descripcion}
            onChangeText={setDescripcion}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.inputGroup}>
              <Text style={styles.label}>TIEMPO (MINUTOS)</Text>
            <TextInput 
              style={[styles.input, errors.tiempo ? styles.inputErrorBorder : null]} 
                placeholder="25" 
              placeholderTextColor="#885A46"
              keyboardType="numeric"
              value={tiempo}
              onChangeText={setTiempo}
            />
          </View>
          <View style={styles.inputGroup}>
              <Text style={styles.label}>PRECIO</Text>
            <TextInput 
              style={[styles.input, errors.precio ? styles.inputErrorBorder : null]} 
                placeholder="4500.00" 
              placeholderTextColor="#885A46"
                keyboardType="decimal-pad"
              value={precio}
              onChangeText={setPrecio}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.submitButton} onPress={validarYAgregar}>
          <Text style={styles.submitButtonText}>+ Agregar {esCantinero ? 'bebida' : 'comida'}</Text>
        </TouchableOpacity>
        
        <Modal visible={modalNotiVisible} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.alertCard}>
              <View style={[styles.alertIconBox, modalNotiInfo.tipo === 'error' ? styles.alertIconError : styles.alertIconSuccess]}>
                <Ionicons 
                  name={modalNotiInfo.tipo === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'} 
                  size={32} 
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

      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 100 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, marginTop: 40 },
  backButton: { marginRight: 12, padding: 8, backgroundColor: '#3A160F', borderRadius: 10 },
  logoIcon: { backgroundColor: '#3A160F', padding: 12, borderRadius: 12 },
  titleContainer: { marginLeft: 15 },
  title: { color: '#FFF', fontSize: 24, fontWeight: 'bold' }, 
  subtitle: { color: '#E0C9B8', fontSize: 13 },
  
  simuladorBox: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1A0805', padding: 10, borderRadius: 10, marginBottom: 15 },
  simuladorLabel: { color: '#B38A76', fontSize: 11, fontWeight: 'bold' },
  simRow: { flexDirection: 'row', gap: 10 },
  simBtn: { paddingVertical: 4, paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#0D0402', borderWidth: 1, borderColor: '#3A160F' },
  simBtnActive: { backgroundColor: '#D95D39', borderColor: '#D95D39' },
  simBtnText: { color: '#885A46', fontSize: 11, fontWeight: 'bold' },
  simBtnTextActive: { color: '#000' },

  toggleContainer: { flexDirection: 'row', backgroundColor: '#1A0805', borderRadius: 10, padding: 4, marginBottom: 25 },
  toggleButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 12, borderRadius: 8 },
  toggleActive: { backgroundColor: '#D95D39' },
  toggleText: { color: '#888', fontWeight: 'bold', fontSize: 14 },
  toggleTextActive: { color: '#000' },

  photoSection: { backgroundColor: '#1A0805', borderRadius: 12, padding: 15, marginBottom: 25, borderWidth: 1, borderColor: '#3A160F' },
  sectionLabel: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 15 },
  
  mainPhotoPlaceholder: { height: 300, backgroundColor: '#0D0402', borderRadius: 10, justifyContent: 'center', position: 'relative', overflow: 'hidden' },
  mainImage: { width: '100%', height: '100%', position: 'absolute' },

  photoCounter: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.7)', color: '#FFF', fontSize: 12, fontWeight: 'bold', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', zIndex: 10 },
  photoArrows: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10, zIndex: 10 },
  arrowIcon: { backgroundColor: 'rgba(26, 8, 5, 0.8)', borderRadius: 20, padding: 5 },
  centerIconPlaceholder: { alignItems: 'center' },
  photoHint: { color: '#885A46', fontSize: 12, marginTop: 8 },
  
  dotsContainer: { flexDirection: 'row', justifyContent: 'center', marginVertical: 15 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#555', marginHorizontal: 4 },
  dotActive: { backgroundColor: '#D95D39', width: 16 },

  thumbnailsContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
  thumbnail: { flex: 1, height: 70, backgroundColor: '#0D0402', borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginHorizontal: 4, borderWidth: 2, borderColor: 'transparent', overflow: 'hidden' },
  thumbnailActive: { borderColor: '#D95D39' },
  thumbImage: { width: '100%', height: '100%' },

  mediaButtonsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  mediaButton: { flex: 0.48, flexDirection: 'row', backgroundColor: '#2E0C0A', padding: 12, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  mediaButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 14 },

  row: { flexDirection: 'row', justifyContent: 'space-between' },
  inputGroup: { flex: 0.48 },
  inputGroupCompleto: { marginBottom: 5 },
  label: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 8, marginTop: 10 },
  input: { backgroundColor: '#1A0805', color: '#FFF', padding: 15, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#2E0C0A' },
  textArea: { height: 100, textAlignVertical: 'top' },
  inputErrorBorder: { borderColor: '#FF5252', borderWidth: 1 },
  
  submitButton: { backgroundColor: '#D95D39', padding: 18, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 15 },
  submitButtonText: { color: '#000', fontSize: 16, fontWeight: 'bold' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  alertCard: { backgroundColor: '#160806', width: '100%', maxWidth: 340, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#3A160F' },
  alertIconBox: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  alertIconSuccess: { backgroundColor: '#162E1F' },
  alertIconError: { backgroundColor: '#331515' },
  alertTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  alertMessage: { color: '#E0C9B8', fontSize: 13, textAlign: 'center', lineHeight: 18, marginBottom: 20 },
  alertButton: { backgroundColor: '#E59E55', width: '100%', padding: 14, borderRadius: 8, alignItems: 'center' },
  alertButtonText: { color: '#000', fontWeight: 'bold', fontSize: 14 }
});