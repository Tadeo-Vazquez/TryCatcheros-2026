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

  const perfilCrudo = usuario?.perfil?.trim().toLowerCase() || '';
  const perfilSinTildes = perfilCrudo.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const esAdministrador =
    perfilCrudo.includes('due') ||
    perfilSinTildes.includes('dueno') ||
    perfilSinTildes === 'supervisor';
  const esMetre = perfilSinTildes === 'metre';
  const esMozo = perfilSinTildes === 'mozo';
  const esCocinero = perfilSinTildes === 'cocinero';
  const esCantinero = perfilSinTildes === 'cantinero';
  const esCliente = perfilSinTildes.includes('cliente') || perfilSinTildes === 'anonimo';
  const clienteId = esCliente ? usuario?.id : undefined;

  const nombreRol =
    nombresRol[perfilCrudo] ||
    nombresRol[perfilSinTildes] ||
    (esAdministrador ? 'Dueño' : usuario?.perfil || 'Usuario');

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

        // Suscripción en tiempo real para actualizar la lista de clientes pendientes al instante
        const canalClientes = supabase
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
          void supabase.removeChannel(canalClientes);
        };
      }

      if (clienteId) {
        void cargarEstadoCliente();
        const canalMesa = supabase
          .channel(`home_estado_${clienteId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'lista_espera',
              filter: `cliente_id=eq.${clienteId}`,
            },
            () => void cargarEstadoCliente()
          )
          .subscribe();

        return () => {
          void supabase.removeChannel(canalMesa);
        };
      }
    }, [esAdministrador, clienteId, cargarClientesPendientes, cargarEstadoCliente])
  );

  const refrescarPendientes = async () => {
    setActualizandoClientes(true);
    await cargarClientesPendientes().finally(() => setActualizandoClientes(false));
  };

  const actualizarEstadoCliente = (cliente: ClientePendiente, estado: 'aprobado' | 'rechazado') => {
    const accion = estado === 'aprobado' ? 'aceptar' : 'rechazar';
    modalService.show({
      title: `${estado === 'aprobado' ? 'Aceptar' : 'Rechazar'} cliente`,
      message: `¿Deseas ${accion} a ${cliente.nombre} ${cliente.apellido}?`,
      confirmText: estado === 'aprobado' ? 'Aceptar cliente' : 'Rechazar cliente',
      cancelText: 'Cancelar',
      onConfirm: () => {
        void withLoading('ACTUALIZANDO CLIENTE', async () => {
          setProcesandoId(cliente.id);
          const { error } = await supabase
            .from('usuarios')
            .update({ estado_aprobacion: estado })
            .eq('id', cliente.id)
            .eq('perfil', 'cliente_registrado');

          if (error) throw error;

          if (estado === 'aprobado') {
            void notificarUsuario(cliente.id, {
              titulo: 'Registro aprobado',
              mensaje: 'Tu registro fue aprobado. Ya podés ingresar a la aplicación.',
              datos: { tipo: 'registro_aprobado' },
            }).catch((err: unknown) => console.warn('No se pudo enviar notificación:', err));
          }

          void enviarMailRegistroFinalizado(
            cliente.email,
            `${cliente.nombre} ${cliente.apellido}`,
            estado
          ).catch((mailError: unknown) => console.error('Error enviando mail:', mailError));

          setClientesPendientes((actuales) =>
            actuales.filter((actual) => actual.id !== cliente.id)
          );
        })
          .catch(() => {
            modalService.show({
              title: 'No se pudo actualizar',
              message: 'El estado no fue modificado. Intenta nuevamente.',
              confirmText: 'Aceptar',
              showCancel: false,
            });
          })
          .finally(() => setProcesandoId(null));
      },
    });
  };

  const handleLogout = () => {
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
            <Ionicons name="person" size={32} color="#FFF7ED" />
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
      {/* 1. Header con la identidad de TryCatcheros */}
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

      {/* 2. Pantalla del Dueño / Supervisor */}
      {esAdministrador ? (
        <View style={styles.ownerContent}>
          {/* Fila de botones pequeños cuadrados estilo Cuenta DNI */}
          <View style={styles.shortcutGrid}>
            <View style={styles.shortcutItem}>
              <Pressable
                style={({ pressed }) => [
                  styles.shortcutSquare,
                  pressed && styles.shortcutSquarePressed,
                ]}
                onPress={() => navigation.navigate('GestionMesas')}
              >
                <Ionicons name="grid-outline" size={28} color="#F4A261" />
              </Pressable>
              <Text style={styles.shortcutLabel}>Gestión de{'\n'}Mesas</Text>
            </View>

            <View style={styles.shortcutItem}>
              <Pressable
                style={({ pressed }) => [
                  styles.shortcutSquare,
                  pressed && styles.shortcutSquarePressed,
                ]}
                onPress={() => navigation.navigate('AltaEmpleados')}
              >
                <Ionicons name="person-add-outline" size={28} color="#F4A261" />
              </Pressable>
              <Text style={styles.shortcutLabel}>Alta de{'\n'}Empleados</Text>
            </View>

            <View style={styles.shortcutItem}>
              <Pressable
                style={({ pressed }) => [
                  styles.shortcutSquare,
                  pressed && styles.shortcutSquarePressed,
                ]}
                onPress={() => navigation.navigate('GestionClientes')}
              >
                <Ionicons name="people-outline" size={28} color="#F4A261" />
              </Pressable>
              <Text style={styles.shortcutLabel}>Aceptados y{'\n'}Rechazados</Text>
            </View>
          </View>

          {/* Listado directo en tiempo real de Clientes Pendientes */}
          <View style={styles.pendingListWrapper}>
            <View style={styles.pendingHeaderRow}>
              <View style={styles.pendingTitleGroup}>
                <Text style={styles.pendingSectionTitle}>Clientes Pendientes</Text>
                <View style={styles.badgeCount}>
                  <Text style={styles.badgeCountText}>{clientesPendientes.length}</Text>
                </View>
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
                <ActivityIndicator size="large" color="#F4A261" />
              </View>
            ) : (
              <FlatList
                data={clientesPendientes}
                keyExtractor={(item) => item.id}
                renderItem={renderClientePendiente}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={
                  clientesPendientes.length ? styles.listContent : styles.centerEmpty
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
                    <Ionicons name="checkmark-done-circle-outline" size={44} color="#F4A261" />
                    <Text style={styles.emptyText}>
                      No hay clientes pendientes de aprobación en este momento.
                    </Text>
                  </View>
                }
              />
            )}
          </View>
        </View>
      ) : (
        /* 3. Pantalla para los demás roles */
        <View style={styles.otherRolesWrapper}>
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
  /* Estructura principal del Dueño */
  ownerContent: {
    flex: 1,
    marginTop: 26, // Ubicados más abajo para equilibrar el espacio superior
  },
  /* Botones pequeños cuadrados estilo Cuenta DNI */
  shortcutGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  shortcutItem: {
    alignItems: 'center',
    width: 92,
  },
  shortcutSquare: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: 'rgba(26, 8, 5, 0.78)',
    borderWidth: 1.5,
    borderColor: 'rgba(244, 162, 97, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    marginBottom: 8,
  },
  shortcutSquarePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.94 }],
  },
  shortcutLabel: {
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 15,
  },
  /* Contenedor del listado directo de Clientes Pendientes */
  pendingListWrapper: {
    flex: 1,
    backgroundColor: 'rgba(18, 5, 3, 0.42)',
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderRadius: 20,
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
  pendingTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pendingSectionTitle: {
    color: '#FFF7ED',
    fontSize: 17,
    fontWeight: '800',
  },
  badgeCount: {
    backgroundColor: '#D95D39',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeCountText: {
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '800',
  },
  listContent: {
    gap: 10,
    paddingBottom: 8,
  },
  centerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 8,
  },
  emptyText: {
    color: '#D9F4E7',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  /* Tarjeta de cada cliente pendiente */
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
    height: 82,
    width: 72,
  },
  fotoVacia: {
    alignItems: 'center',
    backgroundColor: 'rgba(18, 5, 3, 0.5)',
    borderRadius: 10,
    height: 82,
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
    paddingHorizontal: 8,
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
  otherRolesWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: 'rgba(18,5,3,0.5)',
    borderColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
  },
  heroIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#D95D39',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroTitle: {
    color: '#FFF7ED',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  heroSubtitle: {
    color: '#D9F4E7',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 16,
  },
  heroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D95D39',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    gap: 8,
    width: '100%',
    justifyContent: 'center',
  },
  heroActionText: {
    color: '#FFF7ED',
    fontSize: 14,
    fontWeight: '800',
  },
});