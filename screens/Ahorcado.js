import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Vibration, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import { useNavigation, useRoute } from '@react-navigation/native';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  withSpring,
  withSequence,
  withDelay,
  interpolate 
} from 'react-native-reanimated';
import { modalService } from '../services/modal';
import { useAuth } from '../lib/context/AuthContext';
import { registrarResultadoJuego } from '../services/juegos';

const LEVELS = [
  { word: 'MENU', hint: 'Lista detallada de todas las comidas y bebidas' },
  { word: 'POSTRE', hint: 'El plato dulce que se pide al final de la comida' },
  { word: 'PARRILLA', hint: 'El lugar caliente donde el asador hace su magia' },
  { word: 'EMPANADA', hint: 'Masa rellena, horneada o frita, ideal para compartir' },
  { word: 'ASADO', hint: 'Preparación de carne cocinada lentamente a la parrilla' },
  { word: 'MOZO', hint: 'Persona que atiende las mesas y toma los pedidos' },
  { word: 'RESERVA', hint: 'Solicitud anticipada de una mesa en el restaurante' },
  { word: 'ENSALADA', hint: 'Combinación fresca de vegetales y otros ingredientes' }
];

const shuffleArray = (items) => {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
};

const selectLevels = () => shuffleArray(LEVELS).slice(0, 3);

const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const KEYBOARD_ROWS = [
  ALPHABET.slice(0, 9),
  ALPHABET.slice(9, 18),
  ALPHABET.slice(18, 27),
];

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);

const AnimatedKey = ({ letter, guessed, isCorrect, isWrong, onPress, keySize }) => {
  const shakeX = useSharedValue(0);

  React.useEffect(() => {
    if (isWrong) {
      shakeX.value = withSequence(
        withTiming(8, { duration: 40 }),
        withTiming(-8, { duration: 40 }),
        withTiming(8, { duration: 40 }),
        withTiming(0, { duration: 40 })
      );
    } else {
      shakeX.value = 0;
    }
  }, [isWrong]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: shakeX.value }]
    };
  });

  return (
    <AnimatedTouchableOpacity
      style={[
        styles.keyButton,
        { width: keySize },
        isCorrect && styles.keyCorrect,
        isWrong && styles.keyWrong,
        animatedStyle,
      ]}
      onPress={() => onPress(letter)}
      disabled={guessed}
      activeOpacity={0.7}
    >
      <Text style={[styles.keyText, (isCorrect || isWrong) && styles.keyTextDisabled]}>
        {letter}
      </Text>
    </AnimatedTouchableOpacity>
  );
};

const AnimatedLetterBox = ({ char, isGuessed, index, isLevelWon }) => {
  const flip = useSharedValue(0);
  const scale = useSharedValue(1);
  const translateY = useSharedValue(0);

  React.useEffect(() => {
    if (isGuessed) {
      flip.value = withTiming(1, { duration: 400 });
      scale.value = withSequence(
        withTiming(1.1, { duration: 150 }),
        withSpring(1, { damping: 10, stiffness: 100 })
      );
    } else {
      flip.value = 0;
      scale.value = 1;
    }
  }, [isGuessed]);

  React.useEffect(() => {
    if (isLevelWon) {
      translateY.value = withDelay(
        index * 80, 
        withSequence(
          withTiming(-20, { duration: 150 }),
          withTiming(0, { duration: 150 })
        )
      );
    } else {
      translateY.value = 0;
    }
  }, [isLevelWon, index]);

  const animatedStyle = useAnimatedStyle(() => {
    const spinVal = interpolate(flip.value, [0, 1], [0, 180]);
    return {
      transform: [
        { translateY: translateY.value },
        { rotateX: `${spinVal}deg` },
        { scale: scale.value }
      ],
      backgroundColor: flip.value > 0.5 ? '#D95D39' : 'transparent',
      borderBottomWidth: flip.value > 0.5 ? 0 : 3,
    };
  });

  const textAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ rotateX: flip.value > 0.5 ? '180deg' : '0deg' }],
      opacity: flip.value > 0.5 ? 1 : 0,
    };
  });

  return (
    <Animated.View style={[styles.letterBox, animatedStyle]}>
      <Animated.Text style={[styles.letterText, textAnimatedStyle]}>
        {char}
      </Animated.Text>
    </Animated.View>
  );
};

