# TryCatcheros 2026
<img width="454" height="454" alt="image" src="https://github.com/user-attachments/assets/0bcacdb2-725d-4795-a794-2749c89f00ea" />

https://github.com/
Aplicación móvil para la gestión de un restaurante. Se desarrolla con React Native, Expo SDK 54, React Navigation y Supabase.

## Ejecución

1. Copiar `.env.example` como `.env` y completar las credenciales públicas de Supabase.
2. Ejecutar `npm install`.
3. Ejecutar `npx expo start` y abrir el código QR con Expo Go en Android.

## Estructura

```text
App.tsx          Punto de entrada de la aplicación.
screens/         Pantallas organizadas por caso de uso.
components/      Controles reutilizables de interfaz.
navigation/      Flujos de autenticación y de aplicación.
services/        Acceso a Supabase y lógica compartida.
lib/             Configuración técnica de clientes externos.
assets/          Íconos e imágenes del proyecto.
```

