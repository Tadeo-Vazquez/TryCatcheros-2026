# TryCatcheros 2026
<img width="454" height="454" alt="image" src="https://github.com/user-attachments/assets/0bcacdb2-725d-4795-a794-2749c89f00ea" />

Aplicación móvil para la gestión de un restaurante. Se desarrolla con React Native, Expo SDK 54, React Navigation y Supabase.

## Ejecución

1. Ejecutar `npm install`.
2. Ejecutar `npx expo start` y abrir el código QR con Expo Go en Android.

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

## Integrantes del equipo y responsabilidades

| Tarea | Responsable/s | Fecha de inicio | Fecha de finalización | Branch | Observaciones |
|---|---|---|---|---|---|
| Inicialización del proyecto en Expo y modularización | Tadeo Vázquez | 22/8 | 23/8 | vazquezBranch | Problemas con version de expo para windows con la ofrecida por play store para android. Solucion: Usar version atrasada en ambos
| Crear proyecto en supabase y diseñar las tablas iniciales | Emiliano Garcia y Joel Monzón | 23/8 | 23/8 | --- |
| Diseño de Splash Screen estatica y dinamica | Tadeo Vázquez | 24/8 | 27/8 | vazquezBranch |
| Generar formulario de inicio de sesión con botones de inicio rápido | Joel Monzón | 24/9 | 28/9 | monzonBranch |
| Desarrollar logica de cierre de sesión | Emiliano García | 24/8 | ... | garciaBranch |
| Actualizar y compatibilizar version de expo con la de expo go de android | Tadeo Vázquez | 5/9 | 6/9 | vazquezBracnh | Se realizaron pequeños cambios de metodos y funciones de expo que cambiaron con la versión |
|  |  | - | - | - |

**Líder del grupo:** *Tadeo Vázquez*