export default function Ahorcado() {
  const navigation = useNavigation();
  const route = useRoute();
  const { usuario } = useAuth();
  const onBack = () => navigation.goBack();
  const pedidoId = route.params?.pedidoId;
  const { width } = useWindowDimensions();
  const keySize = Math.floor((width - 108) / 9);
  
  const [currentLevel, setCurrentLevel] = useState(0);
  const [gameLevels, setGameLevels] = useState(selectLevels);
  const [lives, setLives] = useState(5);
  const [guessedLetters, setGuessedLetters] = useState([]);
  
  const matchPlayer = useAudioPlayer(require('../assets/sonidos/match.mp3'));
  const errorPlayer = useAudioPlayer(require('../assets/sonidos/error.mp3'));

  const shakeTranslateX = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: shakeTranslateX.value }],
    };
  });

  const currentWord = gameLevels[currentLevel].word;
  const currentHint = gameLevels[currentLevel].hint;
  
  const isGuessed = (letter) => guessedLetters.includes(letter);
  const isLevelWon = currentWord.split('').every(char => isGuessed(char));

  const initLevel = (levelIndex) => {
    setCurrentLevel(levelIndex);
    setGuessedLetters([]);
    setLives(5);
  };

  const resetGame = () => {
    setGameLevels(selectLevels());
    initLevel(0);
  };

  const mostrarResultadoFinal = async (gano, mensaje) => {
    try {
      const resultado = await registrarResultadoJuego(pedidoId, usuario?.id, 'ahorcado', gano);
      modalService.show({
        title: gano ? '¡Ganaste el juego!' : '¡Perdiste!',
        message: gano && resultado.descuentoAplicado
          ? `${mensaje} Obtuviste un descuento del 10% en tu pedido.`
          : gano && !resultado.primerIntento
            ? `${mensaje} El descuento solo se otorga en el primer intento.`
            : mensaje,
        confirmText: gano ? 'Jugar de nuevo' : 'Reintentar nivel',
        cancelText: 'Volver atrás',
        showCancel: true,
        showConfetti: gano,
        dismissOnBackdropPress: false,
        onCancel: onBack,
        onConfirm: gano ? resetGame : () => initLevel(currentLevel),
      });
    } catch (error) {
      console.error('No se pudo registrar el resultado del Ahorcado:', error);
      modalService.show({ title: 'No se pudo guardar el resultado', message: 'Revisá la conexión e intentá nuevamente.', confirmText: 'Aceptar', showCancel: false });
    }
  };

  const playSound = async (type) => {
    const player = type === 'match' ? matchPlayer : errorPlayer;
    await player.seekTo(0);
    player.play();
  };

  const triggerShake = () => {
    shakeTranslateX.value = withSequence(
      withTiming(10, { duration: 50 }),
      withTiming(-10, { duration: 50 }),
      withTiming(10, { duration: 50 }),
      withTiming(0, { duration: 50 })
    );
  };

  const handleGuess = (letter) => {
    if (lives <= 0 || isLevelWon || isGuessed(letter)) return;

    const newGuessed = [...guessedLetters, letter];
    setGuessedLetters(newGuessed);

    if (currentWord.includes(letter)) {
      setTimeout(() => playSound('match'), 120);

      const hasWon = currentWord.split('').every(char => newGuessed.includes(char));
      if (hasWon) {
        const waveAnimationDuration = (currentWord.length * 80) + 400; 

        if (currentLevel + 1 < gameLevels.length) {
          setTimeout(() => {
            modalService.show({
              title: '¡Nivel completado!',
              message: `Adivinaste la palabra: ${currentWord}`,
              confirmText: 'Siguiente nivel',
              showCancel: false,
              onConfirm: () => initLevel(currentLevel + 1),
            });
          }, waveAnimationDuration);
        } else {
          setTimeout(() => {
            void mostrarResultadoFinal(true, 'Completaste todos los niveles gastronómicos. ¡Sos un experto!');
          }, waveAnimationDuration);
        }
      }
    } else {
      setTimeout(() => playSound('error'), 120);
      Vibration.vibrate(400); 
      triggerShake();
      
      const newLives = lives - 1;
      setLives(newLives);
      
      if (newLives === 0) {
        setTimeout(() => {
          void mostrarResultadoFinal(false, `Te quedaste sin vidas. La palabra era: ${currentWord}`);
        }, 400);
      }
    }
  };

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={{ paddingRight: 10 }}>
          <Ionicons name="arrow-back" size={26} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Ahorcado</Text>
          <Text style={styles.subtitle}>Descubrí las palabras secretas</Text>
        </View>
      </View>

      <View style={styles.gameBoard}>
        <View style={styles.boardContent}>
          
          <View style={styles.promoBanner}>
            <Ionicons name="gift-outline" size={20} color="#F4A261" />
            <Text style={styles.discountText}>Ganando al primer intento, conseguís un descuento</Text>
          </View>

          <Animated.View style={[styles.statusContainer, shakeStyle]}>
            <Text style={styles.livesText}>Vidas: {'❤️'.repeat(lives)}</Text>
            <Text style={styles.progressText}>Nivel {currentLevel + 1} de {gameLevels.length}</Text>
          </Animated.View>

          <View style={styles.wordContainer}>
            {currentWord.split('').map((char, index) => (
              <AnimatedLetterBox 
                key={index} 
                index={index}
                char={char} 
                isGuessed={isGuessed(char)} 
                isLevelWon={isLevelWon}
              />
            ))}
          </View>

          <View style={styles.keyboardContainer}>
            {KEYBOARD_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.keyboardRow}>
                {row.map((letter) => {
                  const guessed = isGuessed(letter);
                  const isCorrect = guessed && currentWord.includes(letter);
                  const isWrong = guessed && !currentWord.includes(letter);

                  return (
                    <AnimatedKey
                      key={letter}
                      letter={letter}
                      guessed={guessed}
                      isCorrect={isCorrect}
                      isWrong={isWrong}
                      onPress={handleGuess}
                      keySize={keySize}
                    />
                  );
                })}
              </View>
            ))}
          </View>

          <View style={styles.hintContainer}>
            <Ionicons name="bulb-outline" size={22} color="#F4A261" />
            <Text style={styles.hintText}>{currentHint}</Text>
          </View>

        </View>

        <View style={styles.footer}>
          <TouchableOpacity onPress={resetGame} style={styles.restartButton} activeOpacity={0.8}>
            <Ionicons name="refresh" size={20} color="#FFF" />
            <Text style={styles.restartButtonText}>Reiniciar juego</Text>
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
    width: '100%',
  },
  discountText: {
    color: '#F4A261',
    fontSize: 13,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  hintContainer: {
    alignItems: 'center',
    backgroundColor: 'rgba(18,5,3,0.5)',
    borderColor: '#3A160F',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 32,
    marginBottom: 0,
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: '100%',
  },
  hintText: {
    color: '#E0C9B8',
    fontSize: 14,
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
    marginBottom: 40,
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
  wordContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 40,
    paddingHorizontal: 10,
  },
  letterBox: {
    width: 38,
    height: 45,
    borderBottomWidth: 3,
    borderBottomColor: '#F4A261',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderRadius: 6,
  },
  letterText: {
    color: '#FFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  keyboardContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  keyboardRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keyButton: {
    backgroundColor: '#D95D39',
    height: 45,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  keyCorrect: {
    backgroundColor: '#2E0C0A', 
    borderColor: '#F4A261',
    borderWidth: 1,
    elevation: 0,
  },
  keyWrong: {
    backgroundColor: '#120503', 
    elevation: 0,
    opacity: 0.5,
  },
  keyText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  keyTextDisabled: {
    color: '#B38A76', 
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
  },
  restartButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: 'bold',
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