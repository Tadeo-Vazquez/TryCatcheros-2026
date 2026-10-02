import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Vibration, useWindowDimensions } from 'react-native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  interpolate 
} from 'react-native-reanimated';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import { useNavigation, useRoute } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { modalService } from '../services/modal';
import { useAuth } from '../lib/context/AuthContext';
import { registrarResultadoJuego } from '../services/juegos';

const ICONS = ['hamburger', 'pizza', 'coffee', 'ice-cream', 'noodles', 'chef-hat'];

const MemoCard = ({ card, onPress, cardSize }) => {
  const flip = useSharedValue(0);

  useEffect(() => {
    flip.value = withTiming(card.isFlipped || card.isMatched ? 1 : 0, { duration: 300 });
  }, [card.isFlipped, card.isMatched]);

  const backAnimatedStyle = useAnimatedStyle(() => {
    const spinVal = interpolate(flip.value, [0, 1], [0, 180]);
    return { transform: [{ rotateY: `${spinVal}deg` }] };
  });

  const frontAnimatedStyle = useAnimatedStyle(() => {
    const spinVal = interpolate(flip.value, [0, 1], [180, 360]);
    return { transform: [{ rotateY: `${spinVal}deg` }] };
  });

  return (
    <TouchableOpacity 
      activeOpacity={1} 
      onPress={onPress} 
      style={[styles.cardContainer, { width: cardSize, height: cardSize * 1.3 }]}
    >
      <Animated.View style={[styles.card, styles.cardBack, backAnimatedStyle]}>
        <MaterialCommunityIcons name="silverware-fork-knife" size={26} color="#885A46" />
      </Animated.View>
      <Animated.View style={[styles.card, styles.cardFront, frontAnimatedStyle]}>
        <MaterialCommunityIcons name={card.icon} size={32} color="#FFF" />
      </Animated.View>
    </TouchableOpacity>
  );
};

