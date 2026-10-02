import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Pressable, useWindowDimensions, Modal, Platform, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
import { LinearGradient } from 'expo-linear-gradient';
import QRCode from 'react-native-qrcode-svg';
import QRCodeGenerator from 'qrcode';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { withLoading } from '@/services/loadingHelper';
import { modalService } from '@/services/modal';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../navigation/types';
import {
  validarNumeroMesa,
  validarComensalesMesa,
  validarTipoMesa,
} from '@/utils/validations';

type Mesa = {
  id: string;
  numero: number;
  comensales: number;
  tipo: string;
  disponibilidad: 'libre' | 'ocupada';
  foto_url: string | null;
  qr_imagen: string | null;
};

const TIPOS_MESA = [
  { valor: 'estandar', etiqueta: 'Estándar' },
  { valor: 'vip', etiqueta: 'VIP' },
  { valor: 'movilidad_reducida', etiqueta: 'Movilidad reducida' },
] as const;

const obtenerContenidoQrMesa = (numeroMesa: number) =>
  `trycatcheros:mesa-numero:${numeroMesa}`;

const subirQrMesa = async (numeroMesa: number): Promise<string> => {
  const contenidoQr = obtenerContenidoQrMesa(numeroMesa);
  const svg = await QRCodeGenerator.toString(contenidoQr, {
    type: 'svg',
    margin: 2,
    width: 512,
  });
  const archivoQr = new Blob([svg], { type: 'image/svg+xml' });
  const filePath = `mesas/qr_mesa_${numeroMesa}_${Date.now()}.svg`;
  const { error: uploadError } = await supabase.storage
    .from('qrMesas')
    .upload(filePath, archivoQr, {
      contentType: 'image/svg+xml',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`No se pudo subir el QR al bucket qrMesas: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from('qrMesas').getPublicUrl(filePath);
  return data.publicUrl;
};

function MiniaturaMesa({ fotoUrl }: { fotoUrl: string | null }) {
  const [imagenFallida, setImagenFallida] = useState(false);
  if (!fotoUrl || imagenFallida) {
    return (
      <View style={styles.thumbnailPlaceholder}>
        <Ionicons name="image-outline" size={42} color="#885A46" />
        <Text style={styles.thumbnailPlaceholderText}>{fotoUrl ? 'Error al cargar' : 'Sin foto'}</Text>
      </View>
    );
  }
  return (
    <Image source={{ uri: fotoUrl }} style={styles.mesaThumbnail} resizeMode="cover" onError={() => setImagenFallida(true)} />
  );
}

export default function GestionMesasScreen() {
  const { width: anchoVentana } = useWindowDimensions();
  const anchoTarjeta = Math.max(anchoVentana - 44, 260);
  const separacionCarrusel = 12;

  const [numero, setNumero] = useState('');
  const [comensales, setComensales] = useState('');
  const [tipo, setTipo] = useState('estandar');
  const [fotoUri, setFotoUri] = useState<string | null>(null);
  const [mesaQrSeleccionada, setMesaQrSeleccionada] = useState<number | null>(null);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [vista, setVista] = useState<'menu' | 'crear' | 'ver'>('menu');
  const [cargandoMesas, setCargandoMesas] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  const mostrarModal = (titulo: string, mensaje: string) => {
    modalService.show({
      title: titulo,
      message: mensaje,
      confirmText: 'Aceptar',
      showCancel: false,
    });
  };

  const cargarMesas = useCallback(async (): Promise<Mesa[] | null> => {
    const { data, error } = await supabase
      .from('mesas')
      .select('id, numero, comensales, tipo, disponibilidad, foto_url, qr_imagen')
      .order('numero', { ascending: true });
    if (error) {
      mostrarModal('Error de Carga', 'No se pudieron recuperar las mesas.');
      return null;
    }
    return (data ?? []) as Mesa[];
  }, []);

  const verMesas = async () => {
    setVista('ver');
    setCargandoMesas(true);
    const res = await cargarMesas();
    if (res) setMesas(res);
    setCargandoMesas(false);
  };

  const tomarFoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      mostrarModal('Permiso Denegado', 'Se requiere cámara para fotografiar la mesa.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [4, 3], quality: 0.5 });
    if (!result.canceled) {
      setFotoUri(result.assets[0].uri);
      setErrors((prev) => ({ ...prev, foto: '' }));
    }
  };

  const handleCrearMesa = async () => {
    console.log('[Mesas] Iniciando creación de mesa', {
      numero,
      comensales,
      tipo,
      tieneFoto: Boolean(fotoUri),
      fotoUri,
    });
    const errNumero = validarNumeroMesa(numero);
    const errComensales = validarComensalesMesa(comensales);
    const errTipo = validarTipoMesa(tipo, TIPOS_MESA.map((t) => t.valor));
    const errFoto = fotoUri ? '' : 'La foto de la mesa es obligatoria.';

    const nuevosErrores = { numero: errNumero, comensales: errComensales, tipo: errTipo, foto: errFoto };
    setErrors(nuevosErrores);

    if (Object.values(nuevosErrores).some((e) => e !== '')) {
      console.log('[Mesas] Validación rechazada', nuevosErrores);
      mostrarModal('Campos Inválidos', 'Verifique los errores marcados antes de continuar.');
      return;
    }

    const numeroInt = Number(numero.trim());
    const comensalesInt = Number(comensales.trim());

    try {
      const { data: existente } = await supabase
        .from('mesas')
        .select('id')
        .eq('numero', numeroInt)
        .maybeSingle();

      if (existente) {
        console.log('[Mesas] Número de mesa duplicado', { numero: numeroInt, id: existente.id });
        setErrors((prev) => ({ ...prev, numero: 'Este número de mesa ya está registrado.' }));
        mostrarModal('Mesa Repetida', `Ya existe una mesa con el número ${numeroInt}.`);
        return;
      }

      await withLoading('CREANDO MESA', async () => {
        console.log('[Mesas] Intentando leer foto', { fotoUri });
        const archivoFoto = new File(fotoUri!);
        const base64 = await archivoFoto.base64();
        const contenido = decode(base64);
        console.log('[Mesas] Foto leída correctamente', { bytes: contenido.byteLength });
        const filePath = `mesas/mesa_${Date.now()}.jpg`;

        console.log('[Mesas] Subiendo foto al bucket MesasBucket', { filePath });
        const { error: storageError } = await supabase.storage
          .from('MesasBucket')
          .upload(filePath, contenido, { contentType: 'image/jpeg', upsert: false });

        if (storageError) throw storageError;
        console.log('[Mesas] Foto subida correctamente', { filePath });

        const { data: urlData } = supabase.storage.from('MesasBucket').getPublicUrl(filePath);
        console.log('[Mesas] URL pública de foto generada', { fotoUrl: urlData.publicUrl });
        const qrImagen = await subirQrMesa(numeroInt);
        console.log('[Mesas] QR de mesa generado y subido', { qrImagen });

        console.log('[Mesas] Insertando mesa en la base de datos', {
          numero: numeroInt,
          comensales: comensalesInt,
          tipo,
        });
        const { error: dbError } = await supabase.from('mesas').insert({
          numero: numeroInt,
          comensales: comensalesInt,
          tipo,
          foto_url: urlData.publicUrl,
          qr_imagen: qrImagen,
          disponibilidad: 'libre',
        });

        if (dbError) throw dbError;
  console.log('[Mesas] Mesa creada correctamente', { numero: numeroInt });

        const actualizadas = await cargarMesas();
        if (actualizadas) setMesas(actualizadas);

        setNumero('');
        setComensales('');
        setFotoUri(null);
        mostrarModal('Mesa Creada', 'La mesa fue dada de alta con éxito.');
      });
    } catch (err: any) {
      console.error('[Mesas] Error durante la creación', {
        mensaje: err?.message,
        nombre: err?.name,
        codigo: err?.code,
        detalles: err?.details,
        hint: err?.hint,
        error: err,
      });
      mostrarModal('Error al Guardar', err.message || 'No se pudo crear la mesa.');
    }
  };

  const alternarDisponibilidad = async (mesa: Mesa) => {
    const nuevaDisponibilidad = mesa.disponibilidad === 'ocupada' ? 'libre' : 'ocupada';
    await withLoading('ACTUALIZANDO MESA', async () => {
      const { error } = await supabase
        .from('mesas')
        .update({ disponibilidad: nuevaDisponibilidad })
        .eq('id', mesa.id);
      if (error) throw error;
      const actualizadas = await cargarMesas();
      if (actualizadas) setMesas(actualizadas);
    }).catch(() => mostrarModal('Error', 'No se pudo actualizar la disponibilidad.'));
  };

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
          <View style={styles.logoIcon}>
            <Ionicons name="grid-outline" size={25} color="#D95D39" />
          </View>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              {vista === 'menu' ? 'Gestión de mesas' : vista === 'crear' ? 'Crear mesa' : 'Mesas registradas'}
            </Text>
              <Text style={styles.subtitle}>
                {vista === 'menu' ? 'Elegí una acción' : vista === 'crear' ? 'Alta y código QR' : 'Disponibilidad y códigos QR'}
              </Text>
          </View>
            <TouchableOpacity
              onPress={() => (vista === 'menu' ? navigation.goBack() : setVista('menu'))}
              style={{ paddingRight: 10 }}
            >
            <Ionicons name="arrow-back" size={26} color="#FFF" />
          </TouchableOpacity>
        </View>

          {vista === 'menu' ? (
            <View style={styles.menuContainer}>
              <Pressable style={styles.menuButton} onPress={() => setVista('crear')}>
                <View style={[styles.menuButtonIcon, styles.menuButtonIconCreate]}>
                  <Ionicons name="add-circle-outline" size={50} color="#F4A261" />
                </View>
                <Text style={styles.menuButtonText}>Crear mesa</Text>
                <Text style={styles.menuButtonHint}>Dar de alta una nueva mesa</Text>
                <Ionicons name="arrow-forward-circle-outline" size={24} color="#F4A261" style={styles.menuButtonArrow} />
              </Pressable>
              <Pressable style={[styles.menuButton, styles.menuButtonSecondary]} onPress={() => void verMesas()}>
                <View style={[styles.menuButtonIcon, styles.menuButtonIconView]}>
                  <Ionicons name="grid-outline" size={50} color="#E9C46A" />
                </View>
                <Text style={styles.menuButtonText}>Ver mesas</Text>
                <Text style={styles.menuButtonHint}>Consultar mesas guardadas</Text>
                <Ionicons name="arrow-forward-circle-outline" size={24} color="#E9C46A" style={styles.menuButtonArrow} />
              </Pressable>
            </View>
          ) : (
            <>
          {vista === 'crear' && (
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>NUEVA MESA</Text>
          <Input
            etiqueta="Número de mesa *"
            value={numero}
            onChangeText={(v) => {
              const val = v.replace(/\D/g, '').slice(0, 2);
              setNumero(val);
              setErrors((e) => ({ ...e, numero: validarNumeroMesa(val) }));
            }}
            keyboardType="numeric"
            maxLength={2}
            error={errors.numero}
          />

          <Input
            etiqueta="Cantidad de comensales *"
            value={comensales}
            onChangeText={(v) => {
              const val = v.replace(/\D/g, '').slice(0, 2);
              setComensales(val);
              setErrors((e) => ({ ...e, comensales: validarComensalesMesa(val) }));
            }}
            keyboardType="numeric"
            maxLength={2}
            error={errors.comensales}
          />

          <Text style={styles.label}>Tipo de mesa *</Text>
          <View style={styles.typeRow}>
            {TIPOS_MESA.map((opcion) => (
              <Pressable
                key={opcion.valor}
                style={[styles.typeChip, tipo === opcion.valor && styles.typeChipActive]}
                onPress={() => {
                  setTipo(opcion.valor);
                  setErrors((e) => ({ ...e, tipo: '' }));
                }}
              >
                <Text style={[styles.typeChipText, tipo === opcion.valor && styles.typeChipTextActive]}>
                  {opcion.etiqueta}
                </Text>
              </Pressable>
            ))}
          </View>
          {errors.tipo ? <Text style={styles.errorText}>{errors.tipo}</Text> : null}

          <Text style={styles.label}>Foto de la mesa *</Text>
          <Pressable style={[styles.photoBox, errors.foto ? styles.photoBoxError : null]} onPress={tomarFoto}>
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.photoPreview} />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="camera-outline" size={38} color="#885A46" />
                <Text style={styles.photoText}>Tocar para tomar una foto</Text>
              </View>
            )}
          </Pressable>
          {errors.foto ? <Text style={styles.errorText}>{errors.foto}</Text> : null}

          <Button titulo="Dar de alta mesa" onPress={handleCrearMesa} style={styles.spacing} />
        </View>
        )}

        {vista === 'ver' && (
          <>
        <Text style={styles.listTitle}>MESAS REGISTRADAS ({mesas.length})</Text>
        {cargandoMesas ? (
          <Text style={styles.label}>Cargando mesas desde Supabase...</Text>
        ) : mesas.length === 0 ? (
          <Text style={styles.label}>Todavía no hay mesas registradas.</Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
            snapToInterval={anchoTarjeta + separacionCarrusel}
            snapToAlignment="start"
            disableIntervalMomentum
            decelerationRate="fast"
          >
            {mesas.map((item) => (
              <View key={item.id} style={[styles.mesaCard, { width: anchoTarjeta, marginRight: separacionCarrusel }]}>
                <View style={styles.mesaHeader}>
                  <Text style={styles.mesaTitle}>Mesa #{item.numero}</Text>
                  <Pressable
                    style={[styles.statusButton, item.disponibilidad === 'ocupada' && styles.statusButtonOccupied]}
                    onPress={() => alternarDisponibilidad(item)}
                  >
                    <Text style={styles.statusButtonText}>{item.disponibilidad === 'libre' ? 'VACÍA' : 'OCUPADA'}</Text>
                  </Pressable>
                </View>
                <View style={styles.thumbnailFrame}>
                  <MiniaturaMesa fotoUrl={item.foto_url} />
                </View>
                <Text style={styles.mesaText}>{item.comensales} comensales – {item.tipo}</Text>
                <Pressable style={styles.mesaQr} onPress={() => setMesaQrSeleccionada(item.numero)}>
                  <QRCode value={obtenerContenidoQrMesa(item.numero)} size={76} />
                  <Text style={styles.qrCaption}>Tocar para ampliar</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}

        <Modal visible={mesaQrSeleccionada !== null} transparent animationType="fade" onRequestClose={() => setMesaQrSeleccionada(null)}>
          <View style={styles.qrModalOverlay}>
            <View style={styles.qrModalCard}>
              <Text style={styles.qrModalTitle}>QR de la mesa {mesaQrSeleccionada}</Text>
              {mesaQrSeleccionada !== null && (
                <QRCode value={obtenerContenidoQrMesa(mesaQrSeleccionada)} size={250} />
              )}
              <Pressable style={styles.qrCloseButton} onPress={() => setMesaQrSeleccionada(null)}>
                <Text style={styles.qrCloseButtonText}>Cerrar</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
          </>
        )}
          </>
        )}
      </KeyboardAwareScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 80 },
  menuContainer: { flex: 1, gap: 20, justifyContent: 'center', paddingVertical: 20 },
  menuButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(18,5,3,0.3)',
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 17,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 230,
    padding: 24,
  },
  menuButtonSecondary: { backgroundColor: 'rgba(18,5,3,0.3)' },
  menuButtonIcon: { alignItems: 'center', borderRadius: 14, height: 76, justifyContent: 'center', width: 76 },
  menuButtonIconCreate: { backgroundColor: 'rgba(244,162,97,0.14)' },
  menuButtonIconView: { backgroundColor: 'rgba(233,196,106,0.14)' },
  menuButtonText: { color: '#FFF7ED', fontSize: 22, fontWeight: '800', marginTop: 12 },
  menuButtonHint: { color: '#D9F4E7', fontSize: 13, marginTop: 8, textAlign: 'center' },
  menuButtonArrow: { marginTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, marginTop: 40, justifyContent: 'space-between' },
  logoIcon: { backgroundColor: '#3A160F', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#D37340' },
  titleContainer: { marginLeft: 15, flex: 1 },
  title: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
  subtitle: { color: '#E0C9B8', fontSize: 13 },
  formCard: { backgroundColor: '#120503', borderRadius: 16, padding: 18, marginBottom: 25, borderWidth: 1, borderColor: '#3A160F' },
  sectionTitle: { color: '#B38A76', fontSize: 12, fontWeight: 'bold', marginBottom: 15 },
  errorText: { color: '#FF5252', fontSize: 11, marginTop: 4 },
  label: { color: '#B38A76', fontSize: 14, fontWeight: 'bold', marginBottom: 7, marginTop: 10 },
  spacing: { marginTop: 16 },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  typeChip: { backgroundColor: '#1A0805', borderWidth: 1, borderColor: '#3A160F', borderRadius: 8, width: '33%', height: 40, justifyContent: 'center', alignItems: 'center', flexGrow: 1 },
  typeChipActive: { backgroundColor: '#E59E55', borderColor: '#E59E55' },
  typeChipText: { color: '#B38A76', fontSize: 14, fontWeight: 'bold' },
  typeChipTextActive: { color: '#000' },
  photoBox: { height: 180, backgroundColor: '#1A0805', borderWidth: 1.5, borderColor: '#3A160F', borderStyle: 'dashed', borderRadius: 10, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  photoBoxError: { borderColor: '#FF5252' },
  photoPreview: { width: '100%', height: '100%', resizeMode: 'cover' },
  photoPlaceholder: { alignItems: 'center' },
  photoText: { color: '#885A46', fontSize: 12, marginTop: 7 },
  listTitle: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 15 },
  carouselContent: { paddingHorizontal: 2, paddingBottom: 8 },
  mesaCard: { minHeight: 380, backgroundColor: '#120503', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#3A160F' },
  mesaHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  thumbnailFrame: { width: '100%', height: 170, borderRadius: 8, overflow: 'hidden', backgroundColor: '#1A0805', marginBottom: 12 },
  mesaThumbnail: { width: '100%', height: '100%' },
  thumbnailPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  thumbnailPlaceholderText: { color: '#885A46', fontSize: 11, marginTop: 4 },
  mesaTitle: { color: '#E59E55', fontSize: 19, fontWeight: 'bold' },
  mesaText: { color: '#E0C9B8', fontSize: 13, fontWeight: '600' },
  statusButton: { backgroundColor: '#4CAF50', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7 },
  statusButtonOccupied: { backgroundColor: '#D95D39' },
  statusButtonText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  mesaQr: { backgroundColor: '#FFF', borderRadius: 10, padding: 8, alignItems: 'center', marginTop: 12 },
  qrCaption: { color: '#104F51', fontSize: 10, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  qrModalOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.75)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  qrModalCard: { width: '100%', maxWidth: 360, backgroundColor: '#FFF7ED', borderRadius: 16, padding: 24, alignItems: 'center' },
  qrModalTitle: { color: '#104F51', fontSize: 20, fontWeight: '700', marginBottom: 20 },
  qrCloseButton: { backgroundColor: '#D95D39', borderRadius: 8, minHeight: 46, width: '100%', justifyContent: 'center', alignItems: 'center', marginTop: 20 },
  qrCloseButtonText: { color: '#FFF7ED', fontSize: 15, fontWeight: '700' },
});