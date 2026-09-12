import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Image, Pressable, useWindowDimensions, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { LinearGradient } from 'expo-linear-gradient';
import QRCode from 'react-native-qrcode-svg';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/context/AuthContext';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { withLoading } from '@/services/loadingHelper';
import { modalService } from '@/services/modal';

type Mesa = {
    id: string;
    numero: number;
    comensales: number;
    tipo: string;
    disponibilidad: 'libre' | 'ocupada';
    foto_url: string | null;
};

function MiniaturaMesa({ fotoUrl }: { fotoUrl: string | null }) {
    const [imagenFallida, setImagenFallida] = useState(false);

    if (!fotoUrl || imagenFallida) {
        return (
            <View style={styles.thumbnailPlaceholder}>
                <Ionicons name="image-outline" size={42} color="#885A46" />
                <Text style={styles.thumbnailPlaceholderText}>
                    {fotoUrl ? 'No se pudo cargar la foto' : 'Sin foto'}
                </Text>
            </View>
        );
    }

    return (
        <Image
            source={{ uri: fotoUrl }}
            style={styles.mesaThumbnail}
            resizeMode="cover"
            onError={(evento) => {
                console.error('No se pudo cargar la foto de la mesa:', fotoUrl, evento.nativeEvent.error);
                setImagenFallida(true);
            }}
        />
    );
}

const TIPOS_MESA = [
    { valor: 'estandar', etiqueta: 'Estándar' },
    { valor: 'vip', etiqueta: 'VIP' },
    { valor: 'movilidad_reducida', etiqueta: 'Movilidad reducida' },
] as const;

const MAXIMO_NUMERO_MESA = 50;
const MAXIMO_COMENSALES = 12;

type SupabaseError = {
    code?: string;
    message?: string;
};

function mensajeDeError(error: unknown, contexto: 'carga' | 'creacion' | 'actualizacion' = 'creacion') {
    const errorSupabase = (error ?? {}) as SupabaseError;
    const mensajeTecnico = error instanceof Error ? error.message : errorSupabase.message;

    if (errorSupabase.code === '23505' || mensajeTecnico?.includes('mesas_numero_key')) {
        return 'Ya existe una mesa con ese número. Elegí otro número.';
    }

    if (errorSupabase.code === '23514') {
        return 'Los datos ingresados no cumplen las reglas de la mesa. Revisá el tipo y la disponibilidad.';
    }

    if (errorSupabase.code === '42501' || mensajeTecnico?.toLowerCase().includes('row-level security')) {
        return 'No tenés permisos para realizar esta operación. Verificá las políticas de Supabase.';
    }

    if (mensajeTecnico?.toLowerCase().includes('bucket') || mensajeTecnico?.toLowerCase().includes('storage')) {
        return 'No se pudo guardar la imagen. Verificá el bucket MesasBucket y sus políticas.';
    }

    if (contexto === 'carga') {
        return 'No se pudieron cargar las mesas. Revisá la conexión e intentá nuevamente.';
    }

    if (contexto === 'actualizacion') {
        return 'No se pudo actualizar la disponibilidad de la mesa.';
    }

    return 'No se pudo registrar la mesa. Revisá los datos e intentá nuevamente.';
}

function mostrarError(titulo: string, mensaje: string) {
    modalService.show({
        title: titulo,
        message: mensaje,
        confirmText: 'Aceptar',
        showCancel: false,
        onConfirm: () => undefined,
    });
}

