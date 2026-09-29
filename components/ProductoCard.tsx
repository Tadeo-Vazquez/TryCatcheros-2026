import React, { useState, useRef } from 'react';
import { View, Text, FlatList, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const CarruselImagenes = ({ imagenes }: { imagenes: string[] }) => {
  const [indiceActual, setIndiceActual] = useState(0);
  const [anchoCarrusel, setAnchoCarrusel] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const onScroll = (event: any) => {
    const slideSize = event.nativeEvent.layoutMeasurement.width;
    if (slideSize > 0) {
      const index = event.nativeEvent.contentOffset.x / slideSize;
      setIndiceActual(Math.round(index));
    }
  };

  const moverCarrusel = (nuevoIndice: number) => {
    if (nuevoIndice >= 0 && nuevoIndice < imagenes.length) {
      flatListRef.current?.scrollToIndex({ index: nuevoIndice, animated: true });
    }
  };

  return (
    <View
      style={styles.carouselContainer}
      onLayout={(event) => setAnchoCarrusel(event.nativeEvent.layout.width)}
    >
      {anchoCarrusel > 0 && (
        <FlatList
          ref={flatListRef}
          data={imagenes}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          bounces={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyExtractor={(_, index) => index.toString()}
          getItemLayout={(_, index) => ({
            length: anchoCarrusel,
            offset: anchoCarrusel * index,
            index,
          })}
          style={styles.imageList}
          renderItem={({ item }) => (
            <View style={[styles.imageSlide, { width: anchoCarrusel }]}>
              <Image source={{ uri: item }} style={styles.productImage} />
            </View>
          )}
        />
      )}

      {/* Flechas */}
      {indiceActual > 0 && (
        <TouchableOpacity 
          style={[styles.arrowButton, styles.arrowLeft]} 
          onPress={() => moverCarrusel(indiceActual - 1)}
        >
          <Ionicons name="chevron-back" size={28} color="#C59D89" />
        </TouchableOpacity>
      )}

      {indiceActual < imagenes.length - 1 && (
        <TouchableOpacity 
          style={[styles.arrowButton, styles.arrowRight]} 
          onPress={() => moverCarrusel(indiceActual + 1)}
        >
          <Ionicons name="chevron-forward" size={28} color="#C59D89" />
        </TouchableOpacity>
      )}

      {/* Puntos indicadores */}
      <View style={styles.pagination}>
        {imagenes.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              indiceActual === index ? styles.dotActive : styles.dotInactive,
            ]}
          />
        ))}
      </View>
    </View>
  );
};

export const ProductoCard = ({
  producto,
  availableHeight,
  cantidad,
  onAgregar,
  onQuitar,
}: {
  producto: any;
  availableHeight: number;
  cantidad: number;
  onAgregar: () => void;
  onQuitar: () => void;
}) => (
  // El fallback de 600 evita que la app muera si availableHeight tarda un milisegundo en calcularse
  <View style={[styles.card, { height: availableHeight > 0 ? availableHeight : 600 }]}>
    <CarruselImagenes imagenes={producto.imagenes} />
    
    <View style={styles.infoContainer}>
      <View style={styles.headerRow}>
        <Text style={styles.nombre} numberOfLines={2}>{producto.nombre}</Text>
        <Text style={styles.precio}>{producto.precio}</Text>
      </View>
      
      <Text style={styles.descripcion} numberOfLines={3}>{producto.descripcion}</Text>
      
      <View style={styles.tiempoBadge}>
        <Text style={styles.textoTiempo}>Tiempo estimado de elaboración: {producto.tiempoElaboracion}</Text>
      </View>
      <View style={styles.quantityRow}>
        <Text style={styles.quantityLabel}>Cantidad para la mesa</Text>
        <View style={styles.quantityControls}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Quitar una unidad de ${producto.nombre}`}
            style={styles.quantityButton}
            onPress={onQuitar}
          >
            <Ionicons name="remove" size={20} color="#FFF7ED" />
          </TouchableOpacity>
          <Text style={styles.quantityValue}>{cantidad}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Agregar una unidad de ${producto.nombre}`}
            style={styles.quantityButton}
            onPress={onAgregar}
          >
            <Ionicons name="add" size={20} color="#FFF7ED" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    width: '100%',
  },
  carouselContainer: {
    flex: 1, // Toma todo el alto que sobra arriba de los textos
    width: '100%',
    justifyContent: 'center',
  },
  imageList: {
    flex: 1,
  },
  imageSlide: {
    alignItems: 'center',
    backgroundColor: '#110502',
    height: '100%',
    justifyContent: 'center',
  },
  productImage: {
    width: '100%',
    height: '100%',
    opacity: 0.9,
    resizeMode: 'cover',
  },
  arrowButton: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -20 }],
    width: 40,
    height: 40,
    backgroundColor: 'rgba(29, 11, 7, 0.7)', 
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    borderWidth: 1,
    borderColor: '#D95D39',
  },
  arrowLeft: {
    left: 10,
    paddingRight: 2, 
  },
  arrowRight: {
    right: 10,
    paddingLeft: 2,
  },
  pagination: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 15,
    alignSelf: 'center',
    backgroundColor: 'rgba(29, 11, 7, 0.8)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#D95D39',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginHorizontal: 5,
  },
  dotActive: {
    backgroundColor: '#D95D39',
  },
  dotInactive: {
    backgroundColor: '#C59D89',
  },
  infoContainer: {
    width: '100%',
    padding: 20,
    backgroundColor: '#1C0904', 
    borderTopWidth: 2,
    borderColor: '#D95D39', 
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  nombre: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#FFF',
    flex: 1,
    marginRight: 15,
  },
  precio: {
    fontSize: 22,
    fontWeight: '900',
    color: '#D95D39',
  },
  descripcion: {
    fontSize: 15,
    color: '#C59D89', 
    lineHeight: 22,
    marginBottom: 16,
  },
  tiempoBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'transparent', 
    paddingVertical: 6,
    paddingHorizontal: 0,
  },
  textoTiempo: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#C59D89',
  },
  quantityRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  quantityLabel: { color: '#FFF7ED', fontSize: 14, fontWeight: '700' },
  quantityControls: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  quantityButton: {
    alignItems: 'center',
    backgroundColor: '#D95D39',
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  quantityValue: { color: '#FFF7ED', fontSize: 18, fontWeight: '800', minWidth: 20, textAlign: 'center' },
});