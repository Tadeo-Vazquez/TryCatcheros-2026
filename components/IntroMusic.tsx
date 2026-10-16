import { useEffect } from 'react';
import { DeviceEventEmitter } from 'react-native';
import { useAudioPlayer } from 'expo-audio';

import { useAuth } from '../lib/context/AuthContext';

export default function IntroMusic() {
  const { usuario } = useAuth();
  const player = useAudioPlayer(require('../assets/sonidos/musica_intro.mp3'));
  const autenticado = usuario !== null;

  useEffect(() => {
    // expo-audio configures looping through this mutable player property.
    // eslint-disable-next-line react-hooks/immutability
    player.loop = true;

    if (autenticado) {
      player.pause();
    } else {
      player.play();
    }
  }, [autenticado, player]);

  // Escucha el evento para pausar la música inmediatamente antes del cambio de estado
  useEffect(() => {
    const suscripcion = DeviceEventEmitter.addListener('silenciarIntro', () => {
      player.pause();
    });
    
    return () => {
      suscripcion.remove();
    };
  }, [player]);

  return null;
}