export default function GestionMesasScreen() {
    const { usuario } = useAuth();
    const { width: anchoVentana } = useWindowDimensions();
    const anchoTarjeta = Math.max(anchoVentana - 44, 260);
    const separacionCarrusel = 12;

    const [numero, setNumero] = useState('');
    const [comensales, setComensales] = useState('');
    const [tipo, setTipo] = useState('estandar'); // Opciones exactas de tu CHECK SQL
    const [fotoUri, setFotoUri] = useState<string | null>(null);
    const [mesaQrSeleccionada, setMesaQrSeleccionada] = useState<number | null>(null);
    const [mesas, setMesas] = useState<Mesa[]>([]);
    const [errores, setErrores] = useState<{ numero?: string; comensales?: string; foto?: string }>({});

    const cargarMesas = useCallback(async (): Promise<Mesa[] | null> => {
        const { data, error } = await supabase
            .from('mesas')
            .select('id, numero, comensales, tipo, disponibilidad, foto_url')
            .order('numero', { ascending: true });

        if (error) {
            mostrarError('No se pudieron cargar las mesas', mensajeDeError(error, 'carga'));
            return null;
        }

        return (data ?? []) as Mesa[];
    }, []);

    useEffect(() => {
        let componenteActivo = true;

        void cargarMesas().then((mesasCargadas) => {
            if (componenteActivo && mesasCargadas) {
                setMesas(mesasCargadas);
            }
        });

        return () => {
            componenteActivo = false;
        };
    }, [cargarMesas]);

    // Verificación estricta de perfil (dueño o supervisor)
    if (usuario?.perfil !== 'dueño' && usuario?.perfil !== 'supervisor') {
        return (
            <View style={styles.container}>
                <Text style={styles.accessDeniedText}>Acceso denegado.</Text>
            </View>
        );
    }

    const tomarFoto = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            modalService.show({
                title: 'Permiso denegado',
                message: 'Se requiere acceso a la cámara para fotografiar la mesa.',
                confirmText: 'Aceptar',
                showCancel: false,
                onConfirm: () => undefined,
            });
            return;
        }

        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.5, // Comprimir un poco para no saturar el storage
        });

        if (!result.canceled) {
            setFotoUri(result.assets[0].uri);
        }
    };

    const subirFotoStorage = async (uri: string): Promise<string> => {
        const archivo = new File(uri);
        const contenido = await archivo.arrayBuffer();
        const fileExt = uri.split('.').pop();
        const fileName = `mesa_${Date.now()}.${fileExt}`;
        const filePath = `mesas/${fileName}`;
        const contentType = fileExt?.toLowerCase() === 'png' ? 'image/png' : 'image/jpeg';

        const { error } = await supabase.storage
            .from('MesasBucket')
            .upload(filePath, contenido, { contentType, upsert: false });

        if (error) {
            throw new Error(`Storage: ${error.message}`);
        }

        const { data: publicUrlData } = supabase.storage
            .from('MesasBucket')
            .getPublicUrl(filePath);

        return publicUrlData.publicUrl;
    };

    const handleCrearMesa = async () => {
        const nuevosErrores: { numero?: string; comensales?: string; foto?: string } = {};
        const numeroLimpio = numero.trim();
        const comensalesLimpio = comensales.trim();
        const numeroInt = Number(numeroLimpio);
        const comensalesInt = Number(comensalesLimpio);

        if (!/^\d+$/.test(numeroLimpio)) {
            nuevosErrores.numero = 'El número de mesa debe contener solo números.';
        } else if (numeroInt < 1 || numeroInt > MAXIMO_NUMERO_MESA) {
            nuevosErrores.numero = `El número de mesa debe estar entre 1 y ${MAXIMO_NUMERO_MESA}.`;
        }

        if (!/^\d+$/.test(comensalesLimpio)) {
            nuevosErrores.comensales = 'La cantidad debe contener solo números.';
        } else if (comensalesInt < 1 || comensalesInt > MAXIMO_COMENSALES) {
            nuevosErrores.comensales = `La cantidad de comensales debe estar entre 1 y ${MAXIMO_COMENSALES}.`;
        }

        if (!fotoUri) {
            nuevosErrores.foto = 'La foto de la mesa es obligatoria.';
        }

        if (!TIPOS_MESA.some((opcion) => opcion.valor === tipo)) {
            mostrarError('Tipo de mesa inválido', 'Seleccioná un tipo de mesa válido.');
            return;
        }

        setErrores(nuevosErrores);

        if (Object.keys(nuevosErrores).length > 0) {
            mostrarError('Campos incompletos', 'Revisá los campos marcados y completá la información requerida.');
            return;
        }

        if (fotoUri === null) {
            return;
        }

        const fotoUriConfirmada: string = fotoUri;

        try {
            const { data: mesaExistente, error: consultaError } = await supabase
                .from('mesas')
                .select('id')
                .eq('numero', numeroInt)
                .maybeSingle();

            if (consultaError) {
                throw consultaError;
            }

            if (mesaExistente) {
                setErrores({ numero: 'Este número de mesa ya está registrado.' });
                mostrarError('Número duplicado', 'Ya existe una mesa con ese número. Elegí otro número.');
                return;
            }

            await withLoading('CREANDO MESA', async () => {
                // 1. Subir la imagen y obtener la URL pública
                const foto_url = await subirFotoStorage(fotoUriConfirmada);

                // 2. Insertar en base de datos usando tu esquema exacto
                const { error } = await supabase.from('mesas').insert({
                    numero: numeroInt,
                    comensales: comensalesInt,
                    tipo: tipo,
                    foto_url: foto_url,
                    disponibilidad: 'libre',
                    // 'disponibilidad' y 'created_at' toman el DEFAULT de SQL
                });

                if (error) throw error;

                // 3. Actualizar el listado; el QR se abre desde su tarjeta.
                setErrores({});
                const mesasActualizadas = await cargarMesas();
                if (mesasActualizadas) {
                    setMesas(mesasActualizadas);
                }

                modalService.show({
                    title: 'Mesa Creada',
                    message: 'La mesa se registró exitosamente.',
                    confirmText: 'Aceptar',
                    showCancel: false,
                    onConfirm: () => {
                        // Limpiar el formulario
                        setNumero('');
                        setComensales('');
                        setFotoUri(null);
                    },
                });
            });
        } catch (err: unknown) {
            console.error('Error completo creando mesa:', err);
            mostrarError('No se pudo crear la mesa', mensajeDeError(err));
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
            const mesasActualizadas = await cargarMesas();
            if (mesasActualizadas) {
                setMesas(mesasActualizadas);
            }
        }).catch((error: unknown) => {
            console.error('Error actualizando mesa:', error);
            mostrarError('No se pudo actualizar la mesa', mensajeDeError(error, 'actualizacion'));
        });
    };

    return (
        <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
                <View style={styles.logoIcon}>
                    <Ionicons name="grid-outline" size={25} color="#D95D39" />
                </View>
                <View style={styles.titleContainer}>
                    <Text style={styles.title}>Gestión de mesas</Text>
                    <Text style={styles.subtitle}>Alta, disponibilidad y códigos QR</Text>
                </View>
            </View>

            <View style={styles.formCard}>
                <Text style={styles.sectionTitle}>NUEVA MESA</Text>

                <Input
                    etiqueta="Número de mesa"
                    value={numero}
                    onChangeText={(valor) => { setNumero(valor.replace(/\D/g, '').slice(0, 2)); setErrores((actuales) => ({ ...actuales, numero: undefined })); }}
                    keyboardType="numeric"
                    maxLength={2}
                />
                {errores.numero && <Text style={styles.errorText}>{errores.numero}</Text>}

                <Input
                    etiqueta="Cantidad de comensales"
                    value={comensales}
                    onChangeText={(valor) => { setComensales(valor.replace(/\D/g, '').slice(0, 2)); setErrores((actuales) => ({ ...actuales, comensales: undefined })); }}
                    keyboardType="numeric"
                    maxLength={2}
                />
                {errores.comensales && <Text style={styles.errorText}>{errores.comensales}</Text>}

                <Text style={styles.label}>Tipo de mesa</Text>
                <View style={styles.typeRow}>
                    {TIPOS_MESA.map((opcion) => (
                        <Pressable
                            key={opcion.valor}
                            style={[styles.typeChip, tipo === opcion.valor && styles.typeChipActive]}
                            onPress={() => setTipo(opcion.valor)}
                        >
                            <Text style={[styles.typeChipText, tipo === opcion.valor && styles.typeChipTextActive]}>{opcion.etiqueta}</Text>
                        </Pressable>
                    ))}
                </View>

                <Text style={styles.label}>Foto de la mesa</Text>
                <Pressable style={[styles.photoBox, errores.foto && styles.photoBoxError]} onPress={tomarFoto}>
                    {fotoUri ? (
                        <Image source={{ uri: fotoUri }} style={styles.photoPreview} />
                    ) : (
                        <View style={styles.photoPlaceholder}>
                            <Ionicons name="camera-outline" size={38} color="#885A46" />
                            <Text style={styles.photoText}>Tocar para tomar una foto</Text>
                        </View>
                    )}
                </Pressable>
                {errores.foto && <Text style={styles.errorText}>{errores.foto}</Text>}

                <Button titulo="Dar de alta mesa" onPress={handleCrearMesa} style={styles.spacing} />
            </View>

            <Text style={styles.listTitle}>MESAS REGISTRADAS ({mesas.length})</Text>
            {mesas.length === 0 ? (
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
                            <Pressable style={[styles.statusButton, item.disponibilidad === 'ocupada' && styles.statusButtonOccupied]} onPress={() => alternarDisponibilidad(item)}>
                                <Text style={styles.statusButtonText}>{item.disponibilidad === 'libre' ? 'VACÍA' : 'OCUPADA'}</Text>
                            </Pressable>
                        </View>
                        <View style={styles.thumbnailFrame}>
                            <MiniaturaMesa fotoUrl={item.foto_url} />
                        </View>
                        <Text style={styles.mesaText}>{item.comensales} comensales · {item.tipo}</Text>
                        <Pressable style={styles.mesaQr} onPress={() => setMesaQrSeleccionada(item.numero)}>
                            <QRCode value={`mesa:${item.numero}`} size={76} />
                            <Text style={styles.qrCaption}>Tocar para ampliar</Text>
                        </Pressable>
                    </View>
                    ))}
                </ScrollView>
            )}

            <Modal
                visible={mesaQrSeleccionada !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setMesaQrSeleccionada(null)}
            >
                <View style={styles.qrModalOverlay}>
                    <View style={styles.qrModalCard}>
                        <Text style={styles.qrModalTitle}>QR de la mesa {mesaQrSeleccionada}</Text>
                        {mesaQrSeleccionada !== null && (
                            <QRCode value={`mesa:${mesaQrSeleccionada}`} size={250} />
                        )}
                        <Text style={styles.qrModalHint}>Este código identifica la mesa seleccionada.</Text>
                        <Pressable style={styles.qrCloseButton} onPress={() => setMesaQrSeleccionada(null)}>
                            <Text style={styles.qrCloseButtonText}>Cerrar</Text>
                        </Pressable>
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
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, marginTop: 40 },
    logoIcon: { backgroundColor: '#3A160F', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#D37340' },
    titleContainer: { marginLeft: 15 },
    title: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
    subtitle: { color: '#E0C9B8', fontSize: 13 },
    formCard: { backgroundColor: '#120503', borderRadius: 16, padding: 18, marginBottom: 25, borderWidth: 1, borderColor: '#3A160F' },
    sectionTitle: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 15 },
    accessDeniedText: { color: '#FFF7ED', fontSize: 18, textAlign: 'center', marginTop: 40 },
    errorText: { color: '#FF5252', fontSize: 11, marginTop: 4 },
    label: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 7, marginTop: 10 },
    spacing: { marginTop: 16 },
    typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    typeChip: { backgroundColor: '#1A0805', borderWidth: 1, borderColor: '#3A160F', borderRadius: 8, paddingVertical: 9, paddingHorizontal: 10 },
    typeChipActive: { backgroundColor: '#E59E55', borderColor: '#E59E55' },
    typeChipText: { color: '#B38A76', fontSize: 11, fontWeight: 'bold' },
    typeChipTextActive: { color: '#000' },
    photoBox: { height: 170, backgroundColor: '#1A0805', borderWidth: 1.5, borderColor: '#3A160F', borderStyle: 'dashed', borderRadius: 10, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
    photoBoxError: { borderColor: '#FF5252' },
    photoPreview: { width: '100%', height: '100%', resizeMode: 'cover' },
    photoPlaceholder: { alignItems: 'center' },
    photoText: { color: '#885A46', fontSize: 12, marginTop: 7 },
    listTitle: { color: '#B38A76', fontSize: 11, fontWeight: 'bold', marginBottom: 15 },
    carouselContent: { paddingHorizontal: 2, paddingBottom: 8 },
    mesaCard: { minHeight: 405, backgroundColor: '#120503', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#3A160F' },
    mesaHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
    thumbnailFrame: { width: '100%', height: 190, borderRadius: 8, overflow: 'hidden', backgroundColor: '#1A0805', marginBottom: 12 },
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
    qrModalHint: { color: '#5A1F15', fontSize: 13, textAlign: 'center', marginTop: 16, marginBottom: 20 },
    qrCloseButton: { backgroundColor: '#D95D39', borderRadius: 8, minHeight: 46, width: '100%', justifyContent: 'center', alignItems: 'center' },
    qrCloseButtonText: { color: '#FFF7ED', fontSize: 15, fontWeight: '700' },
});