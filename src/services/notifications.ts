import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../lib/supabase';

const TOKEN_STORAGE_KEY = 'expo_push_token';

export function isNotificationsSupported(): boolean {
  return (
    Platform.OS !== 'web' &&
    !__DEV__ &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

export function setupNotificationHandler() {
  if (!isNotificationsSupported()) return;

  try {
    // Expo Go no debe resolver este módulo; por eso la carga es deliberadamente dinámica.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // Las notificaciones no deben impedir que la aplicación se abra.
  }
}

export async function registerForPushNotificationsAsync() {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    console.log('[Push] Notificaciones desactivadas en Expo Go.');
    return null;
  }

  if (!isNotificationsSupported()) {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');

    if (!Device.isDevice) return null;

    const permisosActuales = await Notifications.getPermissionsAsync();
    let estadoPermiso = permisosActuales.status;

    if (estadoPermiso !== 'granted') {
      const permisosSolicitados = await Notifications.requestPermissionsAsync();
      estadoPermiso = permisosSolicitados.status;
    }

    if (estadoPermiso !== 'granted') return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Notificaciones',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'notificacion',
      });
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return null;

    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data ?? null;
  } catch {
    return null;
  }
}

export async function registrarDispositivoParaNotificaciones(usuarioId: string) {
  if (!usuarioId) {
    throw new Error('No se recibió el ID del usuario para registrar el dispositivo.');
  }

  if (!isNotificationsSupported()) return null;

  const token = await registerForPushNotificationsAsync();
  if (!token) return null;

  await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);

  const plataforma = Platform.OS === 'ios' ? 'ios' : 'android';

  const { error } = await supabase
    .from('dispositivos_notificaciones')
    .upsert(
      {
        usuario_id: usuarioId,
        expo_push_token: token,
        plataforma,
        activo: true,
        actualizado_en: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' },
    );

  if (error) {
    throw new Error(
      `No se pudo insertar el dispositivo en Supabase: ${error.message} ` +
      `(código: ${error.code ?? 'sin código'})`,
    );
  }

  return token;
}

export async function desactivarDispositivoParaNotificaciones() {
  const token = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token || !isNotificationsSupported()) return;

  const { error } = await supabase.functions.invoke('notificaciones', {
    body: { accion: 'desactivar_token', token },
  });

  if (error) throw error;
  await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
}

export type DatosPush = {
  titulo: string;
  mensaje: string;
  datos?: Record<string, string>;
};

export async function notificarPerfiles(perfiles: string[], datosPush: DatosPush) {
  if (!isNotificationsSupported()) return;

  if (datosPush.datos?.tipo === 'cliente_pendiente') return;

  const { error } = await supabase.functions.invoke('notificaciones', {
    body: { accion: 'enviar_por_perfiles', perfiles, datosPush },
  });
  if (error) throw error;
}

export async function notificarUsuario(usuarioId: string, datosPush: DatosPush) {
  if (!isNotificationsSupported()) return;

  const { error } = await supabase.functions.invoke('notificaciones', {
    body: { accion: 'enviar_a_usuario', usuarioId, datosPush },
  });
  if (error) throw error;
}

export function setupNotificationListeners(
  onNotificationReceived?: (notification: unknown) => void,
  onNotificationTapped?: (response: unknown) => void,
) {
  if (!isNotificationsSupported()) return () => undefined;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');
    const receivedSubscription = onNotificationReceived
      ? Notifications.addNotificationReceivedListener(onNotificationReceived)
      : null;
    const responseSubscription = onNotificationTapped
      ? Notifications.addNotificationResponseReceivedListener(onNotificationTapped)
      : null;

    return () => {
      receivedSubscription?.remove();
      responseSubscription?.remove();
    };
  } catch {
    return () => undefined;
  }
}

export async function getInitialNotificationResponse() {
  if (!isNotificationsSupported()) return null;

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Notifications = require('expo-notifications');
    return await Notifications.getLastNotificationResponseAsync();
  } catch {
    return null;
  }
}