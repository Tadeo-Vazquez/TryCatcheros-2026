import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  // RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import QRCode from 'react-native-qrcode-svg';

import { useAuth } from '../lib/context/AuthContext';
import { ChatMozoModal } from '../components/ChatMozoModal';
import QRScannerModal from '../components/QRScannerModal';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/types';
import { notificarPerfiles, notificarUsuario } from '../src/services/notifications';
import { modalService } from '../services/modal';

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
  lista_espera_id: string | null;
  descuento_jugado: boolean;
  descuento_porcentaje: number;
  propina_porcentaje: number;
};

type ItemPedido = {
  id: string;
  cantidad: number;
  precio_unitario: number | string;
  sector: string;
  estado: string
  producto?: { nombre: string } | null;
};

type EstadíaActual = {
  id: string;
  mesa_id: string;
  creado_en: string;
  mesa?: { numero: number } | null;
};

type GrupoPedidosMesa = {
  clave: string;
  numeroMesa: number | null;
  pedidos: Pedido[];
};

type RespuestasEncuesta = {
  general: number;
  comida: number;
  atencion: number;
  ambiente: number;
  recomendacion: number;
};

const porcentajesPropina = [
  { porcentaje: 20, etiqueta: 'Excelente' },
  { porcentaje: 15, etiqueta: 'Muy bueno' },
  { porcentaje: 10, etiqueta: 'Bueno' },
  { porcentaje: 5, etiqueta: 'Regular' },
  { porcentaje: 0, etiqueta: 'Malo' },
];
const perfilesDeCierre = ['dueño', 'dueno', 'supervisor'];
const tamanioPaginaHistorial = 3;

const modalInformativo = (title: string, message: string) => modalService.show({
  title,
  message,
  confirmText: 'Aceptar',
  showCancel: false,
});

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
  recibido: 'Consumiendo',
  cuenta_solicitada: 'Cuenta solicitada',
  cuenta_entregada: 'Cuenta entregada · esperando pago',
  pago_pendiente_confirmacion: 'Esperando confirmación de recepción del pago',
  pagado: 'Pagado',
  // listo: 'Listo para servir',
};

type PedidosScreenProps = {
  modoInicioSector?: boolean;
  modoInicioCliente?: boolean;
  modoInicioMozo?: boolean;
};

