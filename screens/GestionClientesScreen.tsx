import { useCallback, useEffect, useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../lib/context/AuthContext';
import { supabase } from '../lib/supabase';
import type { AppStackParamList } from '../navigation/types';
import { modalService } from '../services/modal';

type Cliente = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  foto_url?: string | null;
  estado_aprobacion: string;
};

const ESTADOS_EVALUADOS = ['aprobado', 'rechazado'] as const;
const FILTROS_CLIENTES = [
  { estado: 'aprobado', etiqueta: 'Aceptados' },
  { estado: 'rechazado', etiqueta: 'Rechazados' },
] as const;

export default function GestionClientesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { usuario } = useAuth();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [filtroActivo, setFiltroActivo] = useState<(typeof ESTADOS_EVALUADOS)[number]>('aprobado');

  const cargarClientes = useCallback(async () => {
    const { data, error } = await supabase
      .from('usuarios')
      .select('id, nombre, apellido, email, foto_url, estado_aprobacion')
      .eq('perfil', 'cliente_registrado')
      .in('estado_aprobacion', [...ESTADOS_EVALUADOS])
      .order('apellido', { ascending: true });

    if (error) throw error;
    setClientes((data ?? []) as Cliente[]);
  }, []);

  useEffect(() => {
    const perfilCrudo = usuario?.perfil?.trim().toLowerCase() || '';
    const perfilSinTildes = perfilCrudo.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const tienePermiso =
      perfilCrudo.includes('due') ||
      perfilSinTildes.includes('dueno') ||
      perfilSinTildes === 'supervisor';

    if (!usuario || !tienePermiso) {
      navigation.goBack();
      return;
    }

    const cargaInicial = setTimeout(() => {
      void cargarClientes()
        .catch((error: unknown) => {
          console.error('Error cargando clientes:', error);
          modalService.show({
            title: 'No se pudo cargar el listado',
            message: 'Ocurrió un error al consultar los clientes.',
            confirmText: 'Aceptar',
            showCancel: false,
          });
        })
        .finally(() => setCargando(false));
    }, 0);

    return () => clearTimeout(cargaInicial);
  }, [cargarClientes, navigation, usuario]);

  const refrescar = async () => {
    setActualizando(true);
    try {
      await cargarClientes();
    } catch (error: unknown) {
      console.error('Error actualizando clientes:', error);
      modalService.show({
        title: 'No se pudo actualizar',
        message: 'Revisa tu conexión e intenta nuevamente.',
        confirmText: 'Aceptar',
        showCancel: false,
      });
    } finally {
      setActualizando(false);
    }
  };

  const renderCliente = ({ item }: { item: Cliente }) => {
    return (
      <View style={styles.clienteCard}>
        {item.foto_url ? (
          <Image
            source={{ uri: item.foto_url }}
            style={styles.foto}
            accessibilityLabel={`Foto de ${item.nombre}`}
          />
        ) : (
          <View style={styles.fotoVacia}>
            <Ionicons name="person" size={42} color="#FFF7ED" />
          </View>
        )}
        <View style={styles.datos}>
          <Text style={styles.nombre}>
            {item.apellido}, {item.nombre}
          </Text>
          <Text style={styles.email}>{item.email}</Text>
          <Text
            style={[
              styles.estado,
              item.estado_aprobacion === 'aprobado' && styles.estadoAprobado,
              item.estado_aprobacion === 'rechazado' && styles.estadoRechazado,
            ]}
          >
            {item.estado_aprobacion === 'aprobado' ? 'ACEPTADO' : 'RECHAZADO'}
          </Text>
        </View>
      </View>
    );
  };

  const clientesFiltrados = clientes.filter(
    (cliente) => cliente.estado_aprobacion === filtroActivo
  );

  return (
    <LinearGradient colors={['#C27800', '#814c44', '#460000']} style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Ionicons name="arrow-back" size={28} color="#FFF7ED" />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Clientes Evaluados</Text>
          <Text style={styles.subtitle}>Historial de aceptados y rechazados</Text>
        </View>
      </View>

      {cargando ? (
        <ActivityIndicator size="large" color="#FFF7ED" style={styles.cargando} />
      ) : (
        <>
          <View style={styles.filtros} accessibilityRole="tablist">
            {FILTROS_CLIENTES.map(({ estado, etiqueta }) => {
              const seleccionado = filtroActivo === estado;
              return (
                <Pressable
                  key={estado}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: seleccionado }}
                  style={[styles.filtro, seleccionado && styles.filtroActivo]}
                  onPress={() => setFiltroActivo(estado)}
                >
                  <Text style={[styles.filtroTexto, seleccionado && styles.filtroTextoActivo]}>
                    {etiqueta}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <FlatList
            data={clientesFiltrados}
            keyExtractor={(item) => item.id}
            renderItem={renderCliente}
            contentContainerStyle={clientesFiltrados.length ? styles.lista : styles.listaVacia}
            refreshControl={
              <RefreshControl refreshing={actualizando} onRefresh={refrescar} tintColor="#FFF7ED" />
            }
            ListEmptyComponent={
              <Text style={styles.vacio}>
                No hay clientes {filtroActivo === 'aprobado' ? 'aceptados' : 'rechazados'} para
                mostrar.
              </Text>
            }
            showsVerticalScrollIndicator={false}
          />
        </>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, paddingTop: 50 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 14, marginBottom: 18 },
  headerText: { flex: 1 },
  title: { color: '#FFF7ED', fontSize: 25, fontWeight: '800' },
  subtitle: { color: '#D9F4E7', fontSize: 14, marginTop: 4 },
  cargando: { flex: 1 },
  filtros: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filtro: {
    alignItems: 'center',
    backgroundColor: 'rgba(18,5,3,0.38)',
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 4,
  },
  filtroActivo: { backgroundColor: '#F4A261', borderColor: '#F4A261' },
  filtroTexto: { color: '#FFF7ED', fontSize: 13, fontWeight: '700', textAlign: 'center' },
  filtroTextoActivo: { color: '#2E0C0A' },
  lista: { paddingBottom: 24, gap: 12 },
  listaVacia: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  vacio: { color: '#D9F4E7', fontSize: 16, textAlign: 'center' },
  clienteCard: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    padding: 12,
  },
  foto: { borderRadius: 12, height: 96, width: 84 },
  fotoVacia: {
    alignItems: 'center',
    backgroundColor: 'rgba(18,5,3,0.5)',
    borderRadius: 12,
    height: 96,
    justifyContent: 'center',
    width: 84,
  },
  datos: { flex: 1, justifyContent: 'center', paddingLeft: 14 },
  nombre: { color: '#FFF7ED', fontSize: 18, fontWeight: '800' },
  email: { color: '#D9F4E7', fontSize: 12, marginTop: 4 },
  estado: { color: '#F4A261', fontSize: 11, fontWeight: '800', marginTop: 7 },
  estadoAprobado: { color: '#9BE7A5' },
  estadoRechazado: { color: '#FF9A8B' },
});