import React, { useState } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ProductoCard } from '../components/ProductoCard';
import { Ionicons } from '@expo/vector-icons';
import { ChatMozoModal } from '../components/ChatMozoModal';
import { useNavigation } from '@react-navigation/native';

const PRODUCTOS_MENU = [
  {
    id: 'c1', categoria: 'Comidas', nombre: 'Milanesa a la Napolitana', precio: '$14.500', tiempoElaboracion: '25 min',
    descripcion: 'Milanesa de ternera con salsa de tomate, jamón, mozzarella y orégano.',
    imagenes: [
      'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=600&q=80', 
      'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=600&q=80', 
      'https://images.unsplash.com/photo-1551326844-4df70f78d0e9?w=600&q=80'
    ],
  },
  {
    id: 'c2', categoria: 'Comidas', nombre: 'Hamburguesa Doble Queso', precio: '$11.000', tiempoElaboracion: '15 min',
    descripcion: 'Doble medallón de carne de 120g, doble cheddar, panceta y pan brioche.',
    imagenes: [
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&q=80', 
      'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=600&q=80', 
      'https://images.unsplash.com/photo-1550547660-d9450f859349?w=600&q=80'
    ],
  },
  {
    id: 'b1', categoria: 'Bebidas', nombre: 'Limonada con Menta', precio: '$3.500', tiempoElaboracion: '5 min',
    descripcion: 'Limonada natural exprimida en el momento con hojas de menta.',
    imagenes: [
      'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&q=80', 
      'https://images.unsplash.com/photo-1621263764928-df1444c5e859?w=600&q=80', 
      'https://images.unsplash.com/photo-1523624346526-b3a733ec6034?w=600&q=80'
    ],
  },
  {
    id: 'b2', categoria: 'Bebidas', nombre: 'Cerveza Artesanal IPA', precio: '$4.200', tiempoElaboracion: '5 min',
    descripcion: 'Pinta de cerveza artesanal de estilo IPA con fuerte amargor.',
    imagenes: [
      'https://images.unsplash.com/photo-1532635241-17e820acc59f?w=600&q=80', 
      'https://images.unsplash.com/photo-1580828369018-9366e604f8e6?w=600&q=80', 
      'https://images.unsplash.com/photo-1614316654210-9b48c3b060f0?w=600&q=80'
    ],
  },
  {
    id: 'p1', categoria: 'Postres', nombre: 'Flan Casero Mixto', precio: '$4.000', tiempoElaboracion: '5 min',
    descripcion: 'Flan tradicional con una porción de dulce de leche y crema chantilly.',
    imagenes: [
      'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&q=80', 
      'https://images.unsplash.com/photo-1579954115545-a95591f28bfc?w=600&q=80', 
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&q=80'
    ],
  },
  {
    id: 'p2', categoria: 'Postres', nombre: 'Helado 2 Bochas', precio: '$3.000', tiempoElaboracion: '5 min',
    descripcion: 'Helado artesanal. Sabores a elección del cliente.',
    imagenes: [
      'https://images.unsplash.com/photo-1576506295286-5cda18df43e0?w=600&q=80', 
      'https://images.unsplash.com/photo-1557142046-c704a3adf364?w=600&q=80', 
      'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?w=600&q=80'
    ],
  }
];

export const MenuScreen = ({ route }: any) => {
  const numeroMesa = route?.params?.numeroMesa || "1";
  const [categoriaActiva, setCategoriaActiva] = useState('Comidas');
  const [listHeight, setListHeight] = useState(0);
  const [chatMozoVisible, setChatMozoVisible] = useState(false);
  const navigation = useNavigation();

  const productosFiltrados = PRODUCTOS_MENU.filter(p => p.categoria === categoriaActiva);

  return (
    // Reemplazamos el View principal por LinearGradient con los colores extraídos de tu imagen
    <LinearGradient colors={['#A64B29', '#1A0804']} style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Mesa {numeroMesa}</Text>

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
        {['Comidas', 'Bebidas', 'Postres'].map((cat) => (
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
        {listHeight > 0 && (
          <FlatList
            data={productosFiltrados}
            keyExtractor={(item) => item.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            bounces={false}
            renderItem={({ item }) => (
              <ProductoCard 
                producto={item} 
                availableHeight={listHeight} 
              />
            )}
            contentContainerStyle={{ paddingBottom: 0 }}
          />
        )}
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
  }
});