export default function PedidosScreen({
  modoInicioSector = false,
  modoInicioCliente = false,
  modoInicioMozo = false,
}: PedidosScreenProps) {
  const { width: anchoPantalla } = useWindowDimensions();
  const { usuario } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, 'Pedidos'>>();
  const perfil = usuario?.perfil?.trim().toLowerCase() ?? '';
  const esMozo = perfil === 'mozo';
  const sectorPersonal = perfil === 'cantinero' ? 'bar' : perfil === 'cocinero' ? 'cocina' : null;
  const esCliente = perfil === 'cliente_registrado' || perfil === 'cliente_anonimo' || perfil === 'anonimo';
  const esClienteRegistrado = perfil === 'cliente_registrado';
  const esHistorialCliente = esCliente && route.params?.modoHistorial === true;
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [cargando, setCargando] = useState(true);
  const [paginaHistorial, setPaginaHistorial] = useState(0);
  const [totalPedidosHistorial, setTotalPedidosHistorial] = useState(0);
  const pagoPlayer = useAudioPlayer(require('../assets/sonidos/sonido_pago.mp3'));
  // const [actualizando, setActualizando] = useState(false);
  const [pedidoEnProceso, setPedidoEnProceso] = useState<string | null>(null);
  const [itemEnProceso, setItemEnProceso] = useState<string | null>(null);
  const [juegosDesplegados, setJuegosDesplegados] = useState(true);
  const [animacionJuegos] = useState(() => new Animated.Value(1));
  const [anchoCarrusel, setAnchoCarrusel] = useState(0);
  const [indiceCarrusel, setIndiceCarrusel] = useState(0);
  const anchoPaginaCarrusel = anchoCarrusel || Math.max(anchoPantalla - 76, 280);
  const [pedidoParaRechazar, setPedidoParaRechazar] = useState<Pedido | null>(null);
  const [motivoModificacion, setMotivoModificacion] = useState('');
  const [modalRechazoVisible, setModalRechazoVisible] = useState(false);
  const [mesaChat, setMesaChat] = useState<number | null>(null);
  const [idEstadia, setIdEstadia] = useState<string | null>(null);
  const [encuestaRespondida, setEncuestaRespondida] = useState(false);
  const [mostrarFeedbackEncuesta, setMostrarFeedbackEncuesta] = useState(false);
  const [progresoEncuesta] = useState(() => new Animated.Value(0));
  const [encuestaVisible, setEncuestaVisible] = useState(false);
  const [comentarioEncuesta, setComentarioEncuesta] = useState('');
  const [enviandoEncuesta, setEnviandoEncuesta] = useState(false);
  const [estadiaActual, setEstadiaActual] = useState<EstadíaActual | null>(null);
  const [cuentaVisible, setCuentaVisible] = useState(false);
  const [escaneandoPropina, setEscaneandoPropina] = useState(false);
  const [porcentajePropina, setPorcentajePropina] = useState<number | null>(null);
  const [pedidosCuenta, setPedidosCuenta] = useState<Pedido[]>([]);
  const [cargandoCuenta, setCargandoCuenta] = useState(false);
  const [respuestasEncuesta, setRespuestasEncuesta] = useState<RespuestasEncuesta>({
    general: 0, comida: 0, atencion: 0, ambiente: 0, recomendacion: -1,
  });

  useEffect(() => {
    const animacion = Animated.timing(animacionJuegos, {
      toValue: juegosDesplegados ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    });
    animacion.start();
    return () => animacion.stop();
  }, [animacionJuegos, juegosDesplegados]);

  useEffect(() => () => progresoEncuesta.stopAnimation(), [progresoEncuesta]);

  const mostrarEncuestaCompletada = () => {
    setEncuestaRespondida(true);
    setMostrarFeedbackEncuesta(true);
    progresoEncuesta.setValue(0);
    Animated.timing(progresoEncuesta, {
      toValue: 1,
      duration: 5000,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) setMostrarFeedbackEncuesta(false);
    });
  };

  const cargarEncuestaEstadia = useCallback(async () => {
    if (!usuario?.id || !esCliente) {
      setIdEstadia(null);
      setEncuestaRespondida(false);
      return;
    }
    const { data: estadia, error: errorEstadia } = await supabase
      .from('lista_espera')
      .select('id, mesa_id, creado_en, mesa:mesas!lista_espera_mesa_id_fkey(numero)')
      .eq('cliente_id', usuario.id)
      .eq('estado', 'asignado')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (errorEstadia) {
      console.error('Error consultando la estadía de la encuesta:', errorEstadia);
      setEstadiaActual(null);
      setIdEstadia(null);
      return;
    }

    const estadiaActiva = (estadia ?? null) as unknown as EstadíaActual | null;
    setEstadiaActual(estadiaActiva);
    const estadiaId = estadiaActiva?.id ?? null;
    setIdEstadia(estadiaId);
    if (!estadiaId) {
      setEncuestaRespondida(false);
      return;
    }

    const { data: respuesta, error: errorEncuesta } = await supabase.rpc('encuesta_respondida', {
      p_lista_espera_id: estadiaId,
    });

    if (errorEncuesta) {
      console.error('Error consultando la encuesta de la estadía:', errorEncuesta);
      setEncuestaRespondida(false);
      return;
    }
    setEncuestaRespondida(Boolean(respuesta));
  }, [esCliente, usuario]);

  const cargarPedidos = useCallback(async () => {
    if (!usuario?.id) {
      setPedidos([]);
      setCargando(false);
      return;
    }

    let consulta = supabase
      .from('pedidos')
      .select(
        'id, mesa_id, cliente_id, lista_espera_id, estado, subtotal, descuento_jugado, descuento_porcentaje, propina_porcentaje, total_final, created_at, mesa:mesas(numero), items_pedido(id, cantidad, precio_unitario, sector, estado, producto:productos(nombre))',
        { count: esHistorialCliente ? 'exact' : undefined },
      )
      .order('created_at', { ascending: false });

    if (esCliente) {
      consulta = consulta.eq('cliente_id', usuario.id);
      consulta = esHistorialCliente
        ? consulta.eq('estado', 'pagado')
        : consulta.neq('estado', 'pagado');
    }
    // NUEVO: El mozo ahora busca tanto los solicitados como los que ya salieron de cocina
    else if (esMozo) consulta = consulta.in('estado', [
      'solicitado',
      'listo_para_entregar',
      'cuenta_solicitada',
      'cuenta_entregada',
      'pago_pendiente_confirmacion',
    ]);
    else if (sectorPersonal) consulta = consulta.eq('estado', 'confirmado');
    else {
      setPedidos([]);
      setCargando(false);
      return;
    }

    const tamanoPagina = esHistorialCliente ? tamanioPaginaHistorial : 50;
    const inicioPagina = esHistorialCliente ? paginaHistorial * tamanoPagina : 0;
    const { data, error, count } = await consulta.range(
      inicioPagina,
      inicioPagina + tamanoPagina - 1,
    );
    if (error) {
      console.error('Error consultando pedidos:', error);
      modalInformativo('No se pudieron cargar los pedidos', 'Revisá la conexión e intentá actualizar.');
    } else {
      if (esHistorialCliente) setTotalPedidosHistorial(count ?? 0);
      const cargados = (data ?? []) as unknown as Pedido[];
      const pedidosUnicos = [...new Map(cargados.map((pedido) => [pedido.id, pedido])).values()];
      if (esHistorialCliente && !cargados.length && paginaHistorial > 0) {
        const ultimaPagina = Math.max(
          0,
          Math.ceil((count ?? 0) / tamanioPaginaHistorial) - 1,
        );
        if (paginaHistorial > ultimaPagina) {
          setPaginaHistorial(ultimaPagina);
          setCargando(false);
          return;
        }
      }
      setPedidos(sectorPersonal
        // NUEVO: Filtra el pedido para que desaparezca si ya no te quedan productos pendientes en tu sector
        ? pedidosUnicos.filter((pedido) =>
            pedido.items_pedido?.some((item) => item.sector === sectorPersonal && item.estado !== 'listo')
          )
        : pedidosUnicos);
    }
    if (esCliente) void cargarEncuestaEstadia();
    setCargando(false);
    // setActualizando(false);
  }, [cargarEncuestaEstadia, esCliente, esHistorialCliente, esMozo, paginaHistorial, sectorPersonal, usuario]);

  const pedidosVisibles = useMemo(() => {
    if (!esMozo) return pedidos;

    const estadosDeCuenta = new Set([
      'cuenta_solicitada',
      'cuenta_entregada',
      'pago_pendiente_confirmacion',
    ]);
    const agrupados = new Map<string, Pedido>();
    const individuales: Pedido[] = [];

    pedidos.forEach((pedido) => {
      if (!pedido.lista_espera_id || !estadosDeCuenta.has(pedido.estado)) {
        individuales.push(pedido);
        return;
      }

      const clave = `${pedido.lista_espera_id}:${pedido.estado}`;
      const anterior = agrupados.get(clave);
      if (!anterior) {
        agrupados.set(clave, pedido);
        return;
      }

      agrupados.set(clave, {
        ...anterior,
        subtotal: Number(anterior.subtotal) + Number(pedido.subtotal),
        total_final: Number(anterior.total_final) + Number(pedido.total_final),
        descuento_jugado: anterior.descuento_jugado || pedido.descuento_jugado,
        items_pedido: [...(anterior.items_pedido ?? []), ...(pedido.items_pedido ?? [])],
      });
    });

    return [...individuales, ...agrupados.values()]
      .sort((pedidoA, pedidoB) => pedidoB.created_at.localeCompare(pedidoA.created_at));
  }, [esMozo, pedidos]);
  const gruposPedidosMesa = useMemo<GrupoPedidosMesa[]>(() => {
    const grupos = new Map<string, GrupoPedidosMesa>();
    pedidosVisibles.forEach((pedido) => {
      const numeroMesa = pedido.mesa?.numero ?? null;
      const clave = numeroMesa === null ? pedido.mesa_id : String(numeroMesa);
      const grupo = grupos.get(clave);
      if (grupo) {
        grupo.pedidos.push(pedido);
      } else {
        grupos.set(clave, { clave, numeroMesa, pedidos: [pedido] });
      }
    });
    return [...grupos.values()].sort((grupoA, grupoB) => {
      const fechaA = grupoA.pedidos[0]?.created_at ?? '';
      const fechaB = grupoB.pedidos[0]?.created_at ?? '';
      return fechaB.localeCompare(fechaA);
    });
  }, [pedidosVisibles]);
  const pedidoInicioCliente = pedidos.find((pedido) =>
    estadiaActual
      ? pedido.lista_espera_id === estadiaActual.id
      : true,
  );



  useEffect(() => {
    if ((!modoInicioSector && !modoInicioCliente && !modoInicioMozo) || !usuario?.id) return undefined;

    void Promise.resolve().then(cargarPedidos);
    const canal = supabase
      .channel(`home_pedidos_${perfil}_${usuario.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => {
        void cargarPedidos();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items_pedido' }, () => {
        void cargarPedidos();
      })
      .subscribe();

    return () => { void supabase.removeChannel(canal); };
  }, [cargarPedidos, modoInicioCliente, modoInicioMozo, modoInicioSector, perfil, usuario]);

  useFocusEffect(useCallback(() => {
    if (modoInicioSector || modoInicioCliente || modoInicioMozo) return undefined;
    void cargarPedidos();
    if (!usuario?.id) return undefined;

    const canal = supabase
      .channel(`pedidos_${perfil}_${usuario.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => {
        void cargarPedidos();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items_pedido' }, () => {
        void cargarPedidos();
      })
      .subscribe();

    return () => { void supabase.removeChannel(canal); };
  }, [cargarPedidos, modoInicioCliente, modoInicioMozo, modoInicioSector, perfil, usuario]));


  const cambiarEstado = async (
    pedido: Pedido,
    nuevoEstado: 'rechazado' | 'confirmado' | 'listo_para_entregar' | 'entregado' | 'recibido',
    motivo?: string,
  ): Promise<boolean> => {
    if (pedidoEnProceso) return false;
    setPedidoEnProceso(pedido.id);
    try {
      let actualizacion = supabase
        .from('pedidos')
        .update({ estado: nuevoEstado })
        .eq('id', pedido.id);
      if (pedido.estado) actualizacion = actualizacion.eq('estado', pedido.estado);
      const { data, error } = await actualizacion.select('id').maybeSingle();
      if (error) throw error;
      if (!data) {
        modalInformativo('Pedido actualizado', 'Otra persona ya respondió este pedido. Actualizamos la lista.');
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
        if (nuevoEstado === 'confirmado' && perfiles.length) {
          void notificarPerfiles(perfiles, {
            titulo: `Pedido confirmado · Mesa ${pedido.mesa?.numero ?? ''}`,
            mensaje: 'Hay productos nuevos para preparar en tu sector.',
            datos: { tipo: 'pedido_confirmado', pedido_id: pedido.id },
          }).catch((error: unknown) => console.warn('No se pudo notificar a los sectores:', error));
        }

        const avisos: Partial<Record<typeof nuevoEstado, { destinatario: 'cliente' | 'mozo'; titulo: string; mensaje: string }>> = {
          confirmado: { destinatario: 'cliente', titulo: 'Pedido confirmado', mensaje: 'El mozo confirmó tu pedido.' },
          entregado: { destinatario: 'cliente', titulo: 'Pedido entregado', mensaje: 'El mozo entregó tu pedido en la mesa.' },
          recibido: { destinatario: 'mozo', titulo: 'Pedido recibido', mensaje: `El cliente confirmó la recepción en la mesa ${pedido.mesa?.numero ?? ''}.` },
        };
        const aviso = avisos[nuevoEstado];
        if (aviso?.destinatario === 'mozo') {
          void notificarPerfiles(['mozo'], {
            titulo: `${aviso.titulo} · Mesa ${pedido.mesa?.numero ?? ''}`,
            mensaje: aviso.mensaje,
            datos: { tipo: nuevoEstado, pedido_id: pedido.id },
          }).catch((error: unknown) => console.warn('No se pudo notificar al mozo:', error));
        } else if (aviso) {
          void notificarUsuario(pedido.cliente_id, {
            titulo: `${aviso.titulo} · Mesa ${pedido.mesa?.numero ?? ''}`,
            mensaje: aviso.mensaje,
            datos: { tipo: nuevoEstado, pedido_id: pedido.id },
          }).catch((error: unknown) => console.warn('No se pudo notificar al cliente:', error));
        }
      }
      await cargarPedidos();
      return true;
    } catch (error) {
      console.error('Error actualizando pedido:', error);
      modalInformativo('No se pudo actualizar el pedido', 'El estado no cambió. Revisá la conexión e intentá nuevamente.');
      return false;
    } finally {
      setPedidoEnProceso(null);
    }
  };

  const marcarItemListo = async (itemId: string, pedidoId: string) => {
    if (itemEnProceso) return;
    setItemEnProceso(itemId);

    try {
      const { error: errorActualizacion } = await supabase
        .from('items_pedido')
        .update({ estado: 'listo' })
        .eq('id', itemId);
      if (errorActualizacion) throw errorActualizacion;

      const { data: items, error: errorItems } = await supabase
        .from('items_pedido')
        .select('estado')
        .eq('pedido_id', pedidoId);
      if (errorItems) throw errorItems;

      const todosListos = Boolean(items?.length) && items.every((item) => item.estado === 'listo');

      if (todosListos) {
        const actualizado = await cambiarEstado({ id: pedidoId } as Pedido, 'listo_para_entregar');
        if (actualizado) {
          void notificarPerfiles(['mozo'], {
            titulo: '¡Pedido completo!',
            mensaje: 'Cocina y bar finalizaron. Listo para entregar a la mesa.',
            datos: { tipo: 'pedido_listo', pedido_id: pedidoId },
          }).catch((error: unknown) => console.warn('No se pudo notificar al mozo:', error));
        }
      } else {
        await cargarPedidos();
      }
    } catch (error) {
      console.error('Error al marcar ítem como listo:', error);
      modalInformativo('No se pudo confirmar la preparación', 'Actualizá la lista para verificar el estado y, si sigue pendiente, intentá nuevamente.');
    } finally {
      setItemEnProceso(null);
    }
  };

  const confirmarItemListo = (linea: ItemPedido, pedido: Pedido) => {
    const nombreProducto = linea.producto?.nombre ?? 'Producto';
    modalService.show({
      title: '¿Preparación terminada?',
      message: `Confirma que ${linea.cantidad}× ${nombreProducto} está listo.`,
      confirmText: 'Sí, está listo',
      cancelText: 'No, aún no',
      onConfirm: () => void marcarItemListo(linea.id, pedido.id),
    });
  };


  const abrirSolicitudModificacion = (pedido: Pedido) => {
    setPedidoParaRechazar(pedido);
    setMotivoModificacion('');
    setModalRechazoVisible(true);
  };

  const confirmarSolicitudModificacion = async () => {
    if (!pedidoParaRechazar || !motivoModificacion.trim()) {
      modalInformativo('Falta el detalle', 'Indicá qué debe modificar el cliente antes de enviar la solicitud.');
      return;
    }
    const enviado = await cambiarEstado(pedidoParaRechazar, 'rechazado', motivoModificacion);
    if (enviado) {
      setModalRechazoVisible(false);
      setPedidoParaRechazar(null);
      setMotivoModificacion('');
    }
  };

  const abrirCuenta = async () => {
    if (!estadiaActual || !usuario?.id) {
      modalInformativo('No hay una estadía activa', 'Volvé a vincularte con la mesa antes de solicitar la cuenta.');
      return;
    }
    setCargandoCuenta(true);
    setPorcentajePropina(null);
    setCuentaVisible(true);
    const { data, error } = await supabase
      .from('pedidos')
      .select('id, mesa_id, cliente_id, lista_espera_id, estado, subtotal, descuento_jugado, descuento_porcentaje, propina_porcentaje, total_final, created_at, mesa:mesas(numero), items_pedido(id, cantidad, precio_unitario, sector, estado, producto:productos(nombre))')
      .eq('lista_espera_id', estadiaActual.id)
      .eq('estado', 'recibido')
      .order('created_at', { ascending: true });
    setCargandoCuenta(false);
    if (error) {
      console.error('Error cargando el detalle de la cuenta:', error);
      setCuentaVisible(false);
      modalInformativo('No se pudo preparar la cuenta', 'Revisá la conexión e intentá nuevamente.');
      return;
    }
    setPedidosCuenta((data ?? []) as unknown as Pedido[]);
    if (!data?.length) {
      setCuentaVisible(false);
      modalInformativo('No hay pedidos para cobrar', 'La cuenta se habilita cuando todos los pedidos de la estadía fueron recibidos.');
    }
  };

  const procesarQrPropina = (contenido: string) => {
    setEscaneandoPropina(false);
    const coincidencia = contenido.trim().toLowerCase().match(/^trycatcheros:propina:(0|5|10|15|20)$/);
    const porcentaje = coincidencia ? Number(coincidencia[1]) : null;
    if (porcentaje === null) {
      modalInformativo('Código QR no válido', 'Escaneá uno de los códigos QR oficiales de propina.');
      return;
    }
    setPorcentajePropina(porcentaje);
  };

  const solicitarCuenta = async () => {
    if (!usuario?.id || !estadiaActual || porcentajePropina === null || !pedidosCuenta.length || pedidoEnProceso) return;
    setPedidoEnProceso(pedidosCuenta[0].id);
    try {
      const { data, error } = await supabase.rpc('solicitar_cuenta_estadia', {
        p_lista_espera_id: estadiaActual.id,
        p_cliente_id: usuario.id,
        p_propina_porcentaje: porcentajePropina,
      });
      if (error) throw error;
      setCuentaVisible(false);
      void notificarPerfiles(['mozo'], {
        titulo: `Solicitan la cuenta · Mesa ${pedidosCuenta[0].mesa?.numero ?? ''}`,
        mensaje: `El cliente solicitó la cuenta para ${Number(data)} pedidos.`,
        datos: { tipo: 'cuenta_solicitada', pedido_id: pedidosCuenta[0].id, lista_espera_id: estadiaActual.id },
      }).catch((notificationError: unknown) => console.warn('No se pudo notificar al mozo:', notificationError));
      await cargarPedidos();
      modalInformativo('Solicitud enviada', 'El mozo recibió el aviso para acercar la cuenta.');
    } catch (error) {
      console.error('No se pudo solicitar la cuenta:', error);
      modalInformativo('No se pudo solicitar la cuenta', 'Revisá la conexión y que todos los pedidos estén recibidos.');
    } finally {
      setPedidoEnProceso(null);
    }
  };

  const entregarCuenta = async (pedido: Pedido) => {
    if (!pedido.lista_espera_id || pedidoEnProceso) return;
    setPedidoEnProceso(pedido.id);
    try {
      const { error } = await supabase.rpc('entregar_cuenta_estadia', {
        p_lista_espera_id: pedido.lista_espera_id,
        p_mozo_id: usuario?.id,
      });
      if (error) throw error;
      void notificarUsuario(pedido.cliente_id, {
        titulo: `Cuenta entregada · Mesa ${pedido.mesa?.numero ?? ''}`,
        mensaje: 'Ya podés confirmar el pago desde Mis pedidos.',
        datos: { tipo: 'cuenta_entregada', lista_espera_id: pedido.lista_espera_id },
      }).catch((notificationError: unknown) => console.warn('No se pudo notificar al cliente:', notificationError));
      await cargarPedidos();
    } catch (error) {
      console.error('No se pudo entregar la cuenta:', error);
      modalInformativo('No se pudo entregar la cuenta', 'Actualizá los pedidos e intentá nuevamente.');
    } finally {
      setPedidoEnProceso(null);
    }
  };

  const informarPago = async (pedido: Pedido) => {
    if (!pedido.lista_espera_id || !usuario?.id || pedidoEnProceso) return;
    setPedidoEnProceso(pedido.id);
    try {
      const { error } = await supabase.rpc('cliente_informa_pago_estadia', {
        p_lista_espera_id: pedido.lista_espera_id,
        p_cliente_id: usuario.id,
      });
      if (error) throw error;
      pagoPlayer.seekTo(0);
      pagoPlayer.play();
      void notificarPerfiles(['mozo', ...perfilesDeCierre], {
        titulo: `Pago informado · Mesa ${pedido.mesa?.numero ?? ''}`,
        mensaje: 'El cliente informó que pagó. Confirmá la recepción del pago.',
        datos: { tipo: 'pago_pendiente_confirmacion', lista_espera_id: pedido.lista_espera_id },
      }).catch((notificationError: unknown) => console.warn('No se pudo notificar el pago:', notificationError));
      await cargarPedidos();
      modalInformativo(
        'Pago informado',
        'Pagaste tus pedidos. Cuando el mozo confirme la recepción, podrás verlos en tu historial.',
      );
    } catch (error) {
      console.error('No se pudo informar el pago:', error);
      modalInformativo('No se pudo informar el pago', 'Actualizá el pedido e intentá nuevamente.');
    } finally {
      setPedidoEnProceso(null);
    }
  };

  const confirmarInformarPago = (pedido: Pedido) => {
    modalService.show({
      title: 'Confirmar pago',
      message: '¿Confirmás que ya pagaste el total de la cuenta?',
      confirmText: 'Sí, ya pagué',
      cancelText: 'Volver',
      onConfirm: () => void informarPago(pedido),
    });
  };

  const confirmarPago = async (pedido: Pedido) => {
    if (!pedido.lista_espera_id || !usuario?.id || pedidoEnProceso) return;
    setPedidoEnProceso(pedido.id);
    try {
      const { error } = await supabase.rpc('confirmar_pago_y_liberar_estadia', {
        p_lista_espera_id: pedido.lista_espera_id,
        p_mozo_id: usuario.id,
      });
      if (error) throw error;
      void Promise.all([
        notificarUsuario(pedido.cliente_id, {
          titulo: `Pago confirmado · Mesa ${pedido.mesa?.numero ?? ''}`,
          mensaje: 'El mozo confirmó la recepción del pago. La mesa quedó liberada.',
          datos: { tipo: 'pagado', lista_espera_id: pedido.lista_espera_id },
        }),
        notificarPerfiles(perfilesDeCierre, {
          titulo: `Pago confirmado · Mesa ${pedido.mesa?.numero ?? ''}`,
          mensaje: 'El mozo confirmó el pago y la mesa quedó liberada.',
          datos: { tipo: 'pagado', lista_espera_id: pedido.lista_espera_id },
        }),
      ]).catch((notificationError: unknown) => console.warn('No se pudo notificar la confirmación:', notificationError));
      await cargarPedidos();
    } catch (error) {
      console.error('No se pudo confirmar el pago:', error);
      modalInformativo('No se pudo confirmar el pago', 'La mesa no se liberó. Revisá el pedido e intentá nuevamente.');
    } finally {
      setPedidoEnProceso(null);
    }
  };

  const enviarEncuesta = async () => {
    if (!usuario?.id || !idEstadia || enviandoEncuesta) return;
    if ([respuestasEncuesta.general, respuestasEncuesta.comida, respuestasEncuesta.atencion, respuestasEncuesta.ambiente].some((valor) => valor < 1) || respuestasEncuesta.recomendacion < 0) {
      modalInformativo('Encuesta incompleta', 'Respondé todas las preguntas antes de enviarla.');
      return;
    }
    setEnviandoEncuesta(true);
    try {
      const { data: guardada, error } = await supabase.rpc('responder_encuesta', {
        p_cliente_id: usuario.id,
        p_lista_espera_id: idEstadia,
        p_calificacion: respuestasEncuesta.general,
        p_calificacion_comida: respuestasEncuesta.comida,
        p_calificacion_atencion: respuestasEncuesta.atencion,
        p_calificacion_ambiente: respuestasEncuesta.ambiente,
        p_recomendacion: respuestasEncuesta.recomendacion,
        p_comentario: comentarioEncuesta.trim() || null,
      });
      if (error) throw error;
      if (!guardada) {
        mostrarEncuestaCompletada();
        setEncuestaVisible(false);
        modalInformativo('Encuesta completada', 'Ya enviaste una respuesta durante esta visita.');
        return;
      }
      mostrarEncuestaCompletada();
      setEncuestaVisible(false);
      setRespuestasEncuesta({ general: 0, comida: 0, atencion: 0, ambiente: 0, recomendacion: -1 });
      setComentarioEncuesta('');
      modalInformativo('¡Gracias!', 'Tu respuesta quedó registrada para esta visita.');
    } catch (error) {
      console.error('No se pudo guardar la encuesta:', error);
      modalInformativo('No se pudo enviar', 'Revisá la conexión e intentá nuevamente.');
    } finally {
      setEnviandoEncuesta(false);
    }
  };

  const editarPedido = async (pedido: Pedido) => {
    const { data: mesa, error } = await supabase.from('mesas').select('numero').eq('id', pedido.mesa_id).single();
    if (error) {
      modalInformativo('No se pudo abrir el pedido', 'No encontramos la mesa asociada.');
      return;
    }
    navigation.navigate('Menu', { numeroMesa: String(mesa.numero), editarPedidoId: pedido.id });
  };

  const renderPedido = ({ item: pedido }: { item: Pedido }) => {
    const lineas = (pedido.items_pedido ?? []).filter((linea) => !sectorPersonal || linea.sector === sectorPersonal);
    const estado = pedido.estado;
    const tieneDescuento = pedido.descuento_jugado && Number(pedido.descuento_porcentaje) > 0;
    const totalConDescuento = tieneDescuento
      ? Number(pedido.subtotal) * (100 - Number(pedido.descuento_porcentaje)) / 100
      : Number(pedido.total_final);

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
        </View>
        {!sectorPersonal && (
          <Text style={[styles.status, estado === 'rechazado' && styles.statusRejected]}>
            {etiquetaEstado[estado] ?? estado}
          </Text>
        )}
        {!sectorPersonal && pedido.descuento_jugado && (
          <View style={styles.discountBanner}>
            <Ionicons name="trophy-outline" size={18} color="#173F35" />
            <View style={styles.discountCopy}>
              <Text style={styles.discountTitle}>Descuento aplicado</Text>
              <Text style={styles.discountDescription}>
                Tenés un {pedido.descuento_porcentaje}% de descuento por ganar un juego.
              </Text>
            </View>
          </View>
        )}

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


              {sectorPersonal && (linea.estado === 'listo' ? (
                <View style={[styles.readyButton, styles.readyButtonCompleted]}>
                  <Ionicons name="checkmark" size={16} color="#FFF7ED" />
                  <Text style={[styles.readyButtonText, styles.readyButtonCompletedText]}>Realizado</Text>
                </View>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Finalizar preparación de ${linea.producto?.nombre ?? 'producto'}`}
                  disabled={itemEnProceso === linea.id}
                  style={[styles.readyButton, itemEnProceso === linea.id && styles.disabledButton]}
                  onPress={() => confirmarItemListo(linea, pedido)}
                >
                  {itemEnProceso === linea.id
                    ? <ActivityIndicator color="#24100B" size="small" />
                    : <Ionicons name="time-outline" size={16} color="#24100B" />}
                  <Text style={styles.readyButtonText}>Finalizar</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        {/* --- TOTAL (Oculto para sectores) --- */}
        {!sectorPersonal && (
          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>{tieneDescuento ? 'Total con descuento' : 'Total del pedido'}</Text>
              {tieneDescuento && (
                <Text style={styles.originalTotal}>Subtotal: {formatearPrecio(pedido.subtotal)}</Text>
              )}
            </View>
            <Text style={styles.totalValue}>{formatearPrecio(totalConDescuento)}</Text>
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

        {esMozo && estado === 'cuenta_solicitada' && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.confirmButton]}
              disabled={pedidoEnProceso === pedido.id}
              onPress={() => void entregarCuenta(pedido)}
            >
              {pedidoEnProceso === pedido.id ? <ActivityIndicator color="#FFF7ED" /> : <>
                <Ionicons name="receipt-outline" size={18} color="#FFF7ED" />
                <Text style={styles.actionText}>Entregar cuenta</Text>
              </>}
            </Pressable>
          </View>
        )}

        {esMozo && estado === 'pago_pendiente_confirmacion' && (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              style={[styles.actionButton, styles.confirmButton]}
              disabled={pedidoEnProceso === pedido.id}
              onPress={() => void confirmarPago(pedido)}
            >
              {pedidoEnProceso === pedido.id ? <ActivityIndicator color="#FFF7ED" /> : <>
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFF7ED" />
                <Text style={styles.actionText}>Confirmar recepción del pago</Text>
              </>}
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
        {esClienteRegistrado && ['confirmado', 'listo_para_entregar', 'entregado', 'recibido'].includes(estado) && (
          <View style={styles.games}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={juegosDesplegados ? 'Ocultar juegos' : 'Mostrar juegos'}
              accessibilityState={{ expanded: juegosDesplegados }}
              style={styles.gamesHeader}
              onPress={() => setJuegosDesplegados((desplegados) => !desplegados)}
            >
              <Text style={styles.gamesTitle}>Juegos</Text>
              <Ionicons
                name={juegosDesplegados ? 'chevron-up' : 'chevron-down'}
                size={22}
                color="#E9C46A"
              />
            </Pressable>
            <Animated.View
              pointerEvents={juegosDesplegados ? 'auto' : 'none'}
              style={[
                styles.gameButtonsAnimated,
                {
                  maxHeight: animacionJuegos.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 110],
                  }),
                  opacity: animacionJuegos,
                },
              ]}
            >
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
                    onPress={() => {
                      if (juego.label === 'Fácil') navigation.navigate('JuegoAhorcado', { pedidoId: pedido.id });
                      if (juego.label === 'Intermedio') navigation.navigate('JuegoMemotest', { pedidoId: pedido.id });
                      if (juego.label === 'Difícil') navigation.navigate('JuegoAtrapaPedidos', { pedidoId: pedido.id });
                    }}
                  >
                    <Ionicons name={juego.icon} size={20} color="#E9C46A" />
                    <Text style={styles.gameLabel}>{juego.label}{"\n"}(- {juego.discount})</Text>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          </View>
        )}

        {esCliente && estado === 'recibido' && (
          <View style={styles.stayActions}>
            {idEstadia && (!encuestaRespondida || mostrarFeedbackEncuesta) && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: encuestaRespondida }}
                style={[
                  styles.stayActionButton,
                  encuestaRespondida ? styles.surveyCompletedButton : styles.surveyButton,
                ]}
                disabled={encuestaRespondida}
                onPress={() => setEncuestaVisible(true)}
              >
                {encuestaRespondida && (
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.surveyProgressFill,
                      {
                        width: progresoEncuesta.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0%', '100%'],
                        }),
                      },
                    ]}
                  />
                )}
                <View style={styles.stayActionContent}>
                  <Ionicons
                    name={encuestaRespondida ? 'checkmark-circle-outline' : 'chatbox-ellipses-outline'}
                    size={19}
                    color="#FFF7ED"
                  />
                  <Text style={styles.actionText}>
                    {encuestaRespondida ? 'Encuesta completada' : 'Acceder a la encuesta'}
                  </Text>
                </View>
              </Pressable>
            )}
          </View>
        )}

      </View>
    );
  };

  const actualizarAnchoCarrusel = (event: LayoutChangeEvent) => {
    setAnchoCarrusel(event.nativeEvent.layout.width);
  };

  const actualizarIndiceCarrusel = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const anchoPagina = event.nativeEvent.layoutMeasurement.width;
    if (anchoPagina > 0) {
      const nuevoIndice = Math.round(event.nativeEvent.contentOffset.x / anchoPagina);
      setIndiceCarrusel((indiceActual) => indiceActual === nuevoIndice ? indiceActual : nuevoIndice);
    }
  };

  const titulo = esHistorialCliente ? 'Historial pedidos' : esMozo ? 'Pedidos por confirmar' : sectorPersonal ? `Pedidos · ${sectorPersonal}` : 'Mis pedidos';
  const textoVacio = esHistorialCliente
    ? 'Todavía no hay pedidos pagados.'
    : esMozo
    ? 'No hay pedidos esperando confirmación.'
    : sectorPersonal
      ? 'No hay productos pendientes de preparación.'
      : esCliente
        ? 'No tenés pedidos activos. Los pedidos pagados están en Historial pedidos.'
      : 'Cuando envíes un pedido, vas a poder seguirlo desde acá.';
  const subtotalCuenta = pedidosCuenta.reduce((total, pedido) => total + Number(pedido.subtotal), 0);
  const descuentoCuenta = pedidosCuenta.reduce((total, pedido) => total + (
    pedido.descuento_jugado
      ? Number(pedido.subtotal) * pedido.descuento_porcentaje / 100
      : 0
  ), 0);
  const netoCuenta = subtotalCuenta - descuentoCuenta;
  const propinaCuenta = porcentajePropina === null ? 0 : netoCuenta * porcentajePropina / 100;
  const totalCuenta = netoCuenta + propinaCuenta;
  const pedidosDeEstadia = estadiaActual
    ? pedidos.filter((pedido) => pedido.lista_espera_id === estadiaActual.id)
    : [];
  const cuentaEnCurso = pedidosDeEstadia.some((pedido) => [
    'cuenta_solicitada',
    'cuenta_entregada',
    'pago_pendiente_confirmacion',
    'pagado',
  ].includes(pedido.estado));
  const hayPedidosRecibidos = pedidosDeEstadia.some((pedido) => pedido.estado === 'recibido');
  const pedidosListosParaCuenta = pedidosDeEstadia.every((pedido) =>
    ['recibido', 'rechazado', 'cancelado'].includes(pedido.estado),
  );
  const mostrarBotonSolicitarCuenta = esCliente &&
    !esHistorialCliente &&
    !cuentaEnCurso &&
    hayPedidosRecibidos &&
    pedidosListosParaCuenta;
  const pedidoCuentaEntregada = pedidosDeEstadia.find((pedido) => pedido.estado === 'cuenta_entregada');
  const pagoListoParaInformar = pedidosDeEstadia.every((pedido) =>
    ['cuenta_entregada', 'rechazado', 'cancelado'].includes(pedido.estado),
  );
  const totalCuentaEntregada = pedidosDeEstadia
    .filter((pedido) => pedido.estado === 'cuenta_entregada')
    .reduce((total, pedido) => total + Number(pedido.total_final), 0);
  const mostrarBotonPagarCuenta = esCliente &&
    !esHistorialCliente &&
    Boolean(pedidoCuentaEntregada) &&
    pagoListoParaInformar;

  const contenidoIntegrado = modoInicioSector || modoInicioCliente || modoInicioMozo;

  return (
    <View
      style={[
        styles.container,
        modoInicioSector && styles.embeddedContainer,
        modoInicioCliente && styles.embeddedClientContainer,
        modoInicioMozo && styles.embeddedContainer,
      ]}
    >
      {!contenidoIntegrado && (
        <LinearGradient
          colors={['#A64B29', '#1A0804']}
          style={styles.fullScreenGradient}
        />
      )}
      {modoInicioCliente ? (
        <View style={styles.embeddedClientWrapper}>
          <View style={styles.embeddedHeader}>
            <Text style={styles.embeddedHeaderTitle}>Mi pedido</Text>
            {estadiaActual?.mesa?.numero !== undefined && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Consultar al mozo"
                style={styles.chatButton}
                onPress={() => setMesaChat(estadiaActual.mesa?.numero ?? null)}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={22} color="#FFF7ED" />
              </Pressable>
            )}
          </View>
          {cargando ? (
            <View style={styles.embeddedEmptyState}>
              <ActivityIndicator size="large" color="#F4A261" />
            </View>
          ) : pedidoInicioCliente ? (
            <View style={styles.embeddedClientOrder}>
              {renderPedido({ item: pedidoInicioCliente })}
            </View>
          ) : (
            <View style={styles.embeddedEmptyState}>
              <Ionicons name="receipt-outline" size={42} color="#F4A261" />
              <Text style={styles.emptyText}>{textoVacio}</Text>
            </View>
          )}
          {mostrarBotonSolicitarCuenta && (
            <Pressable
              accessibilityRole="button"
              style={styles.embeddedAccountButton}
              disabled={Boolean(pedidoEnProceso)}
              onPress={() => void abrirCuenta()}
            >
              {pedidoEnProceso
                ? <ActivityIndicator color="#FFF7ED" />
                : <>
                  <Ionicons name="receipt-outline" size={20} color="#FFF7ED" />
                  <Text style={styles.floatingAccountButtonText}>Solicitar cuenta</Text>
                </>}
            </Pressable>
          )}
          {mostrarBotonPagarCuenta && pedidoCuentaEntregada && (
            <Pressable
              accessibilityRole="button"
              style={[styles.embeddedAccountButton, styles.embeddedPaymentButton]}
              disabled={Boolean(pedidoEnProceso)}
              onPress={() => confirmarInformarPago(pedidoCuentaEntregada)}
            >
              {pedidoEnProceso
                ? <ActivityIndicator color="#FFF7ED" />
                : <>
                  <Ionicons name="card-outline" size={20} color="#FFF7ED" />
                  <Text style={styles.floatingAccountButtonText}>
                    Pagar cuenta · {formatearPrecio(totalCuentaEntregada)}
                  </Text>
                </>}
            </Pressable>
          )}
        </View>
      ) : modoInicioMozo ? (
        <View style={styles.embeddedWaiterWrapper}>
          <View style={styles.embeddedHeader}>
            <View style={styles.embeddedTitleGroup}>
              <Text style={styles.embeddedHeaderTitle}>Pedidos activos</Text>
              <View style={styles.embeddedCount}>
                <Text style={styles.embeddedCountText}>{pedidosVisibles.length}</Text>
              </View>
            </View>
            {gruposPedidosMesa.length > 0 && (
              <Text style={styles.embeddedPageIndicator}>
                {Math.min(indiceCarrusel, gruposPedidosMesa.length - 1) + 1} / {gruposPedidosMesa.length}
              </Text>
            )}
          </View>
          {cargando ? (
            <View style={styles.embeddedEmptyState}>
              <ActivityIndicator size="large" color="#F4A261" />
            </View>
          ) : gruposPedidosMesa.length ? (
            <View style={styles.carouselViewport}>
              <ScrollView
                horizontal
                pagingEnabled
                decelerationRate="fast"
                showsHorizontalScrollIndicator={false}
                onLayout={actualizarAnchoCarrusel}
                onScroll={actualizarIndiceCarrusel}
                scrollEventThrottle={16}
                style={{ width: anchoPaginaCarrusel }}
              >
                {gruposPedidosMesa.map((grupo) => (
                  <View key={grupo.clave} style={[styles.waiterMesaPage, { width: anchoPaginaCarrusel }]}>
                    <View style={styles.waiterMesaHeader}>
                      <Ionicons name="restaurant-outline" size={19} color="#F4A261" />
                      <Text style={styles.waiterMesaTitle}>
                        Mesa {grupo.numeroMesa ?? '—'}
                      </Text>
                      <Text style={styles.waiterMesaCount}>
                        {grupo.pedidos.length} {grupo.pedidos.length === 1 ? 'pedido' : 'pedidos'}
                      </Text>
                    </View>
                    <View style={styles.waiterMesaOrders}>
                      {grupo.pedidos.map((pedido) => (
                        <View key={pedido.id} style={styles.waiterOrderSpacing}>
                          {renderPedido({ item: pedido })}
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.homeEmptyState}>
              <View style={styles.homeEmptyIcon}>
                <Ionicons name="receipt-outline" size={48} color="#F4A261" />
              </View>
              <Text style={styles.homeEmptyTitle}>Todo al día</Text>
              <Text style={styles.homeEmptyText}>
                Los pedidos nuevos aparecerán acá cuando los clientes los envíen.
              </Text>
              <View style={styles.homeEmptyLive}>
                <View style={styles.liveStatusDot} />
                <Text style={styles.homeEmptyLiveText}>La lista se actualiza en  tiempo real</Text>
              </View>
            </View>
          )}
        </View>
      ) : modoInicioSector ? (
        <View style={styles.embeddedListWrapper}>
          <View style={styles.embeddedHeader}>
            <View style={styles.embeddedTitleGroup}>
              <Text style={styles.embeddedHeaderTitle}>Pedidos pendientes</Text>
              <View style={styles.embeddedCount}>
                <Text style={styles.embeddedCountText}>{pedidosVisibles.length}</Text>
              </View>
            </View>
            {pedidosVisibles.length > 0 && (
              <Text style={styles.embeddedPageIndicator}>
                {Math.min(indiceCarrusel, pedidosVisibles.length - 1) + 1} / {pedidosVisibles.length}
              </Text>
            )}
          </View>
          {cargando ? (
            <View style={styles.embeddedEmptyState}>
              <ActivityIndicator size="large" color="#F4A261" />
            </View>
          ) : pedidosVisibles.length ? (
            <View style={styles.carouselViewport}>
              <ScrollView
                horizontal
                pagingEnabled
                decelerationRate="fast"
                showsHorizontalScrollIndicator={false}
                onLayout={actualizarAnchoCarrusel}
                onScroll={actualizarIndiceCarrusel}
                scrollEventThrottle={16}
                style={{ width: anchoPaginaCarrusel }}
              >
                {pedidosVisibles.map((pedido) => (
                  <View key={pedido.id} style={{ width: anchoPaginaCarrusel }}>
                    {renderPedido({ item: pedido })}
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : (
            <View style={styles.homeEmptyState}>
              <View style={styles.homeEmptyIcon}>
                <Ionicons
                  name={sectorPersonal === 'bar' ? 'wine-outline' : 'restaurant-outline'}
                  size={48}
                  color="#F4A261"
                />
              </View>
              <Text style={styles.homeEmptyTitle}>Todo al día</Text>
              <Text style={styles.homeEmptyText}>
                {sectorPersonal === 'bar'
                  ? 'Los pedidos de bebidas aparecerán acá cuando el mozo los confirme.'
                  : 'Los pedidos de comida aparecerán acá cuando el mozo los confirme.'}
              </Text>
              <View style={styles.homeEmptyLive}>
                <View style={styles.liveStatusDot} />
                <Text style={styles.homeEmptyLiveText}>La lista se actualiza en tiempo real</Text>
              </View>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Volver">
            <Ionicons name="arrow-back" size={24} color="#FFF7ED" />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>{titulo}</Text>
            <Text style={styles.subtitle}>{esMozo ? 'Pedidos, entrega de cuentas y confirmación de pagos.' : 'Actualización en tiempo real'}</Text>
          </View>
          {esCliente && !esHistorialCliente && estadiaActual?.mesa?.numero !== undefined && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Consultar al mozo"
              style={styles.chatButton}
              onPress={() => {
                const numeroMesa = estadiaActual?.mesa?.numero;
                if (numeroMesa !== undefined) setMesaChat(numeroMesa);
              }}
            >
              <Ionicons name="chatbubble-ellipses-outline" size={22} color="#FFF7ED" />
            </Pressable>
          )}
        </View>
      )}

      {!contenidoIntegrado && (cargando ? <View style={styles.center}>
        <ActivityIndicator size="large" color="#F4A261" />
      </View> : <FlatList
        data={pedidosVisibles}
        keyExtractor={(pedido) => pedido.id}
        renderItem={renderPedido}
        contentContainerStyle={pedidosVisibles.length ? styles.listContent : styles.emptyList}
        // refreshControl={<RefreshControl refreshing={actualizando} onRefresh={() => { setActualizando(true); void cargarPedidos(); }} tintColor="#F4A261" />}
        ListEmptyComponent={<View style={styles.emptyState}>
          <Ionicons name="receipt-outline" size={48} color="#F4A261" />
          <Text style={styles.emptyText}>{textoVacio}</Text>
        </View>}
        ListFooterComponent={
          esHistorialCliente && totalPedidosHistorial > 0 ? (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ver pedidos más recientes"
                disabled={cargando || paginaHistorial === 0}
                style={[
                  styles.paginationButton,
                  (cargando || paginaHistorial === 0) && styles.paginationButtonDisabled,
                ]}
                onPress={() => {
                  setCargando(true);
                  setPaginaHistorial((pagina) => Math.max(0, pagina - 1));
                }}
              >
                <Ionicons name="chevron-back" size={18} color="#FFF7ED" />
                <Text style={styles.paginationButtonText}>Más recientes</Text>
              </Pressable>
              <Text style={styles.paginationLabel}>
                Página {paginaHistorial + 1} de {Math.ceil(totalPedidosHistorial / tamanioPaginaHistorial)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ver pedidos anteriores"
                disabled={
                  cargando ||
                  paginaHistorial + 1 >= Math.ceil(totalPedidosHistorial / tamanioPaginaHistorial)
                }
                style={[
                  styles.paginationButton,
                  (cargando ||
                    paginaHistorial + 1 >= Math.ceil(totalPedidosHistorial / tamanioPaginaHistorial)) &&
                    styles.paginationButtonDisabled,
                ]}
                onPress={() => {
                  setCargando(true);
                  setPaginaHistorial((pagina) => pagina + 1);
                }}
              >
                <Text style={styles.paginationButtonText}>Anteriores</Text>
                <Ionicons name="chevron-forward" size={18} color="#FFF7ED" />
              </Pressable>
            </View>
          ) : null
        }
      />)}

      {!modoInicioCliente && mostrarBotonSolicitarCuenta && (
        <Pressable
          accessibilityRole="button"
          style={styles.floatingAccountButton}
          disabled={Boolean(pedidoEnProceso)}
          onPress={() => void abrirCuenta()}
        >
          {pedidoEnProceso
            ? <ActivityIndicator color="#FFF7ED" />
            : <>
              <Ionicons name="receipt-outline" size={20} color="#FFF7ED" />
              <Text style={styles.floatingAccountButtonText}>Solicitar cuenta</Text>
            </>}
        </Pressable>
      )}

      {!modoInicioCliente && mostrarBotonPagarCuenta && pedidoCuentaEntregada && (
        <Pressable
          accessibilityRole="button"
          style={[styles.floatingAccountButton, styles.floatingPaymentButton]}
          disabled={Boolean(pedidoEnProceso)}
          onPress={() => confirmarInformarPago(pedidoCuentaEntregada)}
        >
          {pedidoEnProceso
            ? <ActivityIndicator color="#FFF7ED" />
            : <>
              <Ionicons name="card-outline" size={20} color="#FFF7ED" />
              <Text style={styles.floatingAccountButtonText}>
                Pagar cuenta · {formatearPrecio(totalCuentaEntregada)}
              </Text>
            </>}
        </Pressable>
      )}

      <Modal
        visible={cuentaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCuentaVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.accountModal}>
            <View style={styles.modalHeading}>
              <View style={styles.modalIcon}>
                <Ionicons name="receipt-outline" size={22} color="#FFF7ED" />
              </View>
              <View style={styles.modalTitleGroup}>
                <Text style={styles.modalTitle}>Detalle de la cuenta</Text>
                <Text style={styles.modalSubtitle}>Mesa {pedidosCuenta[0]?.mesa?.numero ?? '—'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar cuenta"
                style={styles.modalClose}
                onPress={() => setCuentaVisible(false)}
              >
                <Ionicons name="close" size={22} color="#FFF7ED" />
              </Pressable>
            </View>
            {cargandoCuenta ? (
              <View style={styles.accountLoading}>
                <ActivityIndicator size="large" color="#F4A261" />
              </View>
            ) : (
              <ScrollView style={styles.accountScroll} showsVerticalScrollIndicator={false}>
                {pedidosCuenta.map((pedido, index) => (
                  <View key={pedido.id} style={styles.accountOrder}>
                    <Text style={styles.accountOrderTitle}>Pedido {index + 1}</Text>
                    {(pedido.items_pedido ?? []).map((linea) => (
                      <View key={linea.id} style={styles.accountItem}>
                        <Text style={styles.accountItemText}>
                          {linea.cantidad}× {linea.producto?.nombre ?? 'Producto'} · {formatearPrecio(linea.precio_unitario)} c/u
                        </Text>
                        <Text style={styles.accountItemPrice}>
                          {formatearPrecio(Number(linea.precio_unitario) * linea.cantidad)}
                        </Text>
                      </View>
                    ))}
                    <View style={styles.accountSubtotal}>
                      <Text style={styles.accountItemText}>Subtotal</Text>
                      <Text style={styles.accountItemPrice}>{formatearPrecio(pedido.subtotal)}</Text>
                    </View>
                  </View>
                ))}
                <View style={styles.accountTotals}>
                  <View style={styles.accountItem}>
                    <Text style={styles.accountItemText}>Subtotal de pedidos</Text>
                    <Text style={styles.accountItemPrice}>{formatearPrecio(subtotalCuenta)}</Text>
                  </View>
                  {descuentoCuenta > 0 && (
                    <View style={styles.accountItem}>
                      <Text style={styles.accountDiscountText}>Descuentos de juegos</Text>
                      <Text style={styles.accountDiscountText}>−{formatearPrecio(descuentoCuenta)}</Text>
                    </View>
                  )}
                  <View style={styles.accountItem}>
                    <Text style={styles.accountItemText}>Propina {porcentajePropina === null ? '' : `(${porcentajePropina}%)`}</Text>
                    <Text style={styles.accountItemPrice}>{formatearPrecio(propinaCuenta)}</Text>
                  </View>
                  <View style={styles.accountGrandTotal}>
                    <Text style={styles.accountGrandTotalLabel}>TOTAL A ABONAR</Text>
                    <Text style={styles.accountGrandTotalValue}>{formatearPrecio(totalCuenta)}</Text>
                  </View>
                </View>
                <Text style={styles.tipQrTitle}>Escanea el QR correspondiente a tu propina</Text>
                <View style={styles.tipQrGrid}>
                  {porcentajesPropina.map((opcion) => (
                    <View key={opcion.porcentaje} style={styles.tipQrItem}>
                      <Text style={styles.tipQrLabel}>{opcion.etiqueta}</Text>
                      <Text style={styles.tipQrPercent}>{opcion.porcentaje}%</Text>
                    </View>
                  ))}
                </View>
                <Pressable
                  accessibilityRole="button"
                  style={styles.scanTipButton}
                  onPress={() => setEscaneandoPropina(true)}
                >
                  <Ionicons name="scan-outline" size={20} color="#FFF7ED" />
                  <Text style={styles.actionText}>
                    {porcentajePropina === null ? 'Escanear QR de propina' : `Propina seleccionada: ${porcentajePropina}%`}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={porcentajePropina === null || cargandoCuenta || Boolean(pedidoEnProceso)}
                  style={[styles.submitAccountButton, (porcentajePropina === null || cargandoCuenta || Boolean(pedidoEnProceso)) && styles.disabledButton]}
                  onPress={() => void solicitarCuenta()}
                >
                  {pedidoEnProceso && pedidoEnProceso === pedidosCuenta[0]?.id
                    ? <ActivityIndicator color="#FFF7ED" />
                    : <>
                      <Ionicons name="receipt-outline" size={18} color="#FFF7ED" />
                      <Text style={styles.actionText}>Solicitar cuenta · {formatearPrecio(totalCuenta)}</Text>
                    </>}
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
      <QRScannerModal
        visible={escaneandoPropina}
        onClose={() => setEscaneandoPropina(false)}
        onScan={procesarQrPropina}
      />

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

      <Modal
        visible={encuestaVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEncuestaVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.surveyModal}>
            <View style={styles.modalHeading}>
              <View style={styles.modalIcon}>
                <Ionicons name="star-outline" size={22} color="#FFF7ED" />
              </View>
              <View style={styles.modalTitleGroup}>
                <Text style={styles.modalTitle}>¿Cómo estuvo tu experiencia?</Text>
                <Text style={styles.modalSubtitle}>Una respuesta por visita</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar encuesta"
                style={styles.modalClose}
                onPress={() => setEncuestaVisible(false)}
              >
                <Ionicons name="close" size={22} color="#FFF7ED" />
              </Pressable>
            </View>
            <ScrollView style={styles.surveyScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.reasonLabel}>Experiencia general</Text>
              <View style={styles.ratingButtons}>
                {[1, 2, 3, 4, 5].map((valor) => (
                  <Pressable
                    key={valor}
                    accessibilityRole="button"
                    accessibilityLabel={`${valor} de 5 estrellas`}
                    onPress={() => setRespuestasEncuesta((actual) => ({ ...actual, general: valor }))}
                  >
                    <Ionicons
                      name={valor <= respuestasEncuesta.general ? 'star' : 'star-outline'}
                      size={34}
                      color="#E9C46A"
                    />
                  </Pressable>
                ))}
              </View>
              <Text style={styles.reasonLabel}>Calidad de la comida</Text>
              <View style={styles.ratingButtons}>
                {[1, 2, 3, 4, 5].map((valor) => (
                  <Pressable
                    key={valor}
                    accessibilityRole="button"
                    accessibilityLabel={`Comida: ${valor} de 5`}
                    onPress={() => setRespuestasEncuesta((actual) => ({ ...actual, comida: valor }))}
                  >
                    <Ionicons
                      name={valor <= respuestasEncuesta.comida ? 'restaurant' : 'restaurant-outline'}
                      size={28}
                      color="#F4A261"
                    />
                  </Pressable>
                ))}
              </View>
              <Text style={styles.reasonLabel}>Atención del personal</Text>
              <View style={styles.surveyOptions}>
                {['Mala', 'Regular', 'Buena', 'Muy buena', 'Excelente'].map((etiqueta, indice) => {
                  const valor = indice + 1;
                  return (
                    <Pressable
                      key={etiqueta}
                      accessibilityRole="button"
                      style={[styles.surveyOption, respuestasEncuesta.atencion === valor && styles.surveyOptionSelected]}
                      onPress={() => setRespuestasEncuesta((actual) => ({ ...actual, atencion: valor }))}
                    >
                      <Text style={styles.surveyOptionText}>{etiqueta}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.reasonLabel}>Ambiente del restaurante</Text>
              <View style={styles.surveyOptions}>
                {['Incómodo', 'Regular', 'Agradable', 'Muy agradable', 'Excelente'].map((etiqueta, indice) => {
                  const valor = indice + 1;
                  return (
                    <Pressable
                      key={etiqueta}
                      accessibilityRole="button"
                      style={[styles.surveyOption, respuestasEncuesta.ambiente === valor && styles.surveyOptionSelected]}
                      onPress={() => setRespuestasEncuesta((actual) => ({ ...actual, ambiente: valor }))}
                    >
                      <Text style={styles.surveyOptionText}>{etiqueta}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.reasonLabel}>¿Qué tan probable es que nos recomiendes?</Text>
              <View style={styles.recommendationOptions}>
                {Array.from({ length: 11 }, (_, valor) => (
                  <Pressable
                    key={valor}
                    accessibilityRole="button"
                    accessibilityLabel={`Recomendación ${valor} de 10`}
                    style={[styles.recommendationOption, respuestasEncuesta.recomendacion === valor && styles.recommendationOptionSelected]}
                    onPress={() => setRespuestasEncuesta((actual) => ({ ...actual, recomendacion: valor }))}
                  >
                    <Text style={styles.recommendationOptionText}>{valor}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                accessibilityLabel="Comentario opcional"
                multiline
                maxLength={500}
                placeholder="Dejanos un comentario (opcional)"
                placeholderTextColor="#A98270"
                value={comentarioEncuesta}
                onChangeText={setComentarioEncuesta}
                style={styles.reasonInput}
                textAlignVertical="top"
              />
            </ScrollView>
            <Pressable
              accessibilityRole="button"
              disabled={respuestasEncuesta.general < 1 || respuestasEncuesta.comida < 1 || respuestasEncuesta.atencion < 1 || respuestasEncuesta.ambiente < 1 || respuestasEncuesta.recomendacion < 0 || enviandoEncuesta}
              style={[styles.sendReasonButton, styles.submitSurveyButton, (respuestasEncuesta.general < 1 || respuestasEncuesta.comida < 1 || respuestasEncuesta.atencion < 1 || respuestasEncuesta.ambiente < 1 || respuestasEncuesta.recomendacion < 0 || enviandoEncuesta) && styles.disabledButton]}
              onPress={() => void enviarEncuesta()}
            >
              {enviandoEncuesta
                ? <ActivityIndicator color="#FFF7ED" />
                : <>
                  <Ionicons name="send-outline" size={17} color="#FFF7ED" />
                  <Text style={styles.actionText}>Enviar encuesta</Text>
                </>}
            </Pressable>
          </View>
        </View>
      </Modal>

      {mesaChat !== null && <ChatMozoModal
        visible
        numeroMesa={mesaChat}
        onClose={() => setMesaChat(null)}
      />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  fullScreenGradient: { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  embeddedContainer: { flex: 0, flexGrow: 0, marginTop: 0, width: '100%' },
  embeddedWaiterWrapper: { backgroundColor: 'rgba(18, 5, 3, 0.42)', borderColor: 'rgba(255, 255, 255, 0.16)', borderRadius: 20, borderWidth: 1, marginBottom: 20, minHeight: 370, padding: 16 },
  waiterMesaPage: { paddingHorizontal: 2 },
  waiterMesaHeader: { alignItems: 'center', backgroundColor: 'rgba(244,162,97,0.12)', borderRadius: 10, flexDirection: 'row', gap: 8, marginBottom: 10, paddingHorizontal: 11, paddingVertical: 9 },
  waiterMesaTitle: { color: '#FFF7ED', flex: 1, fontSize: 15, fontWeight: '900' },
  waiterMesaCount: { color: '#D9B8A6', fontSize: 11, fontWeight: '700' },
  waiterMesaOrders: { gap: 10 },
  waiterOrderSpacing: { width: '100%' },
  embeddedClientContainer: { flex: 0, flexBasis: 'auto', flexGrow: 0, flexShrink: 0, marginTop: 0, width: '100%' },
  embeddedClientWrapper: { backgroundColor: 'rgba(18, 5, 3, 0.48)', borderColor: 'rgba(244,162,97,0.38)', borderRadius: 22, borderWidth: 1, marginBottom: 12, padding: 15 },
  embeddedClientOrder: { marginTop: 2 },
  embeddedAccountButton: { alignItems: 'center', backgroundColor: '#A4432F', borderColor: 'rgba(255,247,237,0.28)', borderRadius: 10, borderWidth: 1, flexDirection: 'row', gap: 9, justifyContent: 'center', marginTop: 12, minHeight: 50, paddingHorizontal: 16 },
  embeddedPaymentButton: { backgroundColor: '#39805C' },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 52, paddingBottom: 18 },
  embeddedListWrapper: { backgroundColor: 'rgba(18, 5, 3, 0.42)', borderColor: 'rgba(255, 255, 255, 0.16)', borderRadius: 20, borderWidth: 1, marginBottom: 20, minHeight: 370, padding: 16 },
  embeddedHeader: { alignItems: 'center', borderBottomColor: 'rgba(255,255,255,0.14)', borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12, paddingBottom: 10 },
  embeddedTitleGroup: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  embeddedHeaderTitle: { color: '#FFF7ED', fontSize: 18, fontWeight: '800' },
  embeddedCount: { alignItems: 'center', backgroundColor: 'rgba(244,162,97,0.2)', borderRadius: 12, height: 26, justifyContent: 'center', minWidth: 26, paddingHorizontal: 7 },
  embeddedCountText: { color: '#F4A261', fontSize: 12, fontWeight: '900' },
  embeddedPageIndicator: { color: '#C59D89', fontSize: 12, fontWeight: '700' },
  liveStatus: { alignItems: 'center', backgroundColor: 'rgba(101,182,168,0.12)', borderRadius: 12, flexDirection: 'row', gap: 6, paddingHorizontal: 9, paddingVertical: 6 },
  liveStatusDot: { backgroundColor: '#65B6A8', borderRadius: 4, height: 8, width: 8 },
  liveStatusText: { color: '#BDE8DD', fontSize: 10, fontWeight: '800' },
  homeEmptyState: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 285, paddingHorizontal: 14, paddingVertical: 24 },
  homeEmptyIcon: { alignItems: 'center', backgroundColor: 'rgba(244,162,97,0.12)', borderColor: 'rgba(244,162,97,0.24)', borderRadius: 36, borderWidth: 1, height: 88, justifyContent: 'center', marginBottom: 18, width: 88 },
  homeEmptyTitle: { color: '#FFF7ED', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  homeEmptyText: { color: '#E0C9B8', fontSize: 14, lineHeight: 21, marginTop: 8, maxWidth: 280, textAlign: 'center' },
  homeEmptyLive: { alignItems: 'center', backgroundColor: 'rgba(101,182,168,0.12)', borderRadius: 14, flexDirection: 'row', gap: 8, marginTop: 22, paddingHorizontal: 13, paddingVertical: 9 },
  homeEmptyLiveText: { color: '#BDE8DD', fontSize: 11, fontWeight: '700' },
  carouselViewport: { width: '100%' },
  backButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 32 },
  headerText: { flex: 1 },
  title: { color: '#FFF7ED', fontSize: 22, fontWeight: '800' },
  subtitle: { color: '#E0C9B8', fontSize: 12, marginTop: 3 },
  refreshButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 42 },
  chatButton: { alignItems: 'center', backgroundColor: '#6D3023', borderColor: 'rgba(255,247,237,0.24)', borderRadius: 10, borderWidth: 1, height: 42, justifyContent: 'center', width: 42 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  listContent: { gap: 12, paddingBottom: 124, paddingHorizontal: 16 },
  emptyList: { flexGrow: 1, padding: 20, paddingBottom: 124 },
  pagination: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 24, paddingHorizontal: 16, paddingTop: 18 },
  paginationButton: { alignItems: 'center', backgroundColor: '#6D3023', borderColor: 'rgba(255,247,237,0.2)', borderRadius: 9, borderWidth: 1, flexDirection: 'row', gap: 4, justifyContent: 'center', minHeight: 40, paddingHorizontal: 9 },
  paginationButtonDisabled: { opacity: 0.45 },
  paginationButtonText: { color: '#FFF7ED', fontSize: 11, fontWeight: '700' },
  paginationLabel: { color: '#FFF7ED', fontSize: 12, fontWeight: '800', marginHorizontal: 6 },
  embeddedEmptyState: { alignItems: 'center', gap: 10, justifyContent: 'center', minHeight: 120, paddingVertical: 16 },
  emptyState: { alignItems: 'center', flex: 1, gap: 12, justifyContent: 'center' },
  emptyText: { color: '#FFF7ED', fontSize: 15, textAlign: 'center' },
  pedido: { backgroundColor: 'rgba(18,5,3,0.72)', borderColor: 'rgba(255,255,255,0.14)', borderRadius: 10, borderWidth: 1, padding: 15 },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: 11 },
  tableBadge: { alignItems: 'center', backgroundColor: '#D95D39', borderRadius: 8, height: 48, justifyContent: 'center', width: 48 },
  tableNumber: { color: '#FFF7ED', fontSize: 15, fontWeight: '900' },
  cardHeading: { flex: 1 },
  cardTitle: { color: '#FFF7ED', fontSize: 17, fontWeight: '800' },
  cardDate: { color: '#C59D89', fontSize: 12, marginTop: 3 },
  status: { color: '#E9C46A', alignSelf: 'stretch', flexShrink: 1, fontSize: 12, fontWeight: '700', lineHeight: 17, marginTop: 8, textAlign: 'left' },
  statusRejected: { color: '#FF9B83' },
  discountBanner: { alignItems: 'center', backgroundColor: '#9BE7A5', borderRadius: 9, flexDirection: 'row', gap: 9, marginTop: 10, paddingHorizontal: 12, paddingVertical: 10 },
  discountCopy: { flex: 1 },
  discountTitle: { color: '#173F35', fontSize: 13, fontWeight: '900' },
  discountDescription: { color: '#245B4B', fontSize: 12, marginTop: 2 },
  items: { borderTopColor: 'rgba(255,255,255,0.12)', borderTopWidth: 1, gap: 9, marginTop: 14, paddingTop: 12 },
  itemRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  itemQuantity: { color: '#E9C46A', fontSize: 14, fontWeight: '800', minWidth: 26 },
  itemName: { color: '#FFF7ED', flex: 1, fontSize: 14 },
  itemPrice: { color: '#E0C9B8', fontSize: 13 },
  totalRow: { alignItems: 'center', borderTopColor: 'rgba(255,255,255,0.12)', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 12 },
  totalLabel: { color: '#C59D89', fontSize: 13, fontWeight: '700' },
  originalTotal: { color: '#C59D89', fontSize: 11, marginTop: 3, textDecorationLine: 'line-through' },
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
  gamesHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 30 },
  gamesTitle: { color: '#FFF7ED', flex: 1, fontSize: 16, fontWeight: '800' },
  gameButtonsAnimated: { overflow: 'hidden' },
  gameButtons: { flexDirection: 'row', gap: 8, marginTop: 10 },
  gameButton: { alignItems: 'center', backgroundColor: '#29100A', borderColor: '#885A46', borderRadius: 8, borderWidth: 1, flex: 1, gap: 4, justifyContent: 'center', minHeight: 84, padding: 6 },
  gameLabel: { color: '#FFF7ED', fontSize: 12, fontWeight: '800', textAlign: 'center' },
  gameDiscount: { color: '#E9C46A', fontSize: 10, textAlign: 'center' },
  stayActions: { gap: 9, marginTop: 10 },
  stayActionButton: { alignItems: 'center', borderRadius: 8, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 46, overflow: 'hidden', paddingHorizontal: 12, position: 'relative' },
  stayActionContent: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'center', zIndex: 1 },
  surveyProgressFill: { backgroundColor: '#39805C', bottom: 0, left: 0, position: 'absolute', top: 0 },
  floatingAccountButton: { alignItems: 'center', backgroundColor: '#A4432F', borderColor: 'rgba(255,247,237,0.28)', borderRadius: 10, borderWidth: 1, bottom: 20, elevation: 8, flexDirection: 'row', gap: 9, justifyContent: 'center', left: 18, minHeight: 54, paddingHorizontal: 16, position: 'absolute', right: 18, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6 },
  floatingPaymentButton: { backgroundColor: '#39805C' },
  floatingAccountButtonText: { color: '#FFF7ED', fontSize: 15, fontWeight: '900' },
  surveyButton: { backgroundColor: '#397A78' },
  surveyCompletedButton: { backgroundColor: '#397A78' },
  surveyModal: { backgroundColor: '#24100B', borderColor: 'rgba(244,162,97,0.45)', borderRadius: 14, borderWidth: 1, maxWidth: 480, padding: 18, width: '100%' },
  ratingButtons: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 8 },
  submitSurveyButton: { marginTop: 18 },
  surveyScroll: { maxHeight: 510, marginTop: 4 },
  surveyOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  surveyOption: { backgroundColor: '#321710', borderColor: '#885A46', borderRadius: 8, borderWidth: 1, paddingHorizontal: 9, paddingVertical: 8 },
  surveyOptionSelected: { backgroundColor: '#397A78', borderColor: '#83C9C5' },
  surveyOptionText: { color: '#FFF7ED', fontSize: 11, fontWeight: '700' },
  recommendationOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  recommendationOption: { alignItems: 'center', backgroundColor: '#321710', borderColor: '#885A46', borderRadius: 8, borderWidth: 1, height: 36, justifyContent: 'center', width: 36 },
  recommendationOptionSelected: { backgroundColor: '#397A78', borderColor: '#83C9C5' },
  recommendationOptionText: { color: '#FFF7ED', fontSize: 13, fontWeight: '800' },
  accountModal: { backgroundColor: '#24100B', borderColor: 'rgba(244,162,97,0.45)', borderRadius: 14, borderWidth: 1, maxHeight: 680, maxWidth: 520, padding: 18, width: '100%' },
  accountLoading: { alignItems: 'center', justifyContent: 'center', minHeight: 220 },
  accountScroll: { marginTop: 14 },
  accountOrder: { borderBottomColor: 'rgba(255,255,255,0.13)', borderBottomWidth: 1, paddingBottom: 10, paddingTop: 8 },
  accountOrderTitle: { color: '#E9C46A', fontSize: 14, fontWeight: '800', marginBottom: 6 },
  accountItem: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  accountItemText: { color: '#FFF7ED', flex: 1, fontSize: 13 },
  accountItemPrice: { color: '#E0C9B8', fontSize: 13, fontWeight: '700' },
  accountSubtotal: { alignItems: 'center', borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingTop: 8 },
  accountTotals: { borderBottomColor: 'rgba(255,255,255,0.13)', borderBottomWidth: 1, paddingBottom: 12, paddingTop: 8 },
  accountDiscountText: { color: '#9BE7A5', flex: 1, fontSize: 13 },
  accountGrandTotal: { alignItems: 'center', borderTopColor: '#E9C46A', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 12 },
  accountGrandTotalLabel: { color: '#FFF7ED', fontSize: 13, fontWeight: '900' },
  accountGrandTotalValue: { color: '#E9C46A', fontSize: 21, fontWeight: '900' },
  tipQrTitle: { color: '#FFF7ED', fontSize: 14, fontWeight: '800', marginTop: 16, textAlign: 'center' },
  tipQrGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 10 },
  tipQrItem: { alignItems: 'center', backgroundColor: '#FFF7ED', borderRadius: 8, minWidth: 92, padding: 7 },
  tipQrLabel: { color: '#4C251B', fontSize: 10, fontWeight: '700', textAlign: 'center' },
  tipQrPercent: { color: '#4C251B', fontSize: 12, fontWeight: '900' },
  scanTipButton: { alignItems: 'center', backgroundColor: '#397A78', borderRadius: 8, flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 14, minHeight: 46, paddingHorizontal: 12 },
  submitAccountButton: { alignItems: 'center', backgroundColor: '#A4432F', borderRadius: 8, flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 9, minHeight: 48, paddingHorizontal: 12 },
  readyButton: {
    backgroundColor: '#E9C46A',
    borderRadius: 8,
    width: 112,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  readyButtonCompleted: {
    backgroundColor: '#39805C',
  },
  readyButtonText: {
    color: '#24100B',
    fontSize: 12,
    fontWeight: '900',
  },
  readyButtonCompletedText: {
    color: '#FFF7ED',
  },
});