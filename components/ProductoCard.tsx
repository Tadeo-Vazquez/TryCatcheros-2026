import React, { useState, useRef } from 'react';
import { View, Text, FlatList, Image, StyleSheet, Dimensions, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const CarruselImagenes = ({ imagenes }: { imagenes: string[] }) => {
  const [indiceActual, setIndiceActual] = useState(0);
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
    <View style={styles.carouselContainer}>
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
          length: width,
          offset: width * index,
          index,
        })}
        // Se le asigna flex: 1 a la lista para que tome el alto del contenedor padre
        style={{ flex: 1 }} 
        renderItem={({ item }) => (
          // SOLUCIÓN DEFINITIVA: height: '100%' en listas horizontales en lugar de flex: 1
          <View style={{ width: width, height: 350, backgroundColor: '#110502' }}>
            <Image 
              source={{ uri: item }} 
              style={{ width: '100%', height: '100%', resizeMode: 'cover', opacity: 0.9 }} 
            />
          </View>
        )}
      />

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

export const ProductoCard = ({ producto, availableHeight }: { producto: any, availableHeight: number }) => (
  // El fallback de 600 evita que la app muera si availableHeight tarda un milisegundo en calcularse
  <View style={[styles.card, { height: availableHeight > 0 ? availableHeight : 600, width: width }]}>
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
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'transparent',
    width: width,
  },
  carouselContainer: {
    flex: 1, // Toma todo el alto que sobra arriba de los textos
    width: width,
    justifyContent: 'center',
  },
  arrowButton: {
    position: 'absolute',
    top: '50%', 
    marginTop: -70, 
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
    width: width, 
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
});