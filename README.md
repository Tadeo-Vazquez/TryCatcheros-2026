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
| Diseño del home de cada rol | Vazquez Tadeo | 12/9 | 15/9 | vazquezBranch | Inconsistencia en la paleta de colores entre roles y problemas de renderizado responsivo en pantallas pequeñas. |
| Crear listado de clientes registrados para dueños o supervisores los administren | Joel Monzon | 14/9 | 16/9 | monzonBranch | Lentitud en la carga del listado por falta de paginación en la consulta a la base de datos. |
| Otorgarles la capacidad de rechazar o aceptar clientes registrados desde el listado a dueños o supervisores | Emiliano Garcia | 20/9 | 21/9 | garciaBranch | El estado del cliente no se actualizaba automáticamente en la interfaz sin recargar la página. |
| Agregar posibilidad de acceder a la app como cliente anonimo | Segio Moyano | 20/9 | 22/9 | moyanoBranch | Corrección de ingreso rápido para anónimo con datos innecesarios. |
| Agregar posibilidad para el metre de asignar mesa a un cliente registrado | Tadeo Vazquez | 21/9 | 22/9 | vazquezBranch | Problemas de doble asignación de mesa, implementación de Supabase Realtime para evitar conflictos. |
| Hacer testing de ui/ux | Equipo entero | 23/9 | 25/9 | main | Se detectaron contrastes con bajo nivel de accesibilidad y desfases menores en los tiempos de feedback visual (spinners). |






**Líder del grupo:** *Tadeo Vázquez*

## Imágenes de la aplicación

### 1. Splash screen estática
<img width="303" height="600" alt="image" src="https://github.com/user-attachments/assets/2761a13d-1b1c-43e2-abba-08ba996a00a5" />

### 2. Splash screen dinámica 
#### Se muestra tras la estática , animando el logo para que suba y haciendo aparecer los demas datos con barra de carga
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/2cf7f039-b0ea-47cd-99d9-886b199d969e" />

### 3. Formulario de ingreso con botones de acceso rápido
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/517fb6d1-75b1-4c6d-b6e8-235a241437b7" />

### 3. Formulario de registro
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/24dd65c2-91af-40d7-be9d-ad696acf9f52" />

### 4.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/0a0cd596-fe81-4957-9166-9db2f865b9e1" />

### 5. 
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/ec08861e-4baf-4d88-88a7-86028ab7714d" />

### 6.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/92199676-6190-4359-86b0-f1553850d053" />

### 7.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/102b5dc7-7522-4803-8431-40941874a1c9" />
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/f5a3d774-7e3b-4790-a9f7-01633b1e050b" />

### 8.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/12e5568d-e33b-4d49-af24-42bd1f16d89b" />
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/84f4dfba-6db5-47c5-a8f1-f07dba3caca8" />

### 9.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/70a798d2-dbea-47e1-94ef-06c6b08d327c" />

### 10.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/3221fbd7-fb4c-4e54-a0e0-9b3f74cfb478" />

### 11.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/ad9e5e0a-6437-4ba8-b055-1ff096f0a277" />
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/15a4ab4a-5d17-496f-8e98-fd1dc9d345fe" />

### 12.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/4e9fb2e9-9eaa-473b-8709-d7c757891dd5" />

### 13.
<img width="310" height="656" alt="image" src="https://github.com/user-attachments/assets/5148d873-f9c4-44e1-a064-400ce1c9e7d9" />

### 14. Chat de mozo cliente , falta levantarlo unos pixeles
<img width="360" height="820" alt="image" src="https://github.com/user-attachments/assets/b4471f9c-92c0-4500-8810-fec13e0336e3" />


# QRs 
## Acceso lista de espera
<img width="692" height="692" alt="qr_entrarListaEspera (1)" src="https://github.com/user-attachments/assets/0112ab21-5243-454a-9a1d-313e6571fb8e" />

## QRs Mesas
### 1
<img width="692" height="692" alt="qr_entrarListaEspera (1)" src="https://odwpvvpdmqmqoghyyhyo.supabase.co/storage/v1/object/public/qrMesas/mesas/qr_mesa_1_1790128537790.svg" />
### 2
<img width="692" height="692" alt="qr_entrarListaEspera (1)" src="https://odwpvvpdmqmqoghyyhyo.supabase.co/storage/v1/object/public/qrMesas/mesas/qr_mesa_2_1790227406221.svg" />
### 3
<img width="692" height="692" alt="qr_entrarListaEspera (1)" src="https://odwpvvpdmqmqoghyyhyo.supabase.co/storage/v1/object/public/qrMesas/mesas/qr_mesa_3_1790293281562.svg" />
### 4
<img width="692" height="692" alt="qr_entrarListaEspera (1)" src="https://odwpvvpdmqmqoghyyhyo.supabase.co/storage/v1/object/public/qrMesas/mesas/qr_mesa_4_1790296720477.svg" />
### 5
<img width="692" height="692" alt="qr_entrarListaEspera (1)" src="https://odwpvvpdmqmqoghyyhyo.supabase.co/storage/v1/object/public/qrMesas/mesas/qr_mesa_5_1790352327103.svg" />



