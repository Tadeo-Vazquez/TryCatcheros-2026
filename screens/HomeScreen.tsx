import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, View, ScrollView } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/context/AuthContext';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/types';
import { modalService } from '../services/modal';
import { withLoading } from '../services/loadingHelper';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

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

  const perfil = usuario?.perfil?.trim().toLowerCase() || '';
  const nombreRol = nombresRol[perfil] || usuario?.perfil || 'Usuario';
  const esAdministrador = perfil === 'dueño' || perfil === 'dueno' || perfil === 'supervisor';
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

  const iniciales = `${usuario?.nombre?.charAt(0) || ''}${usuario?.apellido?.charAt(0) || ''}`.toUpperCase() || 'U';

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
      if (!clienteId) return;
      void cargarEstadoCliente();
      const canal = supabase
        .channel(`home_estado_${clienteId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'lista_espera', filter: `cliente_id=eq.${clienteId}` },
          () => void cargarEstadoCliente()
        )
        .subscribe();
      return () => {
        void supabase.removeChannel(canal);
      };
    }, [cargarEstadoCliente, clienteId])
  );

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

  return (
    <LinearGradient
      colors={['#C27800', '#814C44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      {/* 1. Header con la identidad original de TryCatcheros */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 48) }]}>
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

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 2. Actividad Principal Destacada por Rol */}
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

        {esAdministrador && (
          <View style={styles.heroCard}>
            <View style={styles.heroIconCircle}>
              <Ionicons name="grid-outline" size={36} color="#FFF7ED" />
            </View>
            <Text style={styles.heroTitle}>Gestión de Mesas</Text>
            <Text style={styles.heroSubtitle}>
              Configurá las mesas del salón, creá nuevas y controlá sus códigos QR.
            </Text>
            <Pressable
              style={styles.heroActionBtn}
              onPress={() => navigation.navigate('GestionMesas')}
            >
              <Text style={styles.heroActionText}>Panel de Mesas</Text>
              <Ionicons name="arrow-forward-circle-outline" size={22} color="#FFF7ED" />
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* 3. Barra Inferior Estilo Mercado Pago (con QR central integrado) */}
      <View style={styles.bottomBar}>
        {/* Acceso izquierdo */}
        <Pressable style={styles.tabBtn}>
          <Ionicons name="home" size={18} color="#F4A261" />
          <Text style={[styles.tabLabel, styles.tabLabelActive]}>Inicio</Text>
        </Pressable>

        {/* Botón QR Centrado Absoluto sobre la barra */}
        {esCliente && (
          <View style={styles.qrCenterWrapper} pointerEvents="box-none">
            <Pressable
              style={({ pressed }) => [styles.qrCircleBtn, pressed && styles.qrCirclePressed]}
              onPress={() =>
                navigation.navigate('ListaEspera', {
                  iniciarEscaneoMesa: estadoMesaCliente.estado === 'asignado',
                })
              }
            >
              <Ionicons name="qr-code-outline" size={24} color="#FFF7ED" />
            </Pressable>
            <Text style={styles.tabLabelQR}>
              {estadoMesaCliente.estado === 'asignado' ? 'QR Mesa' : 'QR Entrada'}
            </Text>
          </View>
        )}

        {/* Acceso derecho según rol */}
        {esCliente && estadoMesaCliente.estado === 'asignado' ? (
          <Pressable
            style={styles.tabBtn}
            onPress={() =>
              navigation.navigate('Menu', { numeroMesa: estadoMesaCliente.numeroMesa })
            }
          >
            <Ionicons name="book-outline" size={18} color="#FFF7ED" />
            <Text style={styles.tabLabel}>Carta</Text>
          </Pressable>
        ) : esAdministrador ? (
          <Pressable
            style={styles.tabBtn}
            onPress={() => navigation.navigate('GestionClientes')}
          >
            <Ionicons name="people-outline" size={18} color="#FFF7ED" />
            <Text style={styles.tabLabel}>Clientes</Text>
          </Pressable>
        ) : esMetre ? (
          <Pressable
            style={styles.tabBtn}
            onPress={() => navigation.navigate('RegistroClienteMetre')}
          >
            <Ionicons name="person-add-outline" size={18} color="#FFF7ED" />
            <Text style={styles.tabLabel}>Nuevo</Text>
          </Pressable>
        ) : (
          <View style={styles.tabBtnPlaceholder} />
        )}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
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
  scrollContent: {
    padding: 20,
    paddingBottom: 160,
  },
  heroCard: {
    backgroundColor: 'rgba(18,5,3,0.45)',
    borderColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginTop: 20,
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
  fabContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  fabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D95D39',
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 28,
    gap: 10,
    width: '100%',
    elevation: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  fabPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
  fabText: {
    color: '#FFF7ED',
    fontSize: 15,
    fontWeight: '800',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(18,5,3,0.92)',
    borderTopWidth: 1,
    borderTopColor: '#3A160F',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 10,
  },
  tabBtn: {
    alignItems: 'center',
    gap: 3,
    minWidth: 64,
  },
  tabLabel: {
    color: '#B38A76',
    fontSize: 11,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: '#F4A261',
    fontWeight: '800',
  },
  qrCenterWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    top: -14, // Hace que sobresalga sutilmente de la barra como en MP
  },
  tabSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    flex: 1,
    justifyContent: 'center',
  },
  tabBtnPlaceholder: {
    minWidth: 50,
  },
  // Anclaje absoluto exacto en el eje horizontal central
  qrCenterAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#D95D39',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    borderWidth: 2,
    borderColor: '#F4A261',
  },
  qrCirclePressed: {
    opacity: 0.85,
    transform: [{ scale: 0.95 }],
  },
  tabLabelQR: {
    color: '#F4A261',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
});