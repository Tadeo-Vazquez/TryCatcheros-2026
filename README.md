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
| Inicialización del proyecto en Expo y modularización | Tadeo Vázquez | 22/8 | 23/8 | vazquezBranch | Problemas con version de expo para windows con la ofrecida por Play Store para android. Solucion: Usar la version atrasada que ofrecía playstore en ambos
| Crear proyecto en supabase y diseñar las tablas iniciales | Emiliano Garcia y Joel Monzón | 23/8 | 23/8 | --- |
| Diseño de Splash Screen estatica y dinamica | Tadeo Vázquez | 24/8 | 27/8 | vazquezBranch |
| Generar formulario de inicio de sesión con botones de inicio rápido | Joel Monzón | 24/9 | 28/9 | monzonBranch |
| Desarrollar logica de cierre de sesión | Emiliano García | 24/8 | 29/8 | garciaBranch |
| Actualizar y compatibilizar version de expo con la de expo go de android | Tadeo Vázquez | 5/9 | 6/9 | vazquezBranch | Se actualizó el expo go de la Play Store por lo que se tuvo que hacer esta actualizacion del repositorio de v54 a v57 de expo. Se realizaron pequeños cambios de metodos y funciones de expo que cambiaron con la versión |
| Diseño preliminar de las primeras pantallas de funcionalidades para usuarios | Sergio Moyano | 6/9 | 9/9 | moyanoBranch | La demora en entregar pantallas y Joe colaboró , lo que dio conflictos en el merge luego. |
| Desarrollo de la logica y relacion con supabase de la pantalla de agregar empleado | Sergio Moyano | 9/9 | 10/9 | moyanoBranch |  |
| Desarrollo de la logica y relacion con supabase de la pantalla de agregar comida | Tadeo Vázquez | 9/9 | 10/9 | vazquezBranch |  |
| Reutilizar logica de la pantalla de agregar comida para la pantalla de agregar bebida | Tadeo Vázquez | 10/9 | 10/9 | vazquezBranch |  |
| Desarrollo de la logica y relacion con supabase de la pantalla de agregar mesa | Emiliano García | 9/9 | 11/9 | garciaBranch | Problema con libreria response-blob que generaba jpg corruptos. Arreglado usando expo-file-system |
| Desarrollo de la logica y relacion con supabase de la pantalla de creacion de un cliente registrado | Joel Monzón | 9/9 | 11/9 | monzonBranch | Problemas con librerias deprecadas que quedaron de versiones anteriores de la app |
| Diseño del home de cada rol | Vazquez Tadeo | 12/9 | 15/ | vazquezBranch |  |
| Crear listado de clientes registrados para dueños o supervisores los administren | Joel Monzon | 14/9 | 16/9 | monzonBranch |  |
| Otorgarles la capacidad de rechazar o aceptar clientes registrados desde el listado a dueños o supervisores | Emiliano Garcia | 20/9 | 21/9 | garciaBranch |  |
| Agregar posibilidad de acceder a la app como cliente anonimo | Segio Moyano | 20/9 | 22/9 | moyanoBranch |  |
| Agregar posibilidad para el metre de asignar mesa a un cliente registrado | Tadeo Vazquez | 21/9 | 22/9 | vazquezBranch |  |
| Hacer testing de ui/ux | Equipo entero | 23/9 | 25/9 | main |  |






**Líder del grupo:** *Tadeo Vázquez*

## Imágenes de la aplicación

### 1. Splash screen estática
<img width="303" height="600" alt="image" src="https://github.com/user-attachments/assets/2761a13d-1b1c-43e2-abba-08ba996a00a5" />

### 2. Splash screen dinámica 
#### Se muestra tras la estática , animando el logo para que suba y haciendo aparecer los demas datos con barra de carga
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/2cf7f039-b0ea-47cd-99d9-886b199d969e" />

### 3. Formulario de ingreso con botones de acceso rápido
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/1ff231fb-99ad-4cdb-8151-90bb3b4eb000" />

### 3. Formulario de registro
<img width="200" height="556" alt="image" src="https://github.com/user-attachments/assets/a51d0005-6e5e-4386-a9ad-1ba8f127b0dd" />
<img width="200" height="556" alt="image" src="https://github.com/user-attachments/assets/d94f636d-7fdb-4556-acba-2fff7522e8dd" />

### 4. Gestion de mesas
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/3dc126ff-198e-43d5-a2f7-8823b6bedd93" />

### 5. Alta de empleados
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/2410464c-6261-423b-ab48-9c83e9dbe07a" />

### 6. Carga de bebidas
<img width="210" height="456" alt="image" src="https://github.com/user-attachments/assets/fbd66a92-f9c7-4231-bdbd-ece40d4442cb" />
<img width="210" height="456" alt="image" src="https://github.com/user-attachments/assets/122053f9-7c31-4588-a7e0-0fc86d197f82" />

### 7. Carga de comidas
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/bc89c547-3f35-4b56-b75f-57c742f4fb20" />
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/4fa0ff2b-7b3b-42e2-9f20-2582a771e01c" />

### 8.

### 9.

### 10.

### 11.

### 12.

### 13.

### 14.

### 15.




