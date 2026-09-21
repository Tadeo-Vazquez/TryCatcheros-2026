import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';

const isExpoGo = Constants.appOwnership === 'expo';

if (!isExpoGo) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function registerForPushNotificationsAsync() {
  if (isExpoGo) {
    console.log('Push Notifications desactivadas en desarrollo local (Expo Go)');
    return null;
  }

  if (!Device.isDevice) {
    throw new Error('Las notificaciones push requieren un dispositivo físico.');
  }

  const permisosActuales = await Notifications.getPermissionsAsync();
  let estadoPermiso = permisosActuales.status;

  if (estadoPermiso !== 'granted') {
    const permisosSolicitados = await Notifications.requestPermissionsAsync();
    estadoPermiso = permisosSolicitados.status;
  }

  if (estadoPermiso !== 'granted') {
    throw new Error('El permiso para recibir notificaciones fue rechazado.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Notificaciones',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      sound: 'notificacion',
    });
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error('No se encontró el projectId de Expo.');
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  if (!token.data) {
    throw new Error('Expo no devolvió un token de notificaciones.');
  }

  return token.data;
}

export async function registrarDispositivoParaNotificaciones(usuarioId: string) {
  if (!usuarioId) {
    throw new Error('No se recibió el ID del usuario para registrar el dispositivo.');
  }

  const token = await registerForPushNotificationsAsync();
  if (!token) return null;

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

export type DatosPush = {
  titulo: string;
  mensaje: string;
  datos?: Record<string, string>;
};

async function enviarPush(tokens: string[], datosPush: DatosPush) {
  if (tokens.length === 0 || isExpoGo) return;

  const mensajes = tokens.map((token) => ({
    to: token,
    sound: 'default',
    title: datosPush.titulo,
    body: datosPush.mensaje,
    data: datosPush.datos,
  }));

  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(mensajes),
  });

  if (!response.ok) {
    throw new Error(`Expo Push devolvió ${response.status}: ${await response.text()}`);
  }

  const resultado = await response.json() as {
    data?: { status?: string; message?: string; details?: { error?: string } }[];
  };
  const errores = (resultado.data ?? []).filter((ticket) => ticket.status === 'error');
  if (errores.length > 0) {
    throw new Error(`Expo rechazó la notificación: ${JSON.stringify(errores)}`);
  }
}

export async function notificarPerfiles(perfiles: string[], datosPush: DatosPush) {
  const { data: usuarios, error: usuariosError } = await supabase
    .from('usuarios')
    .select('id')
    .in('perfil', perfiles);

  if (usuariosError) throw usuariosError;

  const ids = (usuarios ?? []).map((usuario) => usuario.id);
  if (ids.length === 0) return;

  const { data: dispositivos, error: dispositivosError } = await supabase
    .from('dispositivos_notificaciones')
    .select('expo_push_token')
    .in('usuario_id', ids)
    .eq('activo', true);

  if (dispositivosError) throw dispositivosError;

  await enviarPush(
    (dispositivos ?? []).map((dispositivo) => dispositivo.expo_push_token),
    datosPush,
  );
}

export async function notificarUsuario(usuarioId: string, datosPush: DatosPush) {
  const { data: dispositivos, error } = await supabase
    .from('dispositivos_notificaciones')
    .select('expo_push_token')
    .eq('usuario_id', usuarioId)
    .eq('activo', true);

  if (error) throw error;

  await enviarPush(
    (dispositivos ?? []).map((dispositivo) => dispositivo.expo_push_token),
    datosPush,
  );
}