import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import { supabase } from '../../lib/supabase';

// Helper centralizado para verificar soporte de manera segura
export function isNotificationsSupported(): boolean {
  if (Platform.OS === 'web') return false;
  
  try {
    // Si la app corre en Expo Go, desactivamos las notificaciones
    if (isRunningInExpoGo()) return false;
  } catch {
    // Fallback por si la función no está disponible en versiones antiguas
    if (Constants.appOwnership === 'expo') return false;
  }

  return true;
}

// Inicializador seguro: Llámalo dentro de tu useEffect principal en App.tsx o _layout.tsx
export function setupNotificationHandler() {
  if (!isNotificationsSupported()) return;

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
  if (!isNotificationsSupported()) {
    console.log('[Push] Notificaciones desactivadas (Entorno no soportado o Expo Go).');
    return null;
  }

  if (!Device.isDevice) {
    console.warn('[Push] Se requiere un dispositivo físico para recibir notificaciones.');
    return null;
  }

  const permisosActuales = await Notifications.getPermissionsAsync();
  let estadoPermiso = permisosActuales.status;

  if (estadoPermiso !== 'granted') {
    const permisosSolicitados = await Notifications.requestPermissionsAsync();
    estadoPermiso = permisosSolicitados.status;
  }

  if (estadoPermiso !== 'granted') {
    console.warn('[Push] Permisos de notificación denegados.');
    return null;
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
    console.error('[Push] No se encontró el projectId de Expo en app.json.');
    return null;
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data ?? null;
  } catch (error) {
    console.error('[Push] Error al obtener el token:', error);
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
  if (tokens.length === 0 || !isNotificationsSupported()) return;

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
  if (!isNotificationsSupported()) return;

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
  if (!isNotificationsSupported()) return;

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