import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '@/lib/supabase';
import { ChatMozoModal } from '@/components/ChatMozoModal';
import { useAudioPlayer } from 'expo-audio'; //
import { useAuth } from '../lib/context/AuthContext';

type ConversacionMesa = {
  mesa_numero: number;
  ultimo_mensaje: string;
  hora: string;
  total_mensajes: number;
};

export default function ConsultasMozoScreen() {
  const navigation = useNavigation();
  const { usuario } = useAuth();
  const [mesasConConsultas, setMesasConConsultas] = useState<ConversacionMesa[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [mesaSeleccionada, setMesaSeleccionada] = useState<number | null>(null);
  const mensajePlayer = useAudioPlayer(require('../assets/sonidos/mensaje.mp3'));

  const cargarConsultas = useCallback(async () => {
    // Obtenemos los mensajes ordenados descendentemente para agrupar por mesa
    const { data, error } = await supabase
      .from('consultas_mozo')
      .select('mesa_numero, mensaje, creado_en')
      .order('creado_en', { ascending: false });

    if (error) {
      console.error('Error cargando consultas del mozo:', error);
      return;
    }

    // Agrupar por número de mesa
    const agrupado = new Map<number, ConversacionMesa>();
    (data || []).forEach((row: any) => {
      if (!agrupado.has(row.mesa_numero)) {
        agrupado.set(row.mesa_numero, {
          mesa_numero: row.mesa_numero,
          ultimo_mensaje: row.mensaje,
          hora: new Date(row.creado_en).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          total_mensajes: 1,
        });
      } else {
        const item = agrupado.get(row.mesa_numero)!;
        item.total_mensajes += 1;
      }
    });

    setMesasConConsultas(Array.from(agrupado.values()));
  }, []);

  useEffect(() => {
    void cargarConsultas().finally(() => setCargando(false));

    // Suscripción Realtime para refrescar la lista de mesas cuando entra una nueva consulta
    const canal = supabase
      .channel('consultas_global_mozo')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'consultas_mozo' },
        (payload) => {
          if (payload.new.emisor_id !== usuario?.id) {
            mensajePlayer.seekTo(0);
            mensajePlayer.play();
          }
          void cargarConsultas();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [cargarConsultas, mensajePlayer]);

  const recargar = async () => {
    setActualizando(true);
    await cargarConsultas();
    setActualizando(false);
  };

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
          <Ionicons name="arrow-back" size={26} color="#FFF7ED" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Consultas de Clientes</Text>
          <Text style={styles.subtitle}>Atención y chat por mesa</Text>
        </View>
        <TouchableOpacity onPress={recargar} disabled={actualizando}>
          <Ionicons name="reload" size={22} color={actualizando ? '#B38A76' : '#FFF7ED'} />
        </TouchableOpacity>
      </View>

      {cargando ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#F4A261" />
        </View>
      ) : mesasConConsultas.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="chatbox-ellipses-outline" size={54} color="#885A46" />
          <Text style={styles.emptyText}>No hay consultas activas por el momento.</Text>
        </View>
      ) : (
        <FlatList
          data={mesasConConsultas}
          keyExtractor={(item: ConversacionMesa) => String(item.mesa_numero)}
          refreshControl={
            <RefreshControl refreshing={actualizando} onRefresh={recargar} tintColor="#F4A261" />
          }
          contentContainerStyle={styles.listContent}
          renderItem={({ item }: { item: ConversacionMesa }) => (
            <TouchableOpacity
              style={styles.cardMesa}
              onPress={() => setMesaSeleccionada(item.mesa_numero)}
            >
              <View style={styles.badgeMesa}>
                <Text style={styles.badgeNumero}>{item.mesa_numero}</Text>
                <Text style={styles.badgeTexto}>MESA</Text>
              </View>

              <View style={styles.cardContent}>
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.mesaTitulo}>Mesa #{item.mesa_numero}</Text>
                  <Text style={styles.cardHora}>{item.hora}</Text>
                </View>
                <Text style={styles.cardMensaje} numberOfLines={2}>
                  {item.ultimo_mensaje}
                </Text>
                <Text style={styles.cardSub}>
                  {item.total_mensajes} {item.total_mensajes === 1 ? 'mensaje' : 'mensajes en total'}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={22} color="#F4A261" />
            </TouchableOpacity>
          )}
        />
      )}

      {/* Mismo modal desplegable para responder al cliente */}
      {mesaSeleccionada !== null && (
        <ChatMozoModal
          visible={mesaSeleccionada !== null}
          numeroMesa={mesaSeleccionada}
          onClose={() => setMesaSeleccionada(null)}
        />
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 18, paddingTop: 50 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, gap: 12 },
  title: { color: '#FFF7ED', fontSize: 24, fontWeight: '800' },
  subtitle: { color: '#E0C9B8', fontSize: 13 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyText: { color: '#D9F4E7', fontSize: 15, textAlign: 'center', marginTop: 12 },
  listContent: { gap: 12, paddingBottom: 24 },
  cardMesa: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18,5,3,0.45)',
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  badgeMesa: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: '#D95D39',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeNumero: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  badgeTexto: { color: '#FFF7ED', fontSize: 9, fontWeight: 'bold' },
  cardContent: { flex: 1 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  mesaTitulo: { color: '#FFF7ED', fontSize: 16, fontWeight: 'bold' },
  cardHora: { color: '#F4A261', fontSize: 12 },
  cardMensaje: { color: '#D9F4E7', fontSize: 13, lineHeight: 18 },
  cardSub: { color: '#885A46', fontSize: 11, marginTop: 4 },
});