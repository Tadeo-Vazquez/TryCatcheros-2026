import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  // RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAuth } from '../lib/context/AuthContext';
import { ChatMozoModal } from '../components/ChatMozoModal';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/types';
import { notificarPerfiles, notificarUsuario } from '../src/services/notifications';

type Pedido = {
  id: string;
  mesa_id: string;
  cliente_id: string;
  estado: string;
  subtotal: number | string;
  total_final: number | string;
  created_at: string;
  mesa?: { numero: number } | null;
  items_pedido?: ItemPedido[];
};

type ItemPedido = {
  id: string;
  cantidad: number;
  precio_unitario: number | string;
  sector: string;
  estado: string
  producto?: { nombre: string } | null;
};

const formatearPrecio = (importe: number | string) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(Number(importe));

const etiquetaEstado: Record<string, string> = {
  solicitado: 'Esperando confirmación del mozo',
  rechazado: 'Necesita cambios',
  confirmado: 'Confirmado y enviado a los sectores',
  en_preparacion: 'En preparación',
  listo_para_entregar: 'Listo para entregar',
  entregado: 'Entregado en mesa',
  recibido:'Consumiendo'
  // listo: 'Listo para servir',
};

export default function PedidosScreen() {
  const { usuario } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const perfil = usuario?.perfil?.trim().toLowerCase() ?? '';
  const esMozo = perfil === 'mozo';
  const sectorPersonal = perfil === 'cantinero' ? 'bar' : perfil === 'cocinero' ? 'cocina' : null;
  const esCliente = perfil === 'cliente_registrado' || perfil === 'cliente_anonimo' || perfil === 'anonimo';
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cargando, setCargando] = useState(true);
  // const [actualizando, setActualizando] = useState(false);
  const [pedidoEnProceso, setPedidoEnProceso] = useState<string | null>(null);
  const [pedidoParaRechazar, setPedidoParaRechazar] = useState<Pedido | null>(null);
  const [motivoModificacion, setMotivoModificacion] = useState('');
  const [modalRechazoVisible, setModalRechazoVisible] = useState(false);
  const [mesaChat, setMesaChat] = useState<number | null>(null);

  const cargarPedidos = useCallback(async () => {
    if (!usuario?.id) {
      setPedidos([]);
      setCargando(false);
      return;
    }

    let consulta = supabase
      .from('pedidos')
      .select('id, mesa_id, cliente_id, estado, subtotal, total_final, created_at, mesa:mesas(numero), items_pedido(id, cantidad, precio_unitario, sector, estado, producto:productos(nombre))')
      .order('created_at', { ascending: false });

    if (esCliente) consulta = consulta.eq('cliente_id', usuario.id);
    // NUEVO: El mozo ahora busca tanto los solicitados como los que ya salieron de cocina
    else if (esMozo) consulta = consulta.in('estado', ['solicitado', 'listo_para_entregar']);
    else if (sectorPersonal) consulta = consulta.eq('estado', 'confirmado');
    else {
      setPedidos([]);
      setCargando(false);
      return;
    }

    const { data, error } = await consulta.limit(esCliente ? 10 : 50);
    if (error) {
      console.error('Error consultando pedidos:', error);
      Alert.alert('No se pudieron cargar los pedidos', 'Revisá la conexión e intentá actualizar.');
    } else {
      const cargados = (data ?? []) as unknown as Pedido[];
      setPedidos(sectorPersonal
        // NUEVO: Filtra el pedido para que desaparezca si ya no te quedan productos pendientes en tu sector
        ? cargados.filter((pedido) => 
            pedido.items_pedido?.some((item) => item.sector === sectorPersonal && item.estado !== 'listo')
          )
        : cargados);
    }
    setCargando(false);
    // setActualizando(false);
  }, [esCliente, esMozo, sectorPersonal, usuario]);



  useFocusEffect(useCallback(() => {
    void cargarPedidos();
    if (!usuario?.id) return undefined;

    const canal = supabase
      .channel(`pedidos_${perfil}_${usuario.id}`)
      // MODIFICADO: Escucha cambios generales del pedido (ej. confirmado, entregado)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => {
        void cargarPedidos();
      })
      // NUEVO: Escucha cambios individuales de los productos (ej. cuando la cocina marca "listo")
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items_pedido' }, () => {
        void cargarPedidos();
      })
      .subscribe();
      
    return () => { void supabase.removeChannel(canal); };
  }, [cargarPedidos, perfil, usuario]));


  const cambiarEstado = async (
    pedido: Pedido,
    nuevoEstado: 'rechazado' | 'confirmado' | 'listo_para_entregar' | 'entregado' | 'recibido',
    motivo?: string,
  ): Promise<boolean> => {
    if (pedidoEnProceso) return false;
    setPedidoEnProceso(pedido.id);
    try {
      const { data, error } = await supabase
        .from('pedidos')
        .update({ estado: nuevoEstado })
        .eq('id', pedido.id)
        // .eq('estado', 'solicitado')
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        Alert.alert('Pedido actualizado', 'Otra persona ya respondió este pedido. Actualizamos la lista.');
        await cargarPedidos();
        return false;
      }

      if (nuevoEstado === 'rechazado') {
        const mensaje = `Pedido ${pedido.id.slice(0, 8)}: necesitamos que modifiques lo siguiente: ${motivo?.trim() ?? ''}`;
        const { error: errorMensaje } = await supabase.from('consultas_mozo').insert({
          mesa_numero: pedido.mesa?.numero,
          emisor_id: usuario?.id,
          mensaje,
        });
        if (errorMensaje) {
          const { error: errorRestauracion } = await supabase
            .from('pedidos')
            .update({ estado: 'solicitado' })
            .eq('id', pedido.id)
            .eq('estado', 'rechazado');
          if (errorRestauracion) console.error('No se pudo restaurar el pedido rechazado:', errorRestauracion);
          throw errorMensaje;
        }
        void notificarUsuario(pedido.cliente_id, {
          titulo: `Pedido para modificar · Mesa ${pedido.mesa?.numero ?? ''}`,
          mensaje: `Modificá tu pedido: ${motivo?.trim() ?? ''}`,
          datos: { tipo: 'pedido_rechazado', pedido_id: pedido.id },
        }).catch((error: unknown) => console.warn('No se pudo notificar el rechazo:', error));
      } else {
        const sectores = new Set(pedido.items_pedido?.map((item) => item.sector) ?? []);
        const perfiles = [
          ...(sectores.has('cocina') ? ['cocinero'] : []),
          ...(sectores.has('bar') ? ['cantinero'] : []),
        ];
        if (perfiles.length) {
          void notificarPerfiles(perfiles, {
            titulo: `Pedido confirmado · Mesa ${pedido.mesa?.numero ?? ''}`,
            mensaje: 'Hay productos nuevos para preparar en tu sector.',
            datos: { tipo: 'pedido_confirmado', pedido_id: pedido.id },
          }).catch((error: unknown) => console.warn('No se pudo notificar a los sectores:', error));
        }
        void notificarUsuario(pedido.cliente_id, {
          titulo: `Pedido confirmado · Mesa ${pedido.mesa?.numero ?? ''}`,
          mensaje: 'El mozo confirmó tu pedido. Ya podés consultar su estado y acceder a los juegos.',
          datos: { tipo: 'pedido_confirmado', pedido_id: pedido.id },
        }).catch((error: unknown) => console.warn('No se pudo notificar al cliente:', error));
      }
      await cargarPedidos();
      return true;
    } catch (error) {
      console.error('Error actualizando pedido:', error);
      Alert.alert('No se pudo enviar la modificación', 'El pedido no se rechazó. Revisá la conexión e intentá nuevamente.');
      return false;
    } finally {
      setPedidoEnProceso(null);
    }
  };

