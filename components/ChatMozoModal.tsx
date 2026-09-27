import { useEffect, useState, useRef } from 'react';
import { notificarPerfiles, notificarUsuario } from '@/src/services/notifications';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
  Pressable,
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
  const flatListRef = useRef<FlatList>(null);
  const numMesa = Number(numeroMesa);

  useEffect(() => {
    const keyboardListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => {
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 120);
      }
    );

    return () => {
      keyboardListener.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;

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
      }
      setCargando(false);
    };

    cargarHistorial();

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

          setMensajes((prev) => [...prev, mensajeConUsuario]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [visible, numMesa]);

  const handleEnviar = async () => {
    const texto = nuevoMensaje.trim();
    if (!texto || !usuario?.id) return;

    setNuevoMensaje('');

    const { error } = await supabase.from('consultas_mozo').insert({
      mesa_numero: numMesa,
      emisor_id: usuario.id,
      mensaje: texto,
    });

    if (error) {
      console.error('Error enviando consulta al mozo:', error.message);
      return;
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

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Presionar fondo para cerrar */}
        <Pressable style={styles.backdrop} onPress={onClose} />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
          style={styles.sheetContainer}
        >
          {/* Cabecera */}
          <View style={styles.header}>
            <View style={styles.indicatorBar} />
            <View style={styles.headerTitleRow}>
              <View style={styles.headerLeft}>
                <Ionicons name="chatbubbles" size={22} color="#F4A261" />
                <Text style={styles.headerTitle}>Mesa #{numMesa} · Mozo</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close-circle" size={26} color="#FFF7ED" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Área del Historial */}
          <View style={styles.bodyWrapper}>
            {cargando ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#D95D39" />
                <Text style={styles.infoText}>Cargando mensajes...</Text>
              </View>
            ) : mensajes.length === 0 ? (
              <View style={styles.centerBox}>
                <Ionicons name="chatbox-ellipses-outline" size={46} color="#885A46" />
                <Text style={styles.infoText}>
                  No hay mensajes todavía. Escribí abajo para consultar al mozo.
                </Text>
              </View>
            ) : (
              <FlatList
                ref={flatListRef}
                data={mensajes}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                renderItem={({ item }) => {
                  const esPropio = item.emisor_id === usuario?.id;
                  const esMozo = item.usuario?.perfil?.toLowerCase() === 'mozo';
                  const nombre = item.usuario?.nombre || 'Usuario';

                  return (
                    <View
                      style={[
                        styles.bubble,
                        esPropio ? styles.bubbleRight : styles.bubbleLeft,
                        esMozo && styles.bubbleMozo,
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

          {/* Barra de entrada de texto */}
          <View
            style={[
              styles.inputBar,
              { paddingBottom: Math.max(insets.bottom, 14) },
            ]}
          >
            <TextInput
              style={styles.textInput}
              placeholder="Escribí tu consulta aquí..."
              placeholderTextColor="#885A46"
              value={nuevoMensaje}
              onChangeText={setNuevoMensaje}
              multiline
              maxLength={250}
            />
            <TouchableOpacity
              style={[styles.sendButton, !nuevoMensaje.trim() && styles.sendButtonDisabled]}
              onPress={handleEnviar}
              disabled={!nuevoMensaje.trim()}
            >
              <Ionicons name="send" size={18} color="#FFF7ED" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheetContainer: {
    height: '82%',
    backgroundColor: '#1A0804',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1.5,
    borderColor: '#D95D39',
    overflow: 'hidden',
  },
  header: {
    backgroundColor: '#2E0C0A',
    borderBottomWidth: 1,
    borderBottomColor: '#3A160F',
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  indicatorBar: {
    width: 44,
    height: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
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
    backgroundColor: '#140503',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  infoText: {
    color: '#C59D89',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 20,
  },
  listContent: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  bubble: {
    maxWidth: '82%',
    padding: 12,
    borderRadius: 14,
  },
  bubbleLeft: {
    alignSelf: 'flex-start',
    backgroundColor: '#260B08',
    borderTopLeftRadius: 3,
    borderWidth: 1,
    borderColor: '#3D150F',
  },
  bubbleRight: {
    alignSelf: 'flex-end',
    backgroundColor: '#D95D39',
    borderTopRightRadius: 3,
  },
  bubbleMozo: {
    backgroundColor: '#1E3A2F',
    borderColor: '#2A5D48',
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
    color: 'rgba(255, 247, 237, 0.65)',
    fontSize: 10,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: '#1B0704',
    borderTopWidth: 1,
    borderTopColor: '#3A160F',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#100402',
    color: '#FFF7ED',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4A1D13',
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxHeight: 90,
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
  sendButtonDisabled: {
    opacity: 0.4,
  },
});