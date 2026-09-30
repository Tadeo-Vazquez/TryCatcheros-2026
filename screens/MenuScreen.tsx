import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, Text, FlatList, StyleSheet, TouchableOpacity, Modal, Pressable, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ProductoCard } from '../components/ProductoCard';
import { Ionicons } from '@expo/vector-icons';
import { ChatMozoModal } from '../components/ChatMozoModal';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/context/AuthContext';
import type { AppStackParamList } from '../navigation/types';
import { notificarPerfiles } from '../src/services/notifications';
import { modalService } from '../services/modal';

const mostrarAviso = (titulo: string, mensaje: string) => modalService.show({
  title: titulo,
  message: mensaje,
  confirmText: 'Aceptar',
  showCancel: false,
});

type Categoria = 'Comidas' | 'Bebidas' | 'Postres';

type ProductoDB = {
  id: string;
  nombre: string;
  descripcion: string;
  tiempo_elaboracion: number;
  precio: number | string;
  tipo: string;
  fotos_urls: string[];
};

const categoriaPorTipo: Record<string, Categoria> = {
  comida: 'Comidas',
  bebida: 'Bebidas',
  postre: 'Postres',
};

const formatearPrecio = (precio: number | string) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(precio));

const normalizarCantidades = (cantidades: Record<string, number>) =>
  Object.entries(cantidades)
    .filter(([, cantidad]) => cantidad > 0)
    .sort(([productoA], [productoB]) => productoA.localeCompare(productoB));

