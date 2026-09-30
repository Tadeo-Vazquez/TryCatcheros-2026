import { useEffect, useState, useRef, useCallback } from 'react';
import { notificarPerfiles, notificarUsuario } from '@/src/services/notifications';
import {
  View,
  Text,
  TextInput,
  FlatList,
  StyleSheet,
  Modal,
  Platform,
  ActivityIndicator,
  Keyboard,
  Pressable,
  type LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface MensajeChat {
  id: string;
  mesa_numero: number;
  emisor_id: string;
  mensaje: string;
  creado_en: string;
  usuario?: {
    nombre?: string;
    apellido?: string;
    perfil?: string;
  };
}

interface ChatMozoModalProps {
  visible: boolean;
  numeroMesa: string | number;
  onClose: () => void;
}

export const ChatMozoModal = ({ visible, numeroMesa, onClose }: ChatMozoModalProps) => {
  const insets = useSafeAreaInsets();
  const { usuario } = useAuth();
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [nuevoMensaje, setNuevoMensaje] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [altoBaseOverlay, setAltoBaseOverlay] = useState(0);
  const [altoActualOverlay, setAltoActualOverlay] = useState(0);

  const flatListRef = useRef<FlatList>(null);
  const numMesa = Number(numeroMesa);

  const desplazarAlFinal = useCallback((animated = true) => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated });
    }, 120);
  }, []);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Si cambia el alto disponible o el estado del teclado, aseguramos ver el último mensaje
  useEffect(() => {
    if (visible) {
      desplazarAlFinal(true);
    }
  }, [keyboardHeight, altoActualOverlay, visible, desplazarAlFinal]);

  const handleOverlayLayout = (event: LayoutChangeEvent) => {
    const nuevoAlto = event.nativeEvent.layout.height;
    setAltoActualOverlay(nuevoAlto);
    if (keyboardHeight === 0 || nuevoAlto > altoBaseOverlay) {
      setAltoBaseOverlay(nuevoAlto);
    }
  };

  // Si el sistema operativo ya achicó el contenedor nativamente (adjustResize),
  // descontamos esa reducción para no duplicar el margen en ningún dispositivo.
  const reduccionNativa =
    altoBaseOverlay > 0 && altoActualOverlay > 0
      ? Math.max(0, altoBaseOverlay - altoActualOverlay)
      : 0;

  const paddingTecladoDinamico =
    keyboardHeight > 0 ? Math.max(0, keyboardHeight - reduccionNativa) : 0;

  useEffect(() => {
    if (!visible) {
      setKeyboardHeight(0);
      return;
    }

    const cargarHistorial = async () => {
      setCargando(true);
      const { data, error } = await supabase
        .from('consultas_mozo')
        .select(`
          id,
          mesa_numero,
          emisor_id,
          mensaje,
          creado_en,
          usuario:usuarios!consultas_mozo_emisor_id_fkey(nombre, apellido, perfil)
        `)
        .eq('mesa_numero', numMesa)
        .order('creado_en', { ascending: true });

      if (!error && data) {
        setMensajes(data as any);
        desplazarAlFinal(false);
      }
      setCargando(false);
    };

    void cargarHistorial();

    const canal = supabase
      .channel(`chat_mesa_${numMesa}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'consultas_mozo',
          filter: `mesa_numero=eq.${numMesa}`,
        },
        async (payload) => {
          const { data: userData } = await supabase
            .from('usuarios')
            .select('nombre, apellido, perfil')
            .eq('id', payload.new.emisor_id)
            .maybeSingle();

          const mensajeConUsuario: MensajeChat = {
            id: payload.new.id,
            mesa_numero: payload.new.mesa_numero,
            emisor_id: payload.new.emisor_id,
            mensaje: payload.new.mensaje,
            creado_en: payload.new.creado_en,
            usuario: userData || undefined,
          };

          setMensajes((prev) => {
            if (prev.some((m) => m.id === mensajeConUsuario.id)) {
              return prev;
            }
            return [...prev, mensajeConUsuario];
          });
          desplazarAlFinal(true);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [visible, numMesa, desplazarAlFinal]);

  const handleEnviar = async () => {
    const texto = nuevoMensaje.trim();
    if (!texto || !usuario?.id || enviando) return;

    setEnviando(true);
    setNuevoMensaje('');

    const { data: insertado, error } = await supabase
      .from('consultas_mozo')
      .insert({
        mesa_numero: numMesa,
        emisor_id: usuario.id,
        mensaje: texto,
      })
      .select('id, mesa_numero, emisor_id, mensaje, creado_en')
      .single();

    setEnviando(false);

    if (error) {
      console.error('Error enviando consulta al mozo:', error.message);
      setNuevoMensaje(texto);
      return;
    }

    if (insertado) {
      const nuevoMsgLocal: MensajeChat = {
        ...insertado,
        usuario: {
          nombre: usuario.nombre,
          apellido: usuario.apellido,
          perfil: usuario.perfil,
        },
      };
      setMensajes((prev) =>
        prev.some((m) => m.id === nuevoMsgLocal.id) ? prev : [...prev, nuevoMsgLocal]
      );
      desplazarAlFinal(true);
    }

    const esMozo = usuario?.perfil?.toLowerCase() === 'mozo';
    if (!esMozo) {
      void notificarPerfiles(['mozo'], {
        titulo: `Consulta - Mesa #${numMesa}`,
        mensaje: `${usuario.nombre || 'El cliente'}: "${texto.slice(0, 50)}${texto.length > 50 ? '...' : ''}"`,
        datos: { tipo: 'consulta_mozo', mesa: String(numMesa) },
      }).catch((err) => console.warn('Error push mozo:', err));
    } else {
      try {
        const { data: esperaCliente } = await supabase
          .from('lista_espera')
          .select('cliente_id, mesa:mesas!lista_espera_mesa_id_fkey(numero)')
          .eq('estado', 'asignado')
          .filter('mesa.numero', 'eq', numMesa)
          .maybeSingle();

        if (esperaCliente?.cliente_id) {
          void notificarUsuario(esperaCliente.cliente_id, {
            titulo: `Respuesta del Mozo - Mesa #${numMesa}`,
            mensaje: `${usuario.nombre || 'El mozo'}: "${texto.slice(0, 50)}${texto.length > 50 ? '...' : ''}"`,
            datos: { tipo: 'respuesta_mozo', mesa: String(numMesa) },
          }).catch((err) => console.warn('Error push cliente:', err));
        }
      } catch (e) {
        console.warn('No se pudo identificar cliente para push:', e);
      }
    }
  };

  const formatearFechaHora = (fechaIso: string) => {
    try {
      const d = new Date(fechaIso);
      return `${d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })} - ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} hs`;
    } catch {
      return '';
    }
  };

  const paddingInferiorBarra =
    keyboardHeight > 0 ? 10 : Math.max(insets.bottom, 12);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View
        onLayout={handleOverlayLayout}
        style={[
          styles.overlay,
          {
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: paddingTecladoDinamico,
          },
        ]}
      >
        {/* Fondo táctil para cerrar el modal */}
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
        />

        {/* Tarjeta del chat */}
        <View style={[styles.sheetContainer, keyboardHeight > 0 && styles.sheetContainerKeyboard]}>
          {/* Cabecera */}
          <View style={styles.header}>
            <View style={styles.indicatorBar} />
            <View style={styles.headerTitleRow}>
              <View style={styles.headerLeft}>
                <Ionicons name="chatbubbles" size={22} color="#F4A261" />
                <Text style={styles.headerTitle}>Mesa #{numMesa} • Mozo</Text>
              </View>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  onClose();
                }}
                style={styles.closeBtn}
                hitSlop={10}
              >
                <Ionicons name="close-circle" size={28} color="#FFF7ED" />
              </Pressable>
            </View>
          </View>

          {/* Área del Historial */}
          <View style={styles.bodyWrapper}>
            {cargando ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#F4A261" />
                <Text style={styles.infoText}>Cargando mensajes...</Text>
              </View>
            ) : mensajes.length === 0 ? (
              <View style={styles.centerBox}>
                <Ionicons name="chatbox-ellipses-outline" size={46} color="#F4A261" />
                <Text style={styles.infoText}>
                  No hay mensajes todavía. Escribí abajo para consultar al mozo.
                </Text>
              </View>
            ) : (
              <FlatList
                {...({ ref: flatListRef } as any)}
                data={mensajes}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="always"
                showsVerticalScrollIndicator={false}
                onContentSizeChange={() => desplazarAlFinal(true)}
                onLayout={() => desplazarAlFinal(true)}
                renderItem={({ item }) => {
                  const esPropio = item.emisor_id === usuario?.id;
                  const esMozo = item.usuario?.perfil?.toLowerCase() === 'mozo';
                  const nombre = item.usuario?.nombre || 'Usuario';

                  return (
                    <View
                      style={[
                        styles.bubble,
                        esPropio ? styles.bubbleRight : styles.bubbleLeft,
                        !esPropio && esMozo && styles.bubbleMozo,
                      ]}
                    >
                      <Text style={styles.senderText}>
                        {esPropio ? 'Vos' : `${nombre}${esMozo ? ' (Mozo)' : ''}`}
                      </Text>
                      <Text style={styles.messageText}>{item.mensaje}</Text>
                      <Text style={styles.timeText}>{formatearFechaHora(item.creado_en)}</Text>
                    </View>
                  );
                }}
              />
            )}
          </View>

          {/* Barra de entrada de texto siempre visible arriba del teclado */}
          <View style={[styles.inputBar, { paddingBottom: paddingInferiorBarra }]}>
            <TextInput
              style={styles.textInput}
              placeholder="Escribí tu consulta aquí..."
              placeholderTextColor="#C59D89"
              value={nuevoMensaje}
              onChangeText={setNuevoMensaje}
              maxLength={250}
              returnKeyType="send"
              blurOnSubmit={false}
              onSubmitEditing={() => void handleEnviar()}
            />
            <Pressable
              style={({ pressed }) => [
                styles.sendButton,
                (!nuevoMensaje.trim() || enviando) && styles.sendButtonDisabled,
                pressed && nuevoMensaje.trim() ? styles.sendButtonPressed : null,
              ]}
              onPress={() => void handleEnviar()}
              disabled={!nuevoMensaje.trim() || enviando}
            >
              <Ionicons name="send" size={18} color="#FFF7ED" />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(18, 9, 7, 0.72)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetContainer: {
    width: '100%',
    height: '85%',
    backgroundColor: '#3A160F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 2,
    borderColor: '#D95D39',
    overflow: 'hidden',
    elevation: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
  },
  sheetContainerKeyboard: {
    height: '100%',
  },
  header: {
    backgroundColor: '#5A1F15',
    borderBottomWidth: 1.5,
    borderBottomColor: '#D95D39',
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  indicatorBar: {
    width: 44,
    height: 5,
    backgroundColor: 'rgba(255, 247, 237, 0.35)',
    borderRadius: 3,
    marginBottom: 8,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFF7ED',
    fontSize: 17,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 2,
  },
  bodyWrapper: {
    flex: 1,
    backgroundColor: '#2E0C0A',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  infoText: {
    color: '#FFF7ED',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },
  listContent: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
    paddingBottom: 32,
  },
  bubble: {
    maxWidth: '82%',
    padding: 12,
    borderRadius: 14,
  },
  bubbleLeft: {
    alignSelf: 'flex-start',
    backgroundColor: '#52261E',
    borderTopLeftRadius: 3,
    borderWidth: 1,
    borderColor: '#885A46',
  },
  bubbleRight: {
    alignSelf: 'flex-end',
    backgroundColor: '#D95D39',
    borderTopRightRadius: 3,
  },
  bubbleMozo: {
    backgroundColor: '#104F51',
    borderColor: '#F4A261',
    borderWidth: 1,
  },
  senderText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#F4A261',
    marginBottom: 4,
  },
  messageText: {
    color: '#FFF7ED',
    fontSize: 14,
    lineHeight: 20,
  },
  timeText: {
    color: '#D9F4E7',
    fontSize: 10,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: '#46120B',
    borderTopWidth: 1.5,
    borderTopColor: '#D95D39',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#2E0C0A',
    color: '#FFF7ED',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B86B5C',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 46,
    fontSize: 15,
  },
  sendButton: {
    backgroundColor: '#D95D39',
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
});