export default function MemoTest() {
  const navigation = useNavigation();
  const route = useRoute();
  const { usuario } = useAuth();
  const onBack = () => navigation.goBack();
  const pedidoId = route.params?.pedidoId;
  const { width } = useWindowDimensions();
  
  const cardSize = Math.floor((width - 60) / 4);

  const [cards, setCards] = useState([]);
  const [flippedIndices, setFlippedIndices] = useState([]);
  const [lives, setLives] = useState(5);
  const [matches, setMatches] = useState(0);
  
  const matchPlayer = useAudioPlayer(require('../assets/sonidos/match.mp3'));
  const errorPlayer = useAudioPlayer(require('../assets/sonidos/error.mp3'));

  const playSound = async (type) => {
    const player = type === 'match' ? matchPlayer : errorPlayer;
    await player.seekTo(0);
    player.play();
  };

  const initGame = () => {
    const deck = [...ICONS, ...ICONS]
      .sort(() => Math.random() - 0.5)
      .map((icon, index) => ({ 
        id: index, icon, isFlipped: false, isMatched: false 
      }));
      
    setCards(deck);
    setLives(5);
    setMatches(0);
    setFlippedIndices([]);
  };

  const mostrarResultadoFinal = async (gano, mensaje) => {
    try {
      const resultado = await registrarResultadoJuego(pedidoId, usuario?.id, 'memotest', gano);
      modalService.show({
        title: gano ? '¡Ganaste!' : '¡Perdiste!',
        message: gano && resultado.descuentoAplicado
          ? `${mensaje} Obtuviste un descuento del 15% en tu pedido.`
          : gano && !resultado.primerIntento
            ? `${mensaje} El descuento solo se otorga en el primer intento.`
            : mensaje,
        confirmText: 'Jugar de nuevo',
        cancelText: 'Volver atrás',
        showCancel: true,
        showConfetti: gano,
        dismissOnBackdropPress: false,
        onCancel: onBack,
        onConfirm: initGame,
      });
    } catch (error) {
      console.error('No se pudo registrar el resultado del Memotest:', error);
      modalService.show({ title: 'No se pudo guardar el resultado', message: 'Revisá la conexión e intentá nuevamente.', confirmText: 'Aceptar', showCancel: false });
    }
  };

  useEffect(() => {
    initGame();
  }, []);

  const handleCardPress = (index) => {
    if (flippedIndices.length === 2 || cards[index].isFlipped || cards[index].isMatched) return;

    const newFlipped = [...flippedIndices, index];
    setFlippedIndices(newFlipped);

    const newCards = [...cards];
    newCards[index].isFlipped = true;
    setCards(newCards);

    if (newFlipped.length === 2) {
      const firstIndex = newFlipped[0];
      const secondIndex = newFlipped[1];

      if (cards[firstIndex].icon === cards[secondIndex].icon) {
        setTimeout(() => playSound('match'), 200);
        newCards[firstIndex].isMatched = true;
        newCards[secondIndex].isMatched = true;
        setCards(newCards);
        setFlippedIndices([]);
        setMatches(matches + 1);

        if (matches + 1 === ICONS.length) {
          setTimeout(() => {
            void mostrarResultadoFinal(true, 'Demostraste tener excelente memoria.');
          }, 300); 
        }
      } else {
        setTimeout(() => {
          playSound('error');
          Vibration.vibrate(400); 
        }, 300); 
        
        setTimeout(() => {
          newCards[firstIndex].isFlipped = false;
          newCards[secondIndex].isFlipped = false;
          setCards(newCards);
          setFlippedIndices([]);
          
          const newLives = lives - 1;
          setLives(newLives);
          
          if (newLives === 0) {
            void mostrarResultadoFinal(false, 'Te quedaste sin vidas.');
          }
        }, 1000); 
      }
    }
  };

  const row1 = cards.slice(0, 4);
  const row2 = cards.slice(4, 8);
  const row3 = cards.slice(8, 12);

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={{ paddingRight: 10 }}>
          <Ionicons name="arrow-back" size={26} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Memo Test</Text>
          <Text style={styles.subtitle}>Memorizá y encontrá los pares</Text>
        </View>
      </View>

      <View style={styles.gameBoard}>
        <View style={styles.boardContent}>
          
          <View style={styles.promoBanner}>
            <Ionicons name="gift-outline" size={20} color="#F4A261" />
            <Text style={styles.discountText}>Ganando al primer intento, conseguís un descuento</Text>
          </View>

          <View style={styles.statusContainer}>
            <Text style={styles.livesText}>Vidas: {'❤️'.repeat(lives)}</Text>
            <Text style={styles.progressText}>{matches} de {ICONS.length} pares</Text>
          </View>
          
          <View style={styles.cardsContainer}>
            <View style={styles.gridContainer}>
              <View style={styles.row}>
                {row1.map((card, index) => (
                  <MemoCard key={card.id} card={card} onPress={() => handleCardPress(index)} cardSize={cardSize} />
                ))}
              </View>
              <View style={styles.row}>
                {row2.map((card, index) => (
                  <MemoCard key={card.id} card={card} onPress={() => handleCardPress(index + 4)} cardSize={cardSize} />
                ))}
              </View>
              <View style={styles.row}>
                {row3.map((card, index) => (
                  <MemoCard key={card.id} card={card} onPress={() => handleCardPress(index + 8)} cardSize={cardSize} />
                ))}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <TouchableOpacity onPress={initGame} style={styles.restartButton} activeOpacity={0.8}>
            <Ionicons name="refresh" size={20} color="#FFF" />
            <Text style={styles.restartButtonText}>Nueva partida</Text>
          </TouchableOpacity>
        </View>
      </View>

    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
  },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 20,
    marginTop: 38,
    marginBottom: 14,
  },
  titleContainer: { 
    flex: 1 
  },
  title: { 
    color: '#FFF', 
    fontSize: 24, 
    fontWeight: 'bold' 
  },
  subtitle: { 
    color: '#E0C9B8', 
    fontSize: 13 
  },
  gameBoard: {
    flex: 1,
    alignItems: 'center', 
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 80, 
  },
  boardContent: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 50, 
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(244, 162, 97, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(244, 162, 97, 0.4)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 24,
    gap: 10,
  },
  discountText: {
    color: '#F4A261',
    fontSize: 13,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  statusContainer: { 
    backgroundColor: 'rgba(18,5,3,0.5)', 
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 20, 
    paddingVertical: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#3A160F',
    marginBottom: 35
  },
  livesText: {
    color: '#E0C9B8',
    fontSize: 15,
    fontWeight: 'bold'
  },
  progressText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold'
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#D95D39',
    borderRadius: 25,
    paddingHorizontal: 24,
    paddingVertical: 14,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
  restartButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  gridContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 24, 
  },
  cardsContainer: {
    width: '100%',
  },
  row: { 
    flexDirection: 'row', 
    width: '100%',
    justifyContent: 'center',
    columnGap: 12, 
  },
  cardContainer: { 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  card: { 
    width: '100%', 
    height: '100%', 
    position: 'absolute', 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderRadius: 8, 
    backfaceVisibility: 'hidden', 
    elevation: 5, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    borderWidth: 1,
  },
  cardBack: { 
    backgroundColor: '#120503', 
    borderColor: '#3A160F'
  },
  cardFront: { 
    backgroundColor: '#D95D39', 
    borderColor: '#F4A261'
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#160806',
    borderWidth: 1,
    borderColor: '#3A160F',
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  modalIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#162E1F',
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalMessage: {
    color: '#E0C9B8',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  modalButton: {
    backgroundColor: '#D95D39',
    width: '100%',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
});