export const MenuScreen = ({ route }: any) => {
  const params = route.params as AppStackParamList['Menu'];
  const numeroMesa = params?.numeroMesa || '1';
  const editarPedidoId = params?.editarPedidoId;
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { usuario } = useAuth();
  const [categoriaActiva, setCategoriaActiva] = useState<Categoria>('Comidas');
  const [listHeight, setListHeight] = useState(0);
  const [chatMozoVisible, setChatMozoVisible] = useState(false);
  const [productos, setProductos] = useState<ProductoDB[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [comensales, setComensales] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [detallePedidoVisible, setDetallePedidoVisible] = useState(false);
  const [pedidoOriginal, setPedidoOriginal] = useState<[string, number][] | null>(null);
  const [cargandoPedidoOriginal, setCargandoPedidoOriginal] = useState(Boolean(editarPedidoId));

  const subtotal = useMemo(() => productos.reduce(
    (total, producto) => total + Number(producto.precio) * (cantidades[producto.id] ?? 0), 0,
  ), [cantidades, productos]);
  const tiempoEstimado = useMemo(() => productos.reduce(
    (maximo, producto) => (cantidades[producto.id] ?? 0) > 0
      ? Math.max(maximo, producto.tiempo_elaboracion)
      : maximo,
    0,
  ), [cantidades, productos]);
  const cantidadTotal = Object.values(cantidades).reduce((total, cantidad) => total + cantidad, 0);
  const productosPedido = productos.filter((producto) => (cantidades[producto.id] ?? 0) > 0);
  const pedidoSinCambios = Boolean(
    editarPedidoId && pedidoOriginal &&
    JSON.stringify(normalizarCantidades(cantidades)) === JSON.stringify(pedidoOriginal),
  );

  const cargarProductos = useCallback(async () => {
    setCargandoProductos(true);
    setErrorCarga(false);

    const { data, error } = await supabase
      .from('productos')
      .select('id, nombre, descripcion, tiempo_elaboracion, precio, tipo, fotos_urls')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error cargando productos del menú:', error);
      setErrorCarga(true);
      setProductos([]);
    } else {
      setProductos((data ?? []) as ProductoDB[]);
    }

    setCargandoProductos(false);
  }, []);

  useEffect(() => {
    const cargaInicial = setTimeout(() => void cargarProductos(), 0);
    return () => clearTimeout(cargaInicial);
  }, [cargarProductos]);

  useEffect(() => {
    let activo = true;
    const cargarMesaYPedido = async () => {
      const { data: mesa, error: errorMesa } = await supabase
        .from('mesas')
        .select('id, comensales')
        .eq('numero', Number(numeroMesa))
        .maybeSingle();
      if (!activo) return;
      if (errorMesa || !mesa) {
        mostrarAviso('Mesa no disponible', 'No pudimos identificar esta mesa. Volvé a escanear su QR.');
        return;
      }
      setComensales(mesa.comensales);

      if (!editarPedidoId) return;
      setCargandoPedidoOriginal(true);
      const { data: items, error } = await supabase
        .from('items_pedido')
        .select('producto_id, cantidad')
        .eq('pedido_id', editarPedidoId);
      if (error) {
        setCargandoPedidoOriginal(false);
        mostrarAviso('No se pudo cargar el pedido', 'Intentá abrir nuevamente la opción de modificar.');
        return;
      }
      if (activo) {
        const cantidadesOriginales = Object.fromEntries((items ?? []).map((item) => [item.producto_id, item.cantidad]));
        setCantidades(cantidadesOriginales);
        setPedidoOriginal(normalizarCantidades(cantidadesOriginales));
        setCargandoPedidoOriginal(false);
      }
    };
    void cargarMesaYPedido();
    return () => { activo = false; };
  }, [editarPedidoId, numeroMesa]);

  const productosFiltrados = productos
    .filter((producto) => categoriaPorTipo[producto.tipo] === categoriaActiva)
    .map((producto) => ({
      id: producto.id,
      categoria: categoriaPorTipo[producto.tipo],
      nombre: producto.nombre,
      precio: formatearPrecio(producto.precio),
      tiempoElaboracion: `${producto.tiempo_elaboracion} min`,
      descripcion: producto.descripcion,
      imagenes: producto.fotos_urls,
      cantidad: cantidades[producto.id] ?? 0,
    }));

  const cambiarCantidad = (productoId: string, delta: number) => {
    setCantidades((actuales) => {
      const siguiente = (actuales[productoId] ?? 0) + delta;
      const actualizadas = { ...actuales };
      if (siguiente <= 0) delete actualizadas[productoId];
      else actualizadas[productoId] = siguiente;
      return actualizadas;
    });
  };

  const enviarPedido = async () => {
    if (!usuario?.id || cantidadTotal === 0 || enviando || cargandoPedidoOriginal || pedidoSinCambios) return;
    setEnviando(true);
    try {
      const { data: mesa, error: errorMesa } = await supabase
        .from('mesas').select('id').eq('numero', Number(numeroMesa)).single();
      if (errorMesa) throw errorMesa;
      const { data: estadia, error: errorEstadia } = await supabase
        .from('lista_espera')
        .select('id')
        .eq('cliente_id', usuario.id)
        .eq('mesa_id', mesa.id)
        .eq('estado', 'asignado')
        .maybeSingle();
      if (errorEstadia) throw errorEstadia;
      if (!estadia) throw new Error('No encontramos una estadía activa para esta mesa.');
      const { data: cuentaEnCurso, error: errorCuenta } = await supabase
        .from('pedidos')
        .select('id')
        .eq('lista_espera_id', estadia.id)
        .in('estado', ['cuenta_solicitada', 'cuenta_entregada', 'pago_pendiente_confirmacion', 'pagado'])
        .limit(1)
        .maybeSingle();
      if (errorCuenta) throw errorCuenta;
      if (cuentaEnCurso) throw new Error('La cuenta está en proceso. Esperá a que termine el cobro para pedir nuevamente.');

      const filasItems = productos
        .filter((producto) => (cantidades[producto.id] ?? 0) > 0)
        .map((producto) => ({
          producto_id: producto.id,
          cantidad: cantidades[producto.id],
          precio_unitario: Number(producto.precio),
          sector: producto.tipo === 'bebida' ? 'bar' : 'cocina',
        }));
      let pedidoId = editarPedidoId;
      if (pedidoId) {
        const { error: limpiarError } = await supabase.from('items_pedido').delete().eq('pedido_id', pedidoId);
        if (limpiarError) throw limpiarError;
        const { error: itemsError } = await supabase.from('items_pedido').insert(
          filasItems.map((item) => ({ ...item, pedido_id: pedidoId })),
        );
        if (itemsError) throw itemsError;
        const { error: actualizarError } = await supabase.from('pedidos').update({
          estado: 'solicitado', subtotal, total_final: subtotal,
        }).eq('id', pedidoId).eq('cliente_id', usuario.id);
        if (actualizarError) throw actualizarError;
      } else {
        const { data: pedido, error: pedidoError } = await supabase.from('pedidos').insert({
          mesa_id: mesa.id,
          cliente_id: usuario.id,
          lista_espera_id: estadia.id,
          estado: 'solicitado',
          subtotal,
          total_final: subtotal,
        }).select('id').single();
        if (pedidoError || !pedido) throw pedidoError ?? new Error('No se pudo crear el pedido.');
        pedidoId = pedido.id;
        const { error: itemsError } = await supabase.from('items_pedido').insert(
          filasItems.map((item) => ({ ...item, pedido_id: pedidoId })),
        );
        if (itemsError) {
          await supabase.from('pedidos').delete().eq('id', pedidoId);
          throw itemsError;
        }
      }

      void notificarPerfiles(['mozo'], {
        titulo: `Pedido nuevo · Mesa ${numeroMesa}`,
        mensaje: `${usuario.nombre || 'Un cliente'} envió ${cantidadTotal} productos por ${formatearPrecio(subtotal)}.`,
        datos: { tipo: 'pedido_solicitado', pedido_id: pedidoId ?? '', mesa: String(numeroMesa) },
      }).catch((error: unknown) => console.warn('No se pudo notificar al mozo:', error));
      setDetallePedidoVisible(false);
      navigation.replace('Pedidos', { pedidoId: pedidoId ?? undefined });
    } catch (error) {
      console.error('Error enviando pedido:', error);
      const detalle = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : 'Revisá la conexión e intentá nuevamente.';
      mostrarAviso('No se pudo enviar', `El pedido no se guardó. ${detalle}`);
    } finally {
      setEnviando(false);
    }
  };

  return (
    // Reemplazamos el View principal por LinearGradient con los colores extraídos de tu imagen
    <LinearGradient colors={['#A64B29', '#1A0804']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
            <Ionicons name="arrow-back" size={26} color="#FFF" />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>Menú · Mesa {numeroMesa}</Text>
            <Text style={styles.subtitle}>{comensales ? `${comensales} comensales` : 'Pedido para la mesa'}</Text>
          </View>
        </View>
        <TouchableOpacity 
          style={styles.submitButton} 
          onPress={() => setChatMozoVisible(true)}
        >
          <Ionicons name="chatbubbles" size={18} color="#FFF" style={{ marginRight: 6 }} />
          <Text style={styles.submitButtonText}>Llamar Mozo</Text>
        </TouchableOpacity>
        
      </View>

      <View style={styles.pillCarousel}>
        {(['Comidas', 'Bebidas', 'Postres'] as Categoria[]).map((cat) => (
          <TouchableOpacity 
            key={cat}
            style={[
              styles.pill, 
              categoriaActiva === cat && styles.pillSelected
            ]}
            onPress={() => setCategoriaActiva(cat)}
          >
            <Text style={[
              styles.pillText,
              categoriaActiva === cat && styles.pillTextSelected
            ]}>
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View 
        style={styles.listWrapper} 
        onLayout={(event) => setListHeight(event.nativeEvent.layout.height)}
      >
        {listHeight > 0 && (cargandoProductos ? (
          <View style={styles.stateContainer}>
            <ActivityIndicator size="large" color="#F4A261" />
            <Text style={styles.stateText}>Cargando menú...</Text>
          </View>
        ) : (
          <FlatList
            data={productosFiltrados}
            keyExtractor={(item) => item.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            bounces={false}
            ListEmptyComponent={
              <View style={styles.stateContainer}>
                <Ionicons
                  name={errorCarga ? 'alert-circle-outline' : 'restaurant-outline'}
                  size={42}
                  color="#F4A261"
                />
                <Text style={styles.stateText}>
                  {errorCarga
                    ? 'No se pudo cargar el menú.'
                    : `Todavía no hay productos en ${categoriaActiva.toLowerCase()}.`}
                </Text>
                {errorCarga && (
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={() => void cargarProductos()}
                  >
                    <Text style={styles.retryButtonText}>Reintentar</Text>
                  </TouchableOpacity>
                )}
              </View>
            }
            renderItem={({ item }) => (
              <ProductoCard 
                producto={item} 
                availableHeight={listHeight} 
                cantidad={item.cantidad}
                onAgregar={() => cambiarCantidad(item.id, 1)}
                onQuitar={() => cambiarCantidad(item.id, -1)}
              />
            )}
            contentContainerStyle={{ paddingBottom: 0 }}
          />
        ))}
      </View>

      <View style={styles.orderBar}>
        <View style={styles.orderSummary}>
          <Text style={styles.orderTotalLabel}>Total acumulado</Text>
          <Text style={styles.orderTotal}>{formatearPrecio(subtotal)}</Text>
          <Text style={styles.orderTime}>Estimado completo: {tiempoEstimado} min</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.orderButton, (!cantidadTotal || enviando) && styles.orderButtonDisabled]}
          onPress={() => setDetallePedidoVisible(true)}
          disabled={!cantidadTotal || enviando}
        >
          <Ionicons name="receipt-outline" size={18} color="#FFF7ED" />
          <Text style={styles.orderButtonText}>Ver pedido · {cantidadTotal}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={detallePedidoVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetallePedidoVisible(false)}
      >
        <View style={styles.reviewOverlay}>
          <View style={styles.reviewModal}>
            <View style={styles.reviewHeader}>
              <View style={styles.reviewHeading}>
                <View style={styles.reviewIcon}>
                  <Ionicons name="receipt-outline" size={22} color="#FFF7ED" />
                </View>
                <View style={styles.reviewTitleGroup}>
                  <Text style={styles.reviewTitle}>Revisá tu pedido</Text>
                  <Text style={styles.reviewSubtitle}>Mesa {numeroMesa} · {comensales ?? '—'} comensales</Text>
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar detalle del pedido"
                style={styles.closeReviewButton}
                onPress={() => setDetallePedidoVisible(false)}
              >
                <Ionicons name="close" size={23} color="#FFF7ED" />
              </Pressable>
            </View>

            <View style={styles.reviewStats}>
              <View style={styles.reviewStat}>
                <Ionicons name="basket-outline" size={18} color="#F4A261" />
                <Text style={styles.reviewStatText}>{cantidadTotal} {cantidadTotal === 1 ? 'producto' : 'productos'}</Text>
              </View>
              <View style={styles.reviewStat}>
                <Ionicons name="time-outline" size={18} color="#E9C46A" />
                <Text style={styles.reviewStatText}>{tiempoEstimado} min estimados</Text>
              </View>
            </View>

            <ScrollView style={styles.reviewList} contentContainerStyle={styles.reviewListContent} showsVerticalScrollIndicator={false}>
              {productosPedido.map((producto) => {
                const cantidad = cantidades[producto.id] ?? 0;
                const precioUnitario = Number(producto.precio);
                return (
                  <View key={producto.id} style={styles.reviewItem}>
                    <View style={styles.reviewItemTop}>
                      <View style={styles.reviewItemCopy}>
                        <Text style={styles.reviewItemName}>{producto.nombre}</Text>
                        <Text style={styles.reviewItemType}>
                          {categoriaPorTipo[producto.tipo]} · {producto.tiempo_elaboracion} min de elaboración
                        </Text>
                      </View>
                      <Text style={styles.reviewLineTotal}>{formatearPrecio(precioUnitario * cantidad)}</Text>
                    </View>
                    <View style={styles.reviewItemBottom}>
                      <Text style={styles.reviewUnitPrice}>{formatearPrecio(precioUnitario)} por unidad</Text>
                      <View style={styles.reviewQuantity}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Quitar una unidad de ${producto.nombre}`}
                          style={styles.reviewQuantityButton}
                          onPress={() => cambiarCantidad(producto.id, -1)}
                        >
                          <Ionicons name="remove" size={18} color="#FFF7ED" />
                        </Pressable>
                        <Text style={styles.reviewQuantityValue}>{cantidad}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Agregar una unidad de ${producto.nombre}`}
                          style={styles.reviewQuantityButton}
                          onPress={() => cambiarCantidad(producto.id, 1)}
                        >
                          <Ionicons name="add" size={18} color="#FFF7ED" />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.reviewTotal}>
              <View>
                <Text style={styles.reviewTotalLabel}>Total del pedido</Text>
                <Text style={styles.reviewTotalHint}>Preparación en paralelo · {tiempoEstimado} min</Text>
              </View>
              <Text style={styles.reviewTotalValue}>{formatearPrecio(subtotal)}</Text>
            </View>

            <View style={styles.reviewActions}>
              <Pressable
                accessibilityRole="button"
                style={styles.reviewContinueButton}
                onPress={() => setDetallePedidoVisible(false)}
              >
                <Text style={styles.reviewContinueText}>Seguir eligiendo</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={[styles.reviewSendButton, (!cantidadTotal || enviando) && styles.orderButtonDisabled]}
                onPress={() => void enviarPedido()}
                disabled={!cantidadTotal || enviando || cargandoPedidoOriginal || pedidoSinCambios}
              >
                {enviando ? <ActivityIndicator color="#FFF7ED" /> : <>
                  <Ionicons name="send" size={17} color="#FFF7ED" />
                  <Text style={styles.orderButtonText}>{editarPedidoId ? 'Reenviar pedido' : 'Enviar pedido'}</Text>
                </>}
              </Pressable>
            </View>
            {editarPedidoId && pedidoSinCambios && (
              <Text style={styles.unchangedOrderWarning}>
                Debes modificar el pedido para reenviar
              </Text>
            )}
            {editarPedidoId && cargandoPedidoOriginal && (
              <Text style={styles.loadingOriginalText}>Cargando el pedido original…</Text>
            )}
          </View>
        </View>
      </Modal>

      <ChatMozoModal
        visible={chatMozoVisible}
        numeroMesa={numeroMesa}
        onClose={() => setChatMozoVisible(false)}
      />
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 15,
    paddingTop: 45, 
    backgroundColor: 'transparent', // Transparente para ver el degradado
  },
  titleContainer: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
  },
  title: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#E0C9B8',
    fontSize: 12,
  },
  submitButton: {
    flexDirection: 'row',
    backgroundColor: '#D95D39',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  pillCarousel: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    gap: 8,
  },
  pill: {
    flex: 1, 
    paddingVertical: 12,
    borderRadius: 8, // Bordes un poco menos redondeados, más acordes a tus inputs
    backgroundColor: '#1C0904', // Color exacto de los inputs de tu imagen
    borderWidth: 1,
    borderColor: '#D95D39', // Borde naranja de tus inputs
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillSelected: {
    backgroundColor: '#D95D39', // Botón activo naranja
    borderColor: '#D95D39',
  },
  pillText: {
    color: '#C59D89',
    fontSize: 13,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  pillTextSelected: {
    color: '#FFF',
  },
  listWrapper: {
    flex: 1,
  },
  stateContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  stateText: {
    color: '#FFF7ED',
    fontSize: 15,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#D95D39',
    borderRadius: 8,
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  orderBar: {
    alignItems: 'center',
    backgroundColor: '#1C0904',
    borderTopColor: '#D95D39',
    borderTopWidth: 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 18,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  orderSummary: { flex: 1 },
  orderTotalLabel: { color: '#C59D89', fontSize: 12, fontWeight: '700' },
  orderTotal: { color: '#FFF7ED', fontSize: 24, fontWeight: '900' },
  orderTime: { color: '#E9C46A', fontSize: 12, marginTop: 2 },
  orderButton: {
    alignItems: 'center',
    backgroundColor: '#D95D39',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    minWidth: 112,
    paddingHorizontal: 12,
  },
  orderButtonDisabled: { opacity: 0.5 },
  orderButtonText: { color: '#FFF7ED', fontSize: 14, fontWeight: '800' },
  reviewOverlay: {
    backgroundColor: 'rgba(12, 5, 3, 0.78)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  reviewModal: {
    backgroundColor: '#24100B',
    borderColor: 'rgba(244, 162, 97, 0.45)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    maxHeight: '92%',
    paddingBottom: 24,
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  reviewHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  reviewHeading: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 12 },
  reviewIcon: { alignItems: 'center', backgroundColor: '#D95D39', borderRadius: 10, height: 44, justifyContent: 'center', width: 44 },
  reviewTitleGroup: { flex: 1 },
  reviewTitle: { color: '#FFF7ED', fontSize: 20, fontWeight: '900' },
  reviewSubtitle: { color: '#D8B6A3', fontSize: 13, marginTop: 3 },
  closeReviewButton: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 20, height: 38, justifyContent: 'center', width: 38 },
  reviewStats: { backgroundColor: '#321710', borderRadius: 8, flexDirection: 'row', justifyContent: 'space-around', marginTop: 16, paddingVertical: 12 },
  reviewStat: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  reviewStatText: { color: '#FFF7ED', fontSize: 13, fontWeight: '700' },
  reviewList: { flexShrink: 1, marginTop: 14 },
  reviewListContent: { gap: 9, paddingBottom: 4 },
  reviewItem: { backgroundColor: '#321710', borderColor: 'rgba(255,255,255,0.08)', borderRadius: 8, borderWidth: 1, padding: 12 },
  reviewItemTop: { alignItems: 'flex-start', flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  reviewItemCopy: { flex: 1 },
  reviewItemName: { color: '#FFF7ED', fontSize: 15, fontWeight: '800' },
  reviewItemType: { color: '#C59D89', fontSize: 12, marginTop: 3 },
  reviewLineTotal: { color: '#F4A261', fontSize: 16, fontWeight: '900' },
  reviewItemBottom: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  reviewUnitPrice: { color: '#D8B6A3', fontSize: 12 },
  reviewQuantity: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  reviewQuantityButton: { alignItems: 'center', backgroundColor: '#6D3023', borderRadius: 8, height: 32, justifyContent: 'center', width: 32 },
  reviewQuantityValue: { color: '#FFF7ED', fontSize: 15, fontWeight: '800', minWidth: 18, textAlign: 'center' },
  reviewTotal: { alignItems: 'center', borderTopColor: 'rgba(255,255,255,0.14)', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingTop: 14 },
  reviewTotalLabel: { color: '#FFF7ED', fontSize: 15, fontWeight: '800' },
  reviewTotalHint: { color: '#E9C46A', fontSize: 12, marginTop: 4 },
  reviewTotalValue: { color: '#FFF7ED', fontSize: 25, fontWeight: '900' },
  reviewActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  reviewContinueButton: { alignItems: 'center', borderColor: 'rgba(255,255,255,0.2)', borderRadius: 8, borderWidth: 1, flex: 1, justifyContent: 'center', minHeight: 48, paddingHorizontal: 8 },
  reviewContinueText: { color: '#FFF7ED', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  reviewSendButton: { alignItems: 'center', backgroundColor: '#D95D39', borderRadius: 8, flex: 1.2, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 48, paddingHorizontal: 8 },
  unchangedOrderWarning: { color: '#FF6B5F', fontSize: 13, fontWeight: '800', marginTop: 10, textAlign: 'center' },
  loadingOriginalText: { color: '#C59D89', fontSize: 12, marginTop: 10, textAlign: 'center' },
});