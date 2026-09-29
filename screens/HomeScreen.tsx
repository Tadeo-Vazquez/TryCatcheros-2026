import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/context/AuthContext';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/types';
import { modalService } from '../services/modal';
import { withLoading } from '../services/loadingHelper';
import { enviarMailRegistroFinalizado } from '../services/email';
import { notificarUsuario } from '../src/services/notifications';

type ClientePendiente = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  foto_url?: string | null;
  estado_aprobacion: string;
};

const nombresRol: Record<string, string> = {
  dueño: 'Dueño',
  'due o': 'Dueño',
  dueno: 'Dueño',
  supervisor: 'Supervisor',
  metre: 'Metre',
  mozo: 'Mozo',
  cocinero: 'Cocinero',
  cantinero: 'Cantinero',
  cliente: 'Cliente registrado',
  cliente_registrado: 'Cliente registrado',
  cliente_anonimo: 'Cliente anónimo',
  anonimo: 'Cliente anónimo',
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { usuario, cerrarSesion } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  const perfil = usuario?.perfil?.trim().toLowerCase() || '';
  const nombreRol = nombresRol[perfil] || usuario?.perfil || 'Usuario';

  // Detecta Dueño (con o sin tilde/codificación) y Supervisor
  const esAdministrador =
    perfil.includes('due') || perfil === 'dueno' || perfil === 'supervisor';
  const esMetre = perfil === 'metre';
  const esMozo = perfil === 'mozo';
  const esCocinero = perfil === 'cocinero';
  const esCantinero = perfil === 'cantinero';
  const esCliente = perfil.includes('cliente') || perfil === 'anonimo';
  const clienteId = esCliente ? usuario?.id : undefined;

  const [estadoMesaCliente, setEstadoMesaCliente] = useState<{
    estado: 'sin_mesa' | 'pendiente' | 'asignado';
    numeroMesa?: string;
  }>({ estado: 'sin_mesa' });

  const [clientesPendientes, setClientesPendientes] = useState<ClientePendiente[]>([]);
  const [cargandoClientes, setCargandoClientes] = useState(true);
  const [actualizandoClientes, setActualizandoClientes] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const iniciales =
    `${usuario?.nombre?.charAt(0) || ''}${usuario?.apellido?.charAt(0) || ''}`.toUpperCase() || 'U';

  const cargarClientesPendientes = useCallback(async () => {
    const { data, error } = await supabase
      .from('usuarios')
      .select('id, nombre, apellido, email, foto_url, estado_aprobacion')
      .eq('perfil', 'cliente_registrado')
      .eq('estado_aprobacion', 'pendiente')
      .order('apellido', { ascending: true });

    if (!error) {
      setClientesPendientes((data ?? []) as ClientePendiente[]);
    }
  }, []);

  const cargarEstadoCliente = useCallback(async () => {
    if (!clienteId) return;
    const { data } = await supabase
      .from('lista_espera')
      .select('estado, mesa:mesas!lista_espera_mesa_id_fkey(numero)')
      .eq('cliente_id', clienteId)
      .in('estado', ['pendiente', 'asignado'])
      .maybeSingle();

    if (!data) {
      setEstadoMesaCliente({ estado: 'sin_mesa' });
      return;
    }
    const mesaObj = Array.isArray(data.mesa) ? data.mesa[0] : data.mesa;
    setEstadoMesaCliente({
      estado: data.estado as any,
      numeroMesa: mesaObj?.numero ? String(mesaObj.numero) : undefined,
    });
  }, [clienteId]);

  useFocusEffect(
    useCallback(() => {
      if (esAdministrador) {
        void cargarClientesPendientes().finally(() => setCargandoClientes(false));

        // Suscripción en tiempo real para actualizar clientes pendientes automáticamente
        const canalUsuarios = supabase
          .channel('home_clientes_pendientes_realtime')
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'usuarios',
            },
            () => {
              void cargarClientesPendientes();
            }
          )
          .subscribe();

        return () => {
          void supabase.removeChannel(canalUsuarios);
        };
      }

      if (clienteId) {
        void cargarEstadoCliente();
        const canalCliente = supabase
          .channel(`home_estado_${clienteId}`)
          .on(
            'postgres_changes',
            {
              titulo: 'Escanear QR de mesa',
              descripcion: tieneMesaAsignada
                ? 'Escaneá el código QR de tu mesa asignada'
                : 'Esperá a que te asignen una mesa',
              icono: 'qr-code-outline',
              color: '#F4A261',
              onPress: () =>
                navigation.navigate('ListaEspera', { iniciarEscaneoMesa: true }),
              disponible: tieneMesaAsignada,
            },
            {
              titulo: 'Mis pedidos',
              descripcion: 'Revisá el estado y las novedades de tu pedido',
              icono: 'receipt-outline',
              color: '#E9C46A',
              onPress: () => navigation.navigate('Pedidos'),
              disponible: true,
            },
          ]
        : esCocinero || esCantinero
      ? [
          {
            titulo: esCantinero ? 'Agregar bebida' : 'Agregar comida',
            descripcion: 'Cargá productos para la carta',
            icono: esCantinero ? 'wine-outline' : 'restaurant-outline',
            color: '#F4A261',
            onPress: () => navigation.navigate('CargarProductos'),
            disponible: true,
          },
          {
            titulo: 'Mi sector',
            descripcion: 'Revisá los pedidos confirmados para tu sector',
            icono: 'clipboard-outline',
            color: '#E9C46A',
            onPress: () => navigation.navigate('Pedidos'),
            disponible: true,
          },
        ]
          : esMozo
        ? [
            {
              titulo: 'Consultas de clientes',
              descripcion: 'Responder mensajes y llamados de mesas',
              icono: 'chatbubbles-outline',
              color: '#F4A261',
              onPress: () => navigation.navigate('ConsultasMozo'),
              disponible: true,
            },
            {
              titulo: 'Pedidos por confirmar',
              descripcion: 'Revisá, rechazá o confirmá pedidos de las mesas',
              icono: 'receipt-outline',
              color: '#E9C46A',
              onPress: () => navigation.navigate('Pedidos'),
              disponible: true,
            },
          ] 
      : [
          {
            titulo: 'Mis reservas',
            descripcion: 'Consultá tus próximas visitas',
            icono: 'calendar-outline',
            color: '#F4A261',
            disponible: false,
          },
          {
            titulo: 'Carta del restaurante',
            descripcion: 'Explorá comidas y bebidas disponibles',
            icono: 'book-outline',
            color: '#E9C46A',
            disponible: false,
          },
        ];

  const handleLogoutRequest = () => {
    modalService.show({
      title: 'Cerrar sesión',
      message: '¿Deseas salir de tu cuenta?',
      confirmText: 'Sí, cerrar sesión',
      cancelText: 'Cancelar',
      onConfirm: async () => {
        await withLoading('CERRANDO SESIÓN', async () => {
          await new Promise((r) => setTimeout(r, 600));
          cerrarSesion();
        });
      },
    });
  };

  const renderClientePendiente = ({ item }: { item: ClientePendiente }) => {
    const procesando = procesandoId === item.id;

    return (
      <View style={styles.clienteCard}>
        {item.foto_url ? (
          <Image source={{ uri: item.foto_url }} style={styles.foto} />
        ) : (
          <View style={styles.fotoVacia}>
            <Ionicons name="person" size={36} color="#FFF7ED" />
          </View>
        )}

        <View style={styles.datos}>
          <Text style={styles.nombre} numberOfLines={1}>
            {item.apellido}, {item.nombre}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {item.email}
          </Text>

          <View style={styles.acciones}>
            <Pressable
              style={[styles.accion, styles.aceptar]}
              onPress={() => actualizarEstadoCliente(item, 'aprobado')}
              disabled={procesando}
            >
              <Text style={styles.accionTexto}>Aceptar</Text>
            </Pressable>
            <Pressable
              style={[styles.accion, styles.rechazar]}
              onPress={() => actualizarEstadoCliente(item, 'rechazado')}
              disabled={procesando}
            >
              <Text style={styles.accionTexto}>Rechazar</Text>
            </Pressable>
          </View>

          {procesando && <ActivityIndicator color="#F4A261" style={styles.indicador} />}
        </View>
      </View>
    );
  };

  return (
    <LinearGradient
      colors={['#C27800', '#814C44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top + 8, 28),
          paddingBottom: Math.max(insets.bottom + 10, 18),
        },
      ]}
    >
      {/* 1. Encabezado de usuario */}
      <View style={styles.topBar}>
        <View style={styles.profileInfoRow}>
          {usuario?.foto_url ? (
            <Image source={{ uri: usuario.foto_url }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{iniciales}</Text>
            </View>
          )}
          <View style={styles.userTextCol}>
            <Text style={styles.eyebrow}>TRY CATCHEROS</Text>
            <Text style={styles.greeting}>Hola, {usuario?.nombre || 'usuario'}</Text>
            <View style={styles.rolePill}>
              <Ionicons
                name={esAdministrador ? 'shield-checkmark' : 'person-circle-outline'}
                size={14}
                color="#F4A261"
              />
              <Text style={styles.roleText}>{nombreRol}</Text>
            </View>
          </View>
        </View>
        <Pressable
          onPress={handleLogout}
          style={styles.logoutIcon}
          accessibilityRole="button"
          accessibilityLabel="Cerrar sesión"
        >
          <Ionicons name="log-out-outline" size={22} color="#FFF7ED" />
        </Pressable>
      </View>

      {/* 2. Pantalla Principal para Dueño / Supervisor */}
      {esAdministrador ? (
        <View style={styles.adminBody}>
          {/* Fila de botones pequeños cuadrados con texto abajo (Estilo Cuenta DNI) */}
          <View style={styles.miniButtonsRow}>
            <Pressable
              style={styles.miniButtonItem}
              onPress={() => navigation.navigate('GestionMesas')}
            >
              <View style={styles.miniSquareBox}>
                <Ionicons name="grid-outline" size={26} color="#F4A261" />
              </View>
              <Text style={styles.miniButtonLabel}>Gestión de{'\n'}mesas</Text>
            </Pressable>

            <Pressable
              style={styles.miniButtonItem}
              onPress={() => navigation.navigate('AltaEmpleados')}
            >
              <View style={styles.miniSquareBox}>
                <Ionicons name="person-add-outline" size={26} color="#F4A261" />
              </View>
              <Text style={styles.miniButtonLabel}>Alta de{'\n'}empleados</Text>
            </Pressable>

            <Pressable
              style={styles.miniButtonItem}
              onPress={() => navigation.navigate('GestionClientes')}
            >
              <View style={styles.miniSquareBox}>
                <Ionicons name="checkmark-done-outline" size={26} color="#F4A261" />
              </View>
              <Text style={styles.miniButtonLabel}>Aceptados y{'\n'}rechazados</Text>
            </Pressable>
          </View>

          {/* Listado directo en tiempo real de Clientes Pendientes */}
          <View style={styles.pendingListContainer}>
            <View style={styles.pendingHeaderRow}>
              <View style={styles.pendingHeaderLeft}>
                <View style={styles.liveDot} />
                <Text style={styles.pendingSectionTitle}>
                  Clientes pendientes ({clientesPendientes.length})
                </Text>
              </View>
              <Pressable onPress={refrescarPendientes} disabled={actualizandoClientes}>
                <Ionicons
                  name="reload"
                  size={20}
                  color={actualizandoClientes ? '#B38A76' : '#FFF7ED'}
                />
              </Pressable>
            </View>

            {cargandoClientes ? (
              <View style={styles.centerEmpty}>
                <ActivityIndicator size="large" color="#FFF7ED" />
              </View>
            ) : (
              <FlatList
                data={clientesPendientes}
                keyExtractor={(item) => item.id}
                renderItem={renderClientePendiente}
                contentContainerStyle={
                  clientesPendientes.length ? styles.listaContenido : styles.centerEmpty
                }
                refreshControl={
                  <RefreshControl
                    refreshing={actualizandoClientes}
                    onRefresh={refrescarPendientes}
                    tintColor="#FFF7ED"
                  />
                }
                ListEmptyComponent={
                  <View style={styles.centerEmpty}>
                    <Ionicons name="people-outline" size={44} color="rgba(255,247,237,0.45)" />
                    <Text style={styles.vacioTexto}>
                      No hay clientes pendientes de aprobación en este momento.
                    </Text>
                  </View>
                }
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>
        </View>
      ) : (
        /* 3. Pantalla para los demás roles */
        <View style={styles.otherRolesContainer}>
          {esCliente && (
            <View style={styles.heroCard}>
              <View style={styles.heroIconCircle}>
                <Ionicons
                  name={
                    estadoMesaCliente.estado === 'asignado'
                      ? 'restaurant'
                      : estadoMesaCliente.estado === 'pendiente'
                      ? 'time-outline'
                      : 'qr-code-outline'
                  }
                  size={36}
                  color="#FFF7ED"
                />
              </View>
              <Text style={styles.heroTitle}>
                {estadoMesaCliente.estado === 'asignado'
                  ? `Mesa #${estadoMesaCliente.numeroMesa} asignada`
                  : estadoMesaCliente.estado === 'pendiente'
                  ? 'Estás en lista de espera'
                  : 'Solicitar una mesa'}
              </Text>
              <Text style={styles.heroSubtitle}>
                {estadoMesaCliente.estado === 'asignado'
                  ? 'Escaneá el código QR de tu mesa asignada para ver la carta y comunicarte con el mozo.'
                  : estadoMesaCliente.estado === 'pendiente'
                  ? 'El metre te asignará una mesa libre. Podés seguir el estado desde aquí.'
                  : 'Escaneá el código QR de entrada al local para anotarte en la lista de espera.'}
              </Text>
              <Pressable
                style={styles.heroActionBtn}
                onPress={() =>
                  navigation.navigate('ListaEspera', {
                    iniciarEscaneoMesa: estadoMesaCliente.estado === 'asignado',
                  })
                }
              >
                <Ionicons name="qr-code-outline" size={20} color="#FFF7ED" />
                <Text style={styles.heroActionText}>
                  {estadoMesaCliente.estado === 'asignado'
                    ? 'Escanear QR de Mesa'
                    : 'Escanear QR de Entrada'}
                </Text>
              </Pressable>

              {estadoMesaCliente.estado === 'asignado' && (
                <Pressable
                  style={[styles.heroActionBtn, { marginTop: 10, backgroundColor: '#52261E' }]}
                  onPress={() =>
                    navigation.navigate('Menu', { numeroMesa: estadoMesaCliente.numeroMesa })
                  }
                >
                  <Ionicons name="book-outline" size={20} color="#FFF7ED" />
                  <Text style={styles.heroActionText}>Ver Carta</Text>
                </Pressable>
              )}
            </View>
          )}

          {esMetre && (
            <View style={styles.heroCard}>
              <View style={styles.heroIconCircle}>
                <Ionicons name="people-outline" size={36} color="#FFF7ED" />
              </View>
              <Text style={styles.heroTitle}>Lista de Espera</Text>
              <Text style={styles.heroSubtitle}>
                Administrá los clientes en espera y asignales las mesas disponibles en el salón.
              </Text>
              <Pressable
                style={styles.heroActionBtn}
                onPress={() => navigation.navigate('ListaEspera')}
              >
                <Text style={styles.heroActionText}>Gestionar Fila de Espera</Text>
                <Ionicons name="arrow-forward-circle-outline" size={22} color="#FFF7ED" />
              </Pressable>
              <Pressable
                style={[styles.heroActionBtn, { marginTop: 10, backgroundColor: '#52261E' }]}
                onPress={() => navigation.navigate('RegistroClienteMetre')}
              >
                <Ionicons name="person-add-outline" size={20} color="#FFF7ED" />
                <Text style={styles.heroActionText}>Registrar Nuevo Cliente</Text>
              </Pressable>
            </View>
          )}

          {esMozo && (
            <View style={styles.heroCard}>
              <View style={styles.heroIconCircle}>
                <Ionicons name="chatbubbles-outline" size={36} color="#FFF7ED" />
              </View>
              <Text style={styles.heroTitle}>Consultas de Clientes</Text>
              <Text style={styles.heroSubtitle}>
                Respondé mensajes, pedidos y llamados de las mesas en tiempo real.
              </Text>
              <Pressable
                style={styles.heroActionBtn}
                onPress={() => navigation.navigate('ConsultasMozo')}
              >
                <Text style={styles.heroActionText}>Atender Mesas</Text>
                <Ionicons name="arrow-forward-circle-outline" size={22} color="#FFF7ED" />
              </Pressable>
            </View>
          )}

          {(esCocinero || esCantinero) && (
            <View style={styles.heroCard}>
              <View style={styles.heroIconCircle}>
                <Ionicons
                  name={esCantinero ? 'wine-outline' : 'restaurant-outline'}
                  size={36}
                  color="#FFF7ED"
                />
              </View>
              <Text style={styles.heroTitle}>
                {esCantinero ? 'Carta de Bebidas' : 'Carta de Comidas'}
              </Text>
              <Text style={styles.heroSubtitle}>
                {esCantinero
                  ? 'Cargá bebidas, cócteles y fotos para la carta de los clientes.'
                  : 'Cargá nuevos platos, tiempos de elaboración e ingredientes.'}
              </Text>
              <Pressable
                style={styles.heroActionBtn}
                onPress={() => navigation.navigate('CargarProductos')}
              >
                <Text style={styles.heroActionText}>
                  {esCantinero ? 'Agregar Bebida' : 'Agregar Comida'}
                </Text>
                <Ionicons name="add-circle-outline" size={22} color="#FFF7ED" />
              </Pressable>
            </View>
          )}
        </View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  profileInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#D95D39',
    borderColor: 'rgba(255,255,255,0.24)',
    borderRadius: 24,
    borderWidth: 2,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  avatarImage: {
    borderRadius: 24,
    height: 48,
    width: 48,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.24)',
  },
  avatarText: {
    color: '#FFF7ED',
    fontSize: 18,
    fontWeight: '800',
  },
  userTextCol: {
    gap: 2,
  },
  eyebrow: {
    color: '#F4A261',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  greeting: {
    color: '#FFF7ED',
    fontSize: 18,
    fontWeight: '800',
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  roleText: {
    color: '#F4A261',
    fontSize: 12,
    fontWeight: '700',
  },
  logoutIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(18,5,3,0.3)',
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },

  /* Diseño de botones pequeños cuadrados tipo Cuenta DNI */
  adminBody: {
    flex: 1,
    marginTop: 18,
  },
  miniButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    marginBottom: 20,
    paddingHorizontal: 6,
  },
  miniButtonItem: {
    alignItems: 'center',
    width: 96,
  },
  miniSquareBox: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 5, 3, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(244, 162, 97, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    marginBottom: 7,
  },
  miniButtonLabel: {
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 15,
  },

  /* Listado directo de Clientes Pendientes en el Home */
  pendingListContainer: {
    flex: 1,
    backgroundColor: 'rgba(18, 5, 3, 0.36)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    padding: 14,
  },
  pendingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  pendingHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#9BE7A5',
  },
  pendingSectionTitle: {
    color: '#FFF7ED',
    fontSize: 16,
    fontWeight: '800',
  },
  listaContenido: {
    gap: 10,
    paddingBottom: 8,
  },
  centerEmpty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
  },
  vacioTexto: {
    color: '#D9F4E7',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  clienteCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    padding: 10,
    alignItems: 'center',
  },
  foto: {
    borderRadius: 10,
    height: 84,
    width: 72,
  },
  fotoVacia: {
    alignItems: 'center',
    backgroundColor: 'rgba(18, 5, 3, 0.5)',
    borderRadius: 10,
    height: 84,
    justifyContent: 'center',
    width: 72,
  },
  datos: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: 12,
  },
  nombre: {
    color: '#FFF7ED',
    fontSize: 16,
    fontWeight: '800',
  },
  email: {
    color: '#D9F4E7',
    fontSize: 12,
    marginTop: 2,
  },
  acciones: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  accion: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 8,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  aceptar: {
    backgroundColor: '#3B8F58',
  },
  rechazar: {
    backgroundColor: '#A9473B',
  },
  accionTexto: {
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '700',
  },
  indicador: {
    position: 'absolute',
    right: 4,
    top: 4,
  },

  /* Estilos para otros roles */
  otherRolesContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: 'rgba(18,5,3,0.45)',
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  heroIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#D95D39',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  heroTitle: {
    color: '#FFF7ED',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  heroSubtitle: {
    color: '#D9F4E7',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  heroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D95D39',
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 12,
    gap: 10,
    width: '100%',
    justifyContent: 'center',
  },
  heroActionText: {
    color: '#FFF7ED',
    fontSize: 15,
    fontWeight: '800',
  },
});