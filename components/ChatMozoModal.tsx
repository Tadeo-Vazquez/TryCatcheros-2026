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

  // Auto-scroll al último mensaje al abrir el teclado
  useEffect(() => {
    const keyboardListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => {
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }
    );

    return () => {
      keyboardListener.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;

    //  Cargar historial existente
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

    // Suscribirse a inserciones en tiempo real de esta mesa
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
          // Obtener datos del usuario emisor del nuevo mensaje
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

  // 1. Guardar mensaje en base de datos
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
    // Si el emisor es CLIENTE -> notificar a todos los mozos
    void notificarPerfiles(['mozo'], {
      titulo: `Consulta - Mesa #${numMesa}`,
      mensaje: `${usuario.nombre || 'El cliente'} envió un mensaje: "${texto.slice(0, 50)}${texto.length > 50 ? '...' : ''}"`,
      datos: { tipo: 'consulta_mozo', mesa: String(numMesa) },
    }).catch((err) => console.warn('Error push mozo:', err));
  } else {
    // Si el emisor es MOZO -> buscar quién es el cliente asignado a esta mesa para notificarlo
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

  const formatearHora = (fechaIso: string) => {
    try {
      const d = new Date(fechaIso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoidingView}
        >
          {/* Cabecera */}
          <View style={styles.header}>
            <View style={styles.headerTitleBox}>
              <Ionicons name="chatbubbles-outline" size={22} color="#F4A261" />
              <Text style={styles.headerTitle}>Consulta al Mozo · Mesa {numMesa}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="chevron-down" size={26} color="#FFF" />
            </TouchableOpacity>
          </View>

          {/* Lista de mensajes */}
          {cargando ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#D95D39" />
              <Text style={styles.infoText}>Cargando mensajes...</Text>
            </View>
          ) : mensajes.length === 0 ? (
            <View style={styles.centerBox}>
              <Ionicons name="information-circle-outline" size={40} color="#885A46" />
              <Text style={styles.infoText}>
                No hay consultas registradas. Escribe abajo para comunicarte con el mozo.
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
                    <Text style={styles.timeText}>{formatearHora(item.creado_en)}</Text>
                  </View>
                );
              }}
            />
          )}

          {/* Barra de entrada de texto respetando el área segura inferior del teléfono */}
          <View
            style={[
              styles.inputBar,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <TextInput
              style={styles.textInput}
              placeholder="Escribe tu consulta aquí..."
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
              <Ionicons name="send" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );

};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  keyboardAvoidingView: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  container: {
    height: '80%',
    backgroundColor: '#1A0804',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: '#D95D39',
    overflow: 'hidden',
  },
  listContent: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: '#120503',
    borderTopWidth: 1,
    borderTopColor: '#3A160F',
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#2E0C0A',
    borderBottomWidth: 1,
    borderBottomColor: '#3A160F',
  },
  headerTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    color: '#FFF7ED',
    fontSize: 16,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 4,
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
  },
  bubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 12,
  },
  bubbleLeft: {
    alignSelf: 'flex-start',
    backgroundColor: '#2E0C0A',
    borderTopLeftRadius: 2,
    borderWidth: 1,
    borderColor: '#3A160F',
  },
  bubbleRight: {
    alignSelf: 'flex-end',
    backgroundColor: '#D95D39',
    borderTopRightRadius: 2,
  },
  bubbleMozo: {
    backgroundColor: '#1E3A2F',
    borderColor: '#2A5D48',
    borderWidth: 1,
  },
  senderText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#F4A261',
    marginBottom: 4,
  },
  messageText: {
    color: '#FFF7ED',
    fontSize: 14,
    lineHeight: 19,
  },
  timeText: {
    color: 'rgba(255, 247, 237, 0.65)',
    fontSize: 10,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#1A0805',
    color: '#FFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3A160F',
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxHeight: 90,
    fontSize: 14,
  },
  sendButton: {
    backgroundColor: '#D95D39',
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
});