// NUEVO BLOQUE: Lógica para que los TryCatcheros de cocina/bar marquen sus preparaciones
  const marcarItemListo = async (itemId: string, pedidoId: string) => {
    try {
      // 1. Actualiza solo el ítem presionado
      await supabase.from('items_pedido').update({ estado: 'listo' }).eq('id', itemId);

      // 2. Consulta el estado de todos los ítems pertenecientes a este pedido
      const { data: items } = await supabase
        .from('items_pedido')
        .select('estado')
        .eq('pedido_id', pedidoId);

      // 3. Verifica si absolutamente todos están listos
      const todosListos = items?.every((item) => item.estado === 'listo');

      if (todosListos) {
        // 4. Si están listos, actualiza el estado general y lanza la Push Notification
        await cambiarEstado({ id: pedidoId } as Pedido, 'listo_para_entregar');
        
        void notificarPerfiles(['mozo'], {
          titulo: '¡Pedido completo!',
          mensaje: 'Cocina y bar finalizaron. Listo para entregar a la mesa.',
          datos: { tipo: 'pedido_listo', pedido_id: pedidoId },
        });
      } else {
        // 5. Si faltan productos, solo refresca la vista
        await cargarPedidos(); 
      }
    } catch (error) {
      console.error('Error al marcar ítem como listo:', error);
    }
  };


  const abrirSolicitudModificacion = (pedido: Pedido) => {
    setPedidoParaRechazar(pedido);
    setMotivoModificacion('');
    setModalRechazoVisible(true);
  };

  const confirmarSolicitudModificacion = async () => {
    if (!pedidoParaRechazar || !motivoModificacion.trim()) {
      Alert.alert('Falta el detalle', 'Indicá qué debe modificar el cliente antes de enviar la solicitud.');
      return;
    }
    const enviado = await cambiarEstado(pedidoParaRechazar, 'rechazado', motivoModificacion);
    if (enviado) {
      setModalRechazoVisible(false);
      setPedidoParaRechazar(null);
      setMotivoModificacion('');
    }
  };

  const editarPedido = async (pedido: Pedido) => {
    const { data: mesa, error } = await supabase.from('mesas').select('numero').eq('id', pedido.mesa_id).single();
    if (error) {
      Alert.alert('No se pudo abrir el pedido', 'No encontramos la mesa asociada.');
      return;
    }
    navigation.navigate('Menu', { numeroMesa: String(mesa.numero), editarPedidoId: pedido.id });
  };

  const renderPedido = ({ item: pedido }: { item: Pedido }) => {
    const lineas = (pedido.items_pedido ?? []).filter((linea) => !sectorPersonal || linea.sector === sectorPersonal);
    const estado = pedido.estado;

    return (
      <View style={styles.pedido}>
        
        {/* --- CABECERA DEL PEDIDO --- */}
        <View style={styles.cardHeader}>
          <View style={styles.tableBadge}>
            <Ionicons name="restaurant-outline" size={18} color="#FFF7ED" />
            <Text style={styles.tableNumber}>{pedido.mesa?.numero ?? '—'}</Text>
          </View>
          <View style={styles.cardHeading}>
            <Text style={styles.cardTitle}>Mesa {pedido.mesa?.numero ?? '—'}</Text>
            <Text style={styles.cardDate}>{new Date(pedido.created_at).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}</Text>
          </View>
          {!sectorPersonal && (
            <Text style={[styles.status, estado === 'rechazado' && styles.statusRejected]}>
              {etiquetaEstado[estado] ?? estado}
            </Text>
          )}
        </View>

        {/* --- LISTA DE PRODUCTOS --- */}
        <View style={styles.items}>
          {lineas.map((linea) => (
            <View key={linea.id} style={styles.itemRow}>
              <Text style={styles.itemQuantity}>{linea.cantidad}×</Text>
              <Text style={styles.itemName}>{linea.producto?.nombre ?? 'Producto'}</Text>
              
              {!sectorPersonal && (
                <Text style={styles.itemPrice}>{formatearPrecio(Number(linea.precio_unitario) * linea.cantidad)}</Text>
              )}
              
              {/* Botón para que Cocina/Bar marquen su producto como listo */}


              {sectorPersonal && linea.estado !== 'listo' && (
                <Pressable
                  style={styles.readyButton}
                  onPress={() => void marcarItemListo(linea.id, pedido.id)}
                >
                  <Ionicons name="checkmark-outline" size={16} color="#FFF7ED" />
                  <Text style={styles.readyButtonText}>Listo</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>

        {/* --- TOTAL (Oculto para sectores) --- */}
        {!sectorPersonal && (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total del pedido</Text>
            <Text style={styles.totalValue}>{formatearPrecio(pedido.total_final)}</Text>
          </View>
        )}

        {/* --- ACCIONES DEL MOZO: Pedido Nuevo --- */}
        {esMozo && estado === 'solicitado' && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.rejectButton]}
              disabled={pedidoEnProceso === pedido.id}
              onPress={() => abrirSolicitudModificacion(pedido)}
            >
              <Ionicons name="create-outline" size={18} color="#FFF7ED" />
              <Text style={styles.actionText}>Pedir cambios</Text>
            </Pressable>
            
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.confirmButton]}
              disabled={pedidoEnProceso === pedido.id}
              onPress={() => void cambiarEstado(pedido, 'confirmado')}
            >
              {pedidoEnProceso === pedido.id ? (
                <ActivityIndicator color="#FFF7ED" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#FFF7ED" />
                  <Text style={styles.actionText}>Confirmar y enviar</Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {/* --- ACCIONES DEL MOZO: Entregar en Mesa --- */}
        {esMozo && estado === 'listo_para_entregar' && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.confirmButton]}
              onPress={() => void cambiarEstado(pedido, 'entregado')}
            >
              <Ionicons name="restaurant-outline" size={18} color="#FFF7ED" />
              <Text style={styles.actionText}>Entregar en mesa</Text>
            </Pressable>
          </View>
        )}

        {/* --- ACCIONES DEL CLIENTE: Pedido Rechazado --- */}
        {esCliente && estado === 'rechazado' && (
          <>
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.confirmButton, styles.editButton]}
              onPress={() => void editarPedido(pedido)}
            >
              <Ionicons name="create-outline" size={18} color="#FFF7ED" />
              <Text style={styles.actionText}>Modificar productos y reenviar</Text>
            </Pressable>
            
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.messageButton]}
              onPress={() => setMesaChat(pedido.mesa?.numero ?? null)}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={18} color="#FFF7ED" />
              <Text style={styles.actionText}>Ver indicaciones del mozo</Text>
            </Pressable>
          </>
        )}

        {/* --- ACCIONES DEL CLIENTE: Confirmar Recepción --- */}
        {esCliente && estado === 'entregado' && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.confirmButton]}
              onPress={() => void cambiarEstado(pedido, 'recibido')}
            >
              <Ionicons name="thumbs-up-outline" size={18} color="#FFF7ED" />
              <Text style={styles.actionText}>Confirmar recepción del pedido</Text>
            </Pressable>
          </View>
        )}

        {/* --- JUEGOS DEL CLIENTE (Solo cuando está comiendo) --- */}
        {esCliente && ['confirmado', 'listo_para_entregar', 'entregado', 'recibido'].includes(estado) && (
          <View style={styles.games}>
            <Text style={styles.gamesTitle}>Juegos</Text>
            <View style={styles.gameButtons}>
              {[
                { label: 'Fácil', discount: '10%', icon: 'happy-outline' as const },
                { label: 'Intermedio', discount: '15%', icon: 'game-controller-outline' as const },
                { label: 'Difícil', discount: '20%', icon: 'trophy-outline' as const },
              ].map((juego) => (
                <Pressable
                  key={juego.label}
                  accessibilityRole="button"
                  style={styles.gameButton}
                  onPress={() => Alert.alert('Próximamente', 'Este juego estará disponible en una próxima versión.')}
                >
                  <Ionicons name={juego.icon} size={20} color="#E9C46A" />
                  <Text style={styles.gameLabel}>{juego.label}</Text>
                  <Text style={styles.gameDiscount}>{juego.discount} de descuento</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        
      </View>
    );
  };

  const titulo = esMozo ? 'Pedidos por confirmar' : sectorPersonal ? `Pedidos · ${sectorPersonal}` : 'Mis pedidos';
  const textoVacio = esMozo
    ? 'No hay pedidos esperando confirmación.'
    : sectorPersonal
      ? 'No hay productos confirmados para preparar.'
      : 'Cuando envíes un pedido, vas a poder seguirlo desde acá.';

  return (
    <LinearGradient colors={['#A64B29', '#1A0804']} style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={24} color="#FFF7ED" />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>{titulo}</Text>
          <Text style={styles.subtitle}>{esMozo ? 'La comanda llega a cocina y bar solo al confirmarla.' : 'Actualización en tiempo real'}</Text>
        </View>
        {/* <Pressable onPress={() => { setActualizando(true); void cargarPedidos(); }} style={styles.refreshButton} accessibilityRole="button" accessibilityLabel="Actualizar pedidos">
          <Ionicons name="refresh" size={21} color="#FFF7ED" />
        </Pressable> */}
      </View>

      {cargando ? <View style={styles.center}>
        <ActivityIndicator size="large" color="#F4A261" />
      </View> : <FlatList
        data={pedidos}
        keyExtractor={(pedido) => pedido.id}
        renderItem={renderPedido}
        contentContainerStyle={pedidos.length ? styles.listContent : styles.emptyList}
        // refreshControl={<RefreshControl refreshing={actualizando} onRefresh={() => { setActualizando(true); void cargarPedidos(); }} tintColor="#F4A261" />}
        ListEmptyComponent={<View style={styles.emptyState}>
          <Ionicons name="receipt-outline" size={48} color="#F4A261" />
          <Text style={styles.emptyText}>{textoVacio}</Text>
        </View>}
      />}

      <Modal
        visible={modalRechazoVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalRechazoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalKeyboard}
          >
          <View style={styles.rejectionModal}>
            <View style={styles.modalHeading}>
              <View style={styles.modalIcon}>
                <Ionicons name="create-outline" size={22} color="#FFF7ED" />
              </View>
              <View style={styles.modalTitleGroup}>
                <Text style={styles.modalTitle}>Solicitar modificación</Text>
                <Text style={styles.modalSubtitle}>Mesa {pedidoParaRechazar?.mesa?.numero ?? '—'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                style={styles.modalClose}
                onPress={() => setModalRechazoVisible(false)}
              >
                <Ionicons name="close" size={22} color="#FFF7ED" />
              </Pressable>
            </View>
            <Text style={styles.reasonLabel}>¿Qué debe corregir o cambiar el cliente?</Text>
            <TextInput
              accessibilityLabel="Detalle de la modificación requerida"
              multiline
              maxLength={500}
              placeholder="Ej.: cambiar la guarnición del plato por ensalada..."
              placeholderTextColor="#A98270"
              value={motivoModificacion}
              onChangeText={setMotivoModificacion}
              style={styles.reasonInput}
              textAlignVertical="top"
            />
            <Text style={styles.characterCount}>{motivoModificacion.length}/500</Text>
            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                style={styles.cancelButton}
                onPress={() => setModalRechazoVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={pedidoEnProceso === pedidoParaRechazar?.id || !motivoModificacion.trim()}
                style={[styles.sendReasonButton, (!motivoModificacion.trim() || pedidoEnProceso === pedidoParaRechazar?.id) && styles.disabledButton]}
                onPress={() => void confirmarSolicitudModificacion()}
              >
                {pedidoEnProceso === pedidoParaRechazar?.id
                  ? <ActivityIndicator color="#FFF7ED" />
                  : <>
                    <Ionicons name="send-outline" size={17} color="#FFF7ED" />
                    <Text style={styles.actionText}>Enviar al cliente</Text>
                  </>}
              </Pressable>
            </View>
          </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {mesaChat !== null && <ChatMozoModal
        visible
        numeroMesa={mesaChat}
        onClose={() => setMesaChat(null)}
      />}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 52, paddingBottom: 18 },
  backButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 32 },
  headerText: { flex: 1 },
  title: { color: '#FFF7ED', fontSize: 22, fontWeight: '800' },
  subtitle: { color: '#E0C9B8', fontSize: 12, marginTop: 3 },
  refreshButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  listContent: { gap: 12, paddingBottom: 28, paddingHorizontal: 16 },
  emptyList: { flexGrow: 1, padding: 20 },
  emptyState: { alignItems: 'center', flex: 1, gap: 12, justifyContent: 'center' },
  emptyText: { color: '#FFF7ED', fontSize: 15, textAlign: 'center' },
  pedido: { backgroundColor: 'rgba(18,5,3,0.72)', borderColor: 'rgba(255,255,255,0.14)', borderRadius: 10, borderWidth: 1, padding: 15 },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  tableBadge: { alignItems: 'center', backgroundColor: '#D95D39', borderRadius: 8, height: 48, justifyContent: 'center', width: 48 },
  tableNumber: { color: '#FFF7ED', fontSize: 15, fontWeight: '900' },
  cardHeading: { flex: 1 },
  cardTitle: { color: '#FFF7ED', fontSize: 17, fontWeight: '800' },
  cardDate: { color: '#C59D89', fontSize: 12, marginTop: 3 },
  status: { color: '#E9C46A', flexShrink: 1, fontSize: 12, fontWeight: '700', textAlign: 'right' },
  statusRejected: { color: '#FF9B83' },
  items: { borderTopColor: 'rgba(255,255,255,0.12)', borderTopWidth: 1, gap: 9, marginTop: 14, paddingTop: 12 },
  itemRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  itemQuantity: { color: '#E9C46A', fontSize: 14, fontWeight: '800', minWidth: 26 },
  itemName: { color: '#FFF7ED', flex: 1, fontSize: 14 },
  itemPrice: { color: '#E0C9B8', fontSize: 13 },
  totalRow: { alignItems: 'center', borderTopColor: 'rgba(255,255,255,0.12)', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 12 },
  totalLabel: { color: '#C59D89', fontSize: 13, fontWeight: '700' },
  totalValue: { color: '#FFF7ED', fontSize: 20, fontWeight: '900' },
  actions: { flexDirection: 'row', gap: 9, marginTop: 14 },
  actionButton: { alignItems: 'center', borderRadius: 8, flexDirection: 'row', gap: 7, justifyContent: 'center', minHeight: 46, paddingHorizontal: 12 },
  rejectButton: { backgroundColor: '#6F3225', flex: 1 },
  confirmButton: { backgroundColor: '#39805C', flex: 1 },
  actionText: { color: '#FFF7ED', flexShrink: 1, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  editButton: { flex: 0, marginTop: 14 },
  messageButton: { backgroundColor: '#6D3023', flex: 0, marginTop: 9 },
  modalOverlay: { alignItems: 'center', backgroundColor: 'rgba(12,5,3,0.78)', flex: 1, justifyContent: 'center', padding: 20 },
  modalKeyboard: { alignItems: 'center', justifyContent: 'center', width: '100%' },
  rejectionModal: { backgroundColor: '#24100B', borderColor: 'rgba(244,162,97,0.45)', borderRadius: 14, borderWidth: 1, maxWidth: 480, padding: 18, width: '100%' },
  modalHeading: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  modalIcon: { alignItems: 'center', backgroundColor: '#8D3928', borderRadius: 9, height: 42, justifyContent: 'center', width: 42 },
  modalTitleGroup: { flex: 1 },
  modalTitle: { color: '#FFF7ED', fontSize: 18, fontWeight: '900' },
  modalSubtitle: { color: '#C59D89', fontSize: 13, marginTop: 3 },
  modalClose: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 20, height: 36, justifyContent: 'center', width: 36 },
  reasonLabel: { color: '#FFF7ED', fontSize: 14, fontWeight: '700', marginTop: 18 },
  reasonInput: { backgroundColor: '#321710', borderColor: '#885A46', borderRadius: 8, borderWidth: 1, color: '#FFF7ED', fontSize: 15, marginTop: 9, minHeight: 120, padding: 12 },
  characterCount: { color: '#C59D89', fontSize: 11, marginTop: 5, textAlign: 'right' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  cancelButton: { alignItems: 'center', borderColor: 'rgba(255,255,255,0.22)', borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 46 },
  cancelButtonText: { color: '#FFF7ED', fontSize: 14, fontWeight: '700' },
  sendReasonButton: { alignItems: 'center', backgroundColor: '#A4432F', borderRadius: 8, flex: 1.3, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 46, paddingHorizontal: 8 },
  disabledButton: { opacity: 0.5 },
  games: { borderTopColor: 'rgba(255,255,255,0.12)', borderTopWidth: 1, marginTop: 15, paddingTop: 12 },
  gamesTitle: { color: '#FFF7ED', fontSize: 16, fontWeight: '800', marginBottom: 10 },
  gameButtons: { flexDirection: 'row', gap: 8 },
  gameButton: { alignItems: 'center', backgroundColor: '#29100A', borderColor: '#885A46', borderRadius: 8, borderWidth: 1, flex: 1, gap: 4, justifyContent: 'center', minHeight: 84, padding: 6 },
  gameLabel: { color: '#FFF7ED', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  gameDiscount: { color: '#E9C46A', fontSize: 10, textAlign: 'center' },
  readyButton: {
    backgroundColor: '#39805C',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  readyButtonText: {
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '700',
  },
});