import React, { useState, useEffect, useRef } from 'react';
import { 
  Image, StyleSheet, Text, View, TouchableOpacity, Vibration, 
  useWindowDimensions, PanResponder 
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAudioPlayer } from 'expo-audio';
import { useNavigation, useRoute } from '@react-navigation/native';
import { modalService } from '../services/modal';
import { useAuth } from '../lib/context/AuthContext';
import { registrarResultadoJuego } from '../services/juegos';

const CHEF_SIZE = 100;
const ITEM_SIZE = 45;
const CHEF_HITBOX_INSET = 20;
const ITEM_HITBOX_INSET = 8;
const WIN_SCORE = 15;
const MAX_LIVES = 3;
const SPAWN_INTERVAL = 650;
const FIRE_PROBABILITY = 0.7;
const ITEM_SPEED_MIN = 6;
const ITEM_SPEED_RANGE = 4;
const CHEF_SPRITES = [
  require('../assets/images/chef_1.png'),
  require('../assets/images/chef_2.png'),
];
const HIT_CHEF_SPRITE = require('../assets/images/golpeado.png');

export default function AtrapaPedidos() {
  const navigation = useNavigation();
  const route = useRoute();
  const { usuario } = useAuth();
  const onBack = () => navigation.goBack();
  const pedidoId = route.params?.pedidoId;
  const { width } = useWindowDimensions();
  const [gameAreaHeight, setGameAreaHeight] = useState(0);
  const [chefFrame, setChefFrame] = useState(0);
  const [chefDirection, setChefDirection] = useState('right');
  const [isChefMoving, setIsChefMoving] = useState(false);
  const [isChefHit, setIsChefHit] = useState(false);
  const chefY = Math.max(0, gameAreaHeight - CHEF_SIZE - 48);
  
  const matchPlayer = useAudioPlayer(require('../assets/sonidos/match.mp3'));
  const errorPlayer = useAudioPlayer(require('../assets/sonidos/error.mp3'));

  const [gameStatus, setGameStatus] = useState('idle');
  const [uiTick, setUiTick] = useState(0);

  const game = useRef({
    items: [],
    score: 0,
    lives: MAX_LIVES,
    isPlaying: false,
    lastSpawn: 0,
    chefX: width / 2 - CHEF_SIZE / 2,
    speedMultiplier: 1
  });

  const requestRef = useRef();
  const dragStartX = useRef(0);
  const dragStartChefX = useRef(0);
  const hasDragged = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: event => {
        dragStartX.current = event.nativeEvent.pageX;
        dragStartChefX.current = game.current.chefX;
        hasDragged.current = false;
      },
      onPanResponderMove: (evt, gestureState) => {
        const deltaX = gestureState.moveX - dragStartX.current;
        if (!hasDragged.current && Math.abs(deltaX) < 10) return;

        hasDragged.current = true;
        setIsChefMoving(true);
        const previousX = game.current.chefX;
        let newX = dragStartChefX.current + deltaX;
        if (newX < 0) newX = 0;
        if (newX > width - CHEF_SIZE) newX = width - CHEF_SIZE;
        if (newX > previousX) setChefDirection('right');
        if (newX < previousX) setChefDirection('left');
        game.current.chefX = newX;
      },
      onPanResponderRelease: () => {
        hasDragged.current = false;
        setIsChefMoving(false);
      },
      onPanResponderTerminate: () => {
        hasDragged.current = false;
        setIsChefMoving(false);
      },
    })
  ).current;

  useEffect(() => {
    if (!isChefMoving || isChefHit) {
      setChefFrame(0);
      return undefined;
    }

    const animation = setInterval(() => {
      setChefFrame(frame => (frame === 0 ? 1 : 0));
    }, 140);

    return () => clearInterval(animation);
  }, [isChefMoving, isChefHit]);

  const playSound = async (type) => {
    const player = type === 'match' ? matchPlayer : errorPlayer;
    await player.seekTo(0);
    player.play();
  };

  const mostrarResultadoFinal = async (gano, titulo, mensaje) => {
    try {
      const resultado = await registrarResultadoJuego(pedidoId, usuario?.id, 'atrapa_pedidos', gano);
      modalService.show({
        title: titulo,
        message: gano && resultado.descuentoAplicado
          ? `${mensaje} Obtuviste un descuento del 20% en tu pedido.`
          : gano && !resultado.primerIntento
            ? `${mensaje} El descuento solo se otorga en el primer intento.`
            : mensaje,
        confirmText: 'Jugar de nuevo',
        cancelText: 'Volver atrás',
        showCancel: true,
        showConfetti: gano,
        dismissOnBackdropPress: false,
        onCancel: onBack,
        onConfirm: startGame,
      });
    } catch (error) {
      console.error('No se pudo registrar el resultado de Atrapa Pedidos:', error);
      modalService.show({ title: 'No se pudo guardar el resultado', message: 'Revisá la conexión e intentá nuevamente.', confirmText: 'Aceptar', showCancel: false });
    }
  };

  const gameLoop = (time) => {
    if (!game.current.isPlaying) return;

    if (time - game.current.lastSpawn > SPAWN_INTERVAL / game.current.speedMultiplier) {
      game.current.items.push({
        id: Math.random().toString(),
        x: Math.random() * (width - ITEM_SIZE),
        y: -ITEM_SIZE,
        type: Math.random() < FIRE_PROBABILITY ? 'fire' : 'order',
        speed: (ITEM_SPEED_MIN + Math.random() * ITEM_SPEED_RANGE) * game.current.speedMultiplier,
      });
      game.current.lastSpawn = time;
    }

    let nextItems = [];
    let caughtOrder = false;
    let caughtFire = false;

    game.current.items.forEach(item => {
      item.y += item.speed;

      const chefLeft = game.current.chefX + CHEF_HITBOX_INSET;
      const chefRight = game.current.chefX + CHEF_SIZE - CHEF_HITBOX_INSET;
      const chefTop = chefY + CHEF_HITBOX_INSET;
      const chefBottom = chefY + CHEF_SIZE - CHEF_HITBOX_INSET;
      const itemLeft = item.x + ITEM_HITBOX_INSET;
      const itemRight = item.x + ITEM_SIZE - ITEM_HITBOX_INSET;
      const itemTop = item.y + ITEM_HITBOX_INSET;
      const itemBottom = item.y + ITEM_SIZE - ITEM_HITBOX_INSET;

      const inY = itemBottom > chefTop && itemTop < chefBottom;
      const inX = itemRight > chefLeft && itemLeft < chefRight;

      if (inY && inX) {
        if (item.type === 'order') caughtOrder = true;
        if (item.type === 'fire') caughtFire = true;
      } else if (item.y < gameAreaHeight) {
        nextItems.push(item);
      }
    });

    game.current.items = nextItems;

    if (caughtOrder) {
      game.current.score += 1;
      game.current.speedMultiplier += 0.05;
      playSound('match');
    }
    
    if (caughtFire) {
      game.current.lives -= 1;
      setIsChefHit(true);
      setTimeout(() => setIsChefHit(false), 500);
      Vibration.vibrate(300);
      playSound('error');
    }

    if (game.current.score >= WIN_SCORE) {
      game.current.isPlaying = false;
      setGameStatus('won');
      void mostrarResultadoFinal(true, '¡Servicio Excelente!', `Atrapaste los ${WIN_SCORE} pedidos sin quemarte. ¡El jefe de cocina está orgulloso!`);
    } else if (game.current.lives <= 0) {
      game.current.isPlaying = false;
      setGameStatus('lost');
      void mostrarResultadoFinal(false, '¡Te quemaste!', 'Perdiste tus 3 vidas. La cocina es un caos.');
    }

    setUiTick(t => t + 1);
    
    if (game.current.isPlaying) {
      requestRef.current = requestAnimationFrame(gameLoop);
    }
  };

  useEffect(() => {
    if (gameStatus === 'playing') {
      requestRef.current = requestAnimationFrame(gameLoop);
    }
    return () => cancelAnimationFrame(requestRef.current);
  }, [gameStatus]);

  const startGame = () => {
    game.current = {
      items: [],
      score: 0,
      lives: MAX_LIVES,
      isPlaying: true,
      lastSpawn: performance.now(),
      chefX: width / 2 - CHEF_SIZE / 2,
      speedMultiplier: 1
    };
    setChefFrame(0);
    setChefDirection('right');
    setIsChefMoving(false);
    setIsChefHit(false);
    setGameStatus('playing');
  };

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={{ paddingRight: 10 }}>
          <Ionicons name="arrow-back" size={26} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Lluvia de Pedidos</Text>
          <Text style={styles.subtitle}>Atrapá las comandas, esquivá el fuego</Text>
        </View>
      </View>

      <View style={styles.statusContainer}>
        <Text style={styles.livesText}>Vidas: {'❤️'.repeat(game.current.lives)}</Text>
        <Text style={styles.scoreText}>Recetas: {game.current.score} / {WIN_SCORE}</Text>
      </View>

      <View
        style={styles.gameArea}
        onLayout={({ nativeEvent }) => setGameAreaHeight(nativeEvent.layout.height)}
        {...panResponder.panHandlers}
      >
        
        {game.current.items.map(item => (
          <View 
            key={item.id} 
            style={[
              styles.item, 
              { left: item.x, top: item.y, width: ITEM_SIZE, height: ITEM_SIZE }
            ]}
          >
            {item.type === 'order' 
              ? <Ionicons name="receipt" size={ITEM_SIZE * 0.8} color="#D9F4E7" /> 
              : <MaterialCommunityIcons name="fire" size={ITEM_SIZE * 0.9} color="#FF5252" />
            }
          </View>
        ))}

        <View style={[styles.floor, { top: chefY + CHEF_SIZE - 4 }]}>
          <View style={styles.floorHighlight} />
          <View style={styles.floorTiles} />
        </View>

        <View 
          style={[
            styles.chef, 
            { left: game.current.chefX, top: chefY, width: CHEF_SIZE, height: CHEF_SIZE }
          ]}
        >
          <Image
            source={isChefHit ? HIT_CHEF_SPRITE : CHEF_SPRITES[chefFrame]}
            resizeMode="contain"
            style={[styles.chefSprite, chefDirection === 'left' && styles.chefFacingLeft]}
          />
        </View>
        
        {gameStatus === 'idle' && (
          <View style={styles.overlay}>
            <MaterialCommunityIcons name="gesture-swipe-horizontal" size={60} color="#F4A261" />
            <Text style={styles.instructions}>Arrastrá el dedo para mover al chef.</Text>
            <TouchableOpacity style={styles.startButton} onPress={startGame} activeOpacity={0.8}>
              <Text style={styles.startButtonText}>Empezar Turno</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { 
    flexDirection: 'row', alignItems: 'center', 
    paddingHorizontal: 20, marginTop: 45, marginBottom: 15 
  },
  titleContainer: { flex: 1 },
  title: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
  subtitle: { color: '#E0C9B8', fontSize: 13 },
  statusContainer: {
    backgroundColor: 'rgba(18,5,3,0.5)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderColor: '#3A160F',
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
    marginHorizontal: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  scoreText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
  livesText: { color: '#E0C9B8', fontSize: 15, fontWeight: 'bold' },
  gameArea: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
  },
  item: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chef: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chefSprite: {
    height: '100%',
    width: '100%',
  },
  chefFacingLeft: {
    transform: [{ scaleX: -1 }],
  },
  floor: {
    backgroundColor: 'rgba(18,5,3,0.72)',
    borderTopColor: '#F4A261',
    borderTopWidth: 2,
    height: 34,
    left: 0,
    position: 'absolute',
    right: 0,
  },
  floorHighlight: {
    backgroundColor: 'rgba(244,162,97,0.22)',
    height: 5,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 5,
  },
  floorTiles: {
    borderBottomColor: 'rgba(244,162,97,0.18)',
    borderBottomWidth: 1,
    borderTopColor: 'rgba(244,162,97,0.18)',
    borderTopWidth: 1,
    height: 12,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 18,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(18,5,3,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  instructions: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 20,
    marginBottom: 40,
  },
  startButton: {
    backgroundColor: '#D95D39',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
  },
  startButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { backgroundColor: '#160806', borderWidth: 1, borderColor: '#3A160F', width: '100%', maxWidth: 320, borderRadius: 16, padding: 24, alignItems: 'center' },
  modalIconBox: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  modalIconSuccess: { backgroundColor: '#162E1F' },
  modalIconError: { backgroundColor: '#331515' },
  modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginBottom: 8, textAlign: 'center' },
  modalMessage: { color: '#E0C9B8', fontSize: 15, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  modalButton: { backgroundColor: '#D95D39', width: '100%', paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  modalButtonText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
});