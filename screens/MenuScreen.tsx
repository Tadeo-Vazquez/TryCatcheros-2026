import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ProductoCard } from '../components/ProductoCard';
import { Ionicons } from '@expo/vector-icons';
import { ChatMozoModal } from '../components/ChatMozoModal';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase';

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

export const MenuScreen = ({ route }: any) => {
  const numeroMesa = route?.params?.numeroMesa || "1";
  const [categoriaActiva, setCategoriaActiva] = useState<Categoria>('Comidas');
  const [listHeight, setListHeight] = useState(0);
  const [chatMozoVisible, setChatMozoVisible] = useState(false);
  const [productos, setProductos] = useState<ProductoDB[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const navigation = useNavigation();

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
    }));

  return (
    // Reemplazamos el View principal por LinearGradient con los colores extraídos de tu imagen
    <LinearGradient colors={['#A64B29', '#1A0804']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ paddingRight: 10 }}>
            <Ionicons name="arrow-back" size={26} color="#FFF" />
          </TouchableOpacity>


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
              />
            )}
            contentContainerStyle={{ paddingBottom: 0 }}
          />
        ))}
      </View>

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
    flex: 1,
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
});