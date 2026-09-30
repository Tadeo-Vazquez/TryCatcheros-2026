import { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAuth } from '../lib/context/AuthContext';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/types';
import { modalService } from '../services/modal';
import { withLoading } from '../services/loadingHelper';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Accion = {
  titulo: string;
  descripcion: string;
  icono: IconName;
  color: string;
  onPress?: () => void;
  disponible: boolean;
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
  const { usuario, cerrarSesion } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const perfil = usuario?.perfil?.trim().toLowerCase() || '';
  const nombreRol = nombresRol[perfil] || usuario?.perfil || 'Usuario';
  const esAdministrador = perfil === 'dueño' || perfil === 'supervisor' || perfil === 'dueno';
  const esMetre = perfil === 'metre';
  const esCliente = perfil === 'cliente_registrado' || perfil === 'cliente_anonimo' || perfil === 'anonimo';
  const esCantinero = perfil === 'cantinero';
  const esCocinero = perfil === 'cocinero';
  const esMozo = perfil === 'mozo';
  const clienteId = esCliente ? usuario?.id : undefined;
  const [tieneMesaAsignada, setTieneMesaAsignada] = useState(false);
  const iniciales = `${usuario?.nombre?.charAt(0) || ''}${usuario?.apellido?.charAt(0) || ''}`.toUpperCase() || 'U';

  const cargarEstadoMesa = useCallback(async () => {
    if (!clienteId) return;

    const { data, error } = await supabase
      .from('lista_espera')
      .select('id')
      .eq('cliente_id', clienteId)
      .eq('estado', 'asignado')
      .maybeSingle();

    if (error) {
      console.error('Error consultando la mesa asignada:', error);
      setTieneMesaAsignada(false);
      return;
    }

    setTieneMesaAsignada(Boolean(data));
  }, [clienteId]);

  useFocusEffect(
    useCallback(() => {
      if (!clienteId) return;

      void cargarEstadoMesa();
      const canal = supabase
        .channel(`home_lista_espera_${clienteId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'lista_espera',
            filter: `cliente_id=eq.${clienteId}`,
          },
          () => void cargarEstadoMesa(),
        )
        .subscribe();

      return () => {
        void supabase.removeChannel(canal);
      };
    }, [cargarEstadoMesa, clienteId]),
  );

  const acciones: Accion[] = esAdministrador
    ? [
        {
          titulo: 'Gestionar mesas',
          descripcion: 'Disponibilidad y configuración del salón',
          icono: 'grid-outline',
          color: '#F4A261',
          onPress: () => navigation.navigate('GestionMesas'),
          disponible: true,
        },
        {
          titulo: 'Clientes pendientes',
          descripcion: 'Revisá solicitudes de nuevos clientes',
          icono: 'people-outline',
          color: '#E9C46A',
          onPress: () => navigation.navigate('GestionClientes'),
          disponible: true,
        },
        {
          titulo: 'Agregar empleado',
          descripcion: 'Registrá integrantes del equipo',
          icono: 'person-add-outline',
          color: '#E76F51',
          onPress: () => navigation.navigate('AltaEmpleados'),
          disponible: true,
        },
      ]
    : esMetre
      ? [
          {
            titulo: 'Lista de espera',
            descripcion: 'Eliminá clientes o asignales una mesa disponible',
            icono: 'people-outline',
            color: '#F4A261',
            onPress: () => navigation.navigate('ListaEspera'),
            disponible: true,
          },
          {
            titulo: 'Registrar cliente', 
            descripcion: 'Alta de un nuevo cliente registrado en el local',
            icono: 'person-add-outline',
            color: '#E76F51',
            onPress: () => navigation.navigate('RegistroClienteMetre'),
            disponible: true,
          },
        ]
      : esCliente
        ? [
            {
              titulo: 'Solicitar mesa',
              descripcion: 'Escaneá el QR de entrada para sumarte a la espera',
              icono: 'qr-code-outline',
              color: '#F4A261',
              onPress: () => navigation.navigate('ListaEspera'),
              disponible: true,
            },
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
            {
              titulo: 'Historial pedidos',
              descripcion: 'Consultá los pedidos que ya pagaste',
              icono: 'time-outline',
              color: '#E76F51',
              onPress: () => navigation.navigate('Pedidos', { modoHistorial: true }),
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
              descripcion: 'Gestioná pedidos, entrega de cuentas y pagos',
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
          await new Promise((resolve) => setTimeout(resolve, 700));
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
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>TRY CATCHEROS</Text>
            <Text style={styles.greeting}>Hola, {usuario?.nombre || 'usuario'}</Text>
          </View>
          <Pressable
            onPress={handleLogoutRequest}
            style={styles.logoutIcon}
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
          >
            <Ionicons name="log-out-outline" size={22} color="#FFF7ED" />
          </Pressable>
        </View>

        <View style={styles.profileCard}>
          {usuario?.foto_url ? (
            <Image source={{ uri: usuario.foto_url }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{iniciales}</Text>
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{usuario?.nombre} {usuario?.apellido}</Text>
            <View style={styles.rolePill}>
              <Ionicons name={esAdministrador ? 'shield-checkmark' : 'person-circle-outline'} size={15} color="#F4A261" />
              <Text style={styles.roleText}>{nombreRol}</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#B38A76" />
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>{esAdministrador ? 'Panel de control' : 'Accesos rápidos'}</Text>
            <Text style={styles.sectionSubtitle}>
              {esAdministrador ? 'Todo lo importante, en un solo lugar' : 'Seleccioná una opción para comenzar'}
            </Text>
          </View>
          <View style={styles.statusDot} />
        </View>

        <View style={styles.actionsGrid}>
          {acciones.map((accion) => (
            <Pressable
              key={accion.titulo}
              onPress={accion.onPress}
              disabled={!accion.disponible}
              style={({ pressed }) => [
                styles.actionCard,
                !accion.disponible && styles.actionDisabled,
                pressed && styles.actionPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={accion.titulo}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${accion.color}22` }]}>
                <Ionicons name={accion.icono} size={25} color={accion.color} />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>{accion.titulo}</Text>
                <Text style={styles.actionDescription}>{accion.descripcion}</Text>
              </View>
              <Ionicons
                name={accion.disponible ? 'arrow-forward-circle-outline' : 'lock-closed-outline'}
                size={22}
                color={accion.disponible ? '#F4A261' : '#B38A76'}
              />
            </Pressable>
          ))}
        </View>

        <View style={styles.infoCard}>
          <Ionicons name="sparkles-outline" size={22} color="#F4A261" />
          <View style={styles.infoCopy}>
            <Text style={styles.infoTitle}>Experiencia Try Catcheros</Text>
            <Text style={styles.infoText}>
              {esAdministrador
                ? 'Gestioná tu restaurante de manera simple y ordenada.'
                : 'Estamos preparando nuevas herramientas para vos.'}
            </Text>
          </View>
        </View>

        <Text style={styles.version}>Sesión activa · TFI 2026</Text>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 22, paddingBottom: 32, paddingTop: 56 },
  topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 22 },
  eyebrow: { color: '#F4A261', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  greeting: { color: '#FFF7ED', fontSize: 25, fontWeight: '800', marginTop: 5 },
  logoutIcon: { alignItems: 'center', backgroundColor: 'rgba(18,5,3,0.3)', borderColor: 'rgba(255,255,255,0.16)', borderRadius: 14, borderWidth: 1, height: 44, justifyContent: 'center', width: 44 },
  profileCard: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)', borderColor: 'rgba(255,255,255,0.16)', borderRadius: 20, borderWidth: 1, flexDirection: 'row', padding: 16 },
  avatar: { alignItems: 'center', backgroundColor: '#D95D39', borderColor: 'rgba(255,255,255,0.24)', borderRadius: 31, borderWidth: 2, height: 62, justifyContent: 'center', width: 62 },
  avatarImage: { borderRadius: 31, height: 62, width: 62 },
  avatarText: { color: '#FFF7ED', fontSize: 22, fontWeight: '800' },
  profileInfo: { flex: 1, marginLeft: 13 },
  profileName: { color: '#FFF7ED', fontSize: 17, fontWeight: '800' },
  rolePill: { alignItems: 'center', flexDirection: 'row', gap: 5, marginTop: 7 },
  roleText: { color: '#F4A261', fontSize: 13, fontWeight: '700' },
  sectionHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 13, marginTop: 30 },
  sectionTitle: { color: '#FFF7ED', fontSize: 21, fontWeight: '800' },
  sectionSubtitle: { color: '#D9F4E7', fontSize: 13, marginTop: 3 },
  statusDot: { backgroundColor: '#9BE7A5', borderRadius: 5, height: 10, width: 10 },
  actionsGrid: { gap: 12 },
  actionCard: { alignItems: 'center', backgroundColor: 'rgba(18,5,3,0.3)', borderColor: 'rgba(255,255,255,0.14)', borderRadius: 17, borderWidth: 1, flexDirection: 'row', minHeight: 92, padding: 14 },
  actionDisabled: { opacity: 0.62 },
  actionPressed: { backgroundColor: 'rgba(255,255,255,0.16)', transform: [{ scale: 0.985 }] },
  actionIcon: { alignItems: 'center', borderRadius: 14, height: 52, justifyContent: 'center', width: 52 },
  actionCopy: { flex: 1, marginHorizontal: 13 },
  actionTitle: { color: '#FFF7ED', fontSize: 16, fontWeight: '800' },
  actionDescription: { color: '#D9F4E7', fontSize: 12, lineHeight: 17, marginTop: 4 },
  infoCard: { alignItems: 'center', backgroundColor: 'rgba(244,162,97,0.12)', borderColor: 'rgba(244,162,97,0.28)', borderRadius: 16, borderWidth: 1, flexDirection: 'row', marginTop: 24, padding: 15 },
  infoCopy: { flex: 1, marginLeft: 12 },
  infoTitle: { color: '#FFF7ED', fontSize: 14, fontWeight: '800' },
  infoText: { color: '#D9F4E7', fontSize: 12, lineHeight: 17, marginTop: 3 },
  version: { color: 'rgba(255,247,237,0.58)', fontSize: 11, marginTop: 27, textAlign: 'center' },
});
