import * as ImagePicker from 'expo-image-picker';

export const useLivePhoto = () => {
  const tomarFoto = async (): Promise<{ uri?: string; error?: string }> => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    
    if (status !== 'granted') {
      return { error: 'Se necesita acceso a la cámara para tomar la foto.' };
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'], // <-- Corrección aplicada aquí
      allowsEditing: false,
      quality: 0.8,
    });

    if (!result.canceled && result.assets && result.assets.length > 0) {
      return { uri: result.assets[0].uri };
    }

    return { error: 'Captura cancelada' };
  };

  return { tomarFoto };
};