declare const process: { env: Record<string, string | undefined> };
import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons'; // Paquete de iconos integrado en Expo

// Definimos los nombres válidos para los íconos de Ionicons
type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface RolPrueba {
  label: string;
  email?: string;
  pass?: string;
  icon: IoniconName;
}

const ROLES_PRUEBA: RolPrueba[] = [
  { label: 'Dueño', email: process.env.EXPO_PUBLIC_DUENO_EMAIL, pass: process.env.EXPO_PUBLIC_DUENO_PASSWORD, icon: 'ribbon' },
  { label: 'Supervisor', email: process.env.EXPO_PUBLIC_SUPERVISOR_EMAIL, pass: process.env.EXPO_PUBLIC_SUPERVISOR_PASSWORD, icon: 'shield-checkmark' },
  { label: 'Metre', email: process.env.EXPO_PUBLIC_METRE_EMAIL, pass: process.env.EXPO_PUBLIC_METRE_PASSWORD, icon: 'person' },
  { label: 'Mozo', email: process.env.EXPO_PUBLIC_MOZO_EMAIL, pass: process.env.EXPO_PUBLIC_MOZO_PASSWORD, icon: 'restaurant' },
  { label: 'Cocinero', email: process.env.EXPO_PUBLIC_COCINERO_EMAIL, pass: process.env.EXPO_PUBLIC_COCINERO_PASSWORD, icon: 'fast-food' },
  { label: 'Cantinero', email: process.env.EXPO_PUBLIC_CANTINERO_EMAIL, pass: process.env.EXPO_PUBLIC_CANTINERO_PASSWORD, icon: 'wine' },
  { label: 'Cliente', email: process.env.EXPO_PUBLIC_CLIENTE_EMAIL, pass: process.env.EXPO_PUBLIC_CLIENTE_PASSWORD, icon: 'people' },
  { label: 'Anónimo', email: process.env.EXPO_PUBLIC_ANONIMO_EMAIL, pass: process.env.EXPO_PUBLIC_ANONIMO_PASSWORD, icon: 'eye-off' },
];

interface QuickAccessGridProps {
  onSelectRole: (email?: string, pass?: string) => void;
}

export default function QuickAccessGrid({ onSelectRole }: QuickAccessGridProps) {
  return (
    <View style={styles.quickAccessContainer}>
      <View style={styles.gridContainer}>
        {ROLES_PRUEBA.map((item) => (
          <TouchableOpacity
            key={item.label}
            style={styles.roleButton}
            onPress={() => onSelectRole(item.email, item.pass)}
          >
            <View style={styles.circleIcon}>
              <Ionicons name={item.icon} size={22} color="#FFF7ED" />
            </View>
            <Text style={styles.roleText}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  quickAccessContainer: {
    backgroundColor: 'rgba(90, 0, 0, 0.1)', // Se funde con el degradado del fondo
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    // borderBottomLeftRadius: 28,
    // borderBottomRightRadius: 28,
    paddingVertical: 18,
    paddingHorizontal: 15,
    width: '100%',
    marginBottom: 10,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14, // Mayor separación vertical entre filas
  },
  roleButton: {
    alignItems: 'center',
    width: '23%',
  },
  circleIcon: {
    width: 52,  // Botón más grande
    height: 52, // Botón más grande
    borderRadius: 26,
    backgroundColor: 'rgba(217, 119, 70, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
    elevation: 2,
  },
  roleText: {
    color: '#FFF7ED',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
});























// declare const process: { env: Record<string, string | undefined> };
// import React from 'react';
// import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';

// const ROLES_PRUEBA = [
//   { label: 'Dueño', email: process.env.EXPO_PUBLIC_DUENO_EMAIL, pass: process.env.EXPO_PUBLIC_DUENO_PASSWORD },
//   { label: 'Supervisor', email: process.env.EXPO_PUBLIC_SUPERVISOR_EMAIL, pass: process.env.EXPO_PUBLIC_SUPERVISOR_PASSWORD },
//   { label: 'Metre', email: process.env.EXPO_PUBLIC_METRE_EMAIL, pass: process.env.EXPO_PUBLIC_METRE_PASSWORD },
//   { label: 'Mozo', email: process.env.EXPO_PUBLIC_MOZO_EMAIL, pass: process.env.EXPO_PUBLIC_MOZO_PASSWORD },
//   { label: 'Cocinero', email: process.env.EXPO_PUBLIC_COCINERO_EMAIL, pass: process.env.EXPO_PUBLIC_COCINERO_PASSWORD },
//   { label: 'Cantinero', email: process.env.EXPO_PUBLIC_CANTINERO_EMAIL, pass: process.env.EXPO_PUBLIC_CANTINERO_PASSWORD },
//   { label: 'Cliente', email: process.env.EXPO_PUBLIC_CLIENTE_EMAIL, pass: process.env.EXPO_PUBLIC_CLIENTE_PASSWORD },
//   { label: 'Anónimo', email: process.env.EXPO_PUBLIC_ANONIMO_EMAIL, pass: process.env.EXPO_PUBLIC_ANONIMO_PASSWORD },
// ];

// interface QuickAccessGridProps {
//   onSelectRole: (email?: string, pass?: string) => void;
// }

// export default function QuickAccessGrid({ onSelectRole }: QuickAccessGridProps) {
//   return (
//     <View style={styles.quickAccessContainer}>
//       <View style={styles.gridContainer}>
//         {ROLES_PRUEBA.map((item) => (
//           <TouchableOpacity
//             key={item.label}
//             style={styles.roleButton}
//             onPress={() => onSelectRole(item.email, item.pass)}
//           >
//             <View style={styles.circleIcon}>
//               <Text style={styles.iconText}>👤</Text>
//             </View>
//             <Text style={styles.roleText}>{item.label}</Text>
//           </TouchableOpacity>
//         ))}
//       </View>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   quickAccessContainer: {
//     backgroundColor: 'rgba(70, 0, 0, 0.55)',
//     // Bordes redondeados simétricos arriba y abajo (tipo tarjeta flotante)
//     borderTopLeftRadius: 28,
//     borderTopRightRadius: 28,
//     borderBottomLeftRadius: 28,
//     borderBottomRightRadius: 28,
//     paddingVertical: 18,
//     paddingHorizontal: 15,
//     width: '100%',
//     marginBottom: 10, // Margen para que no quede pegado al borde inferior del celular
//   },
//   gridContainer: {
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//     justifyContent: 'space-between',
//     rowGap: 14, // Aumenta la separación vertical entre filas de botones
//   },
//   roleButton: {
//     alignItems: 'center',
//     width: '23%',
//   },
//   circleIcon: {
//     width: 52,  // Tamaño de círculo más grande
//     height: 52, // Tamaño de círculo más grande
//     borderRadius: 26, // La mitad de ancho/alto para mantenerlo redondo
//     backgroundColor: 'rgba(217, 119, 70, 0.9)',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginBottom: 6,
//     elevation: 3,
//   },
//   iconText: {
//     fontSize: 20, // Emoji/ícono más grande acorde al nuevo círculo
//   },
//   roleText: {
//     color: '#FFF7ED',
//     fontSize: 11,
//     fontWeight: '600',
//     textAlign: 'center',
//   },
// });










// declare const process: { env: Record<string, string | undefined> };
// import React from 'react';
// import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';

// const ROLES_PRUEBA = [
//   { label: 'Dueño', email: process.env.EXPO_PUBLIC_DUENO_EMAIL, pass: process.env.EXPO_PUBLIC_DUENO_PASSWORD },
//   { label: 'Supervisor', email: process.env.EXPO_PUBLIC_SUPERVISOR_EMAIL, pass: process.env.EXPO_PUBLIC_SUPERVISOR_PASSWORD },
//   { label: 'Metre', email: process.env.EXPO_PUBLIC_METRE_EMAIL, pass: process.env.EXPO_PUBLIC_METRE_PASSWORD },
//   { label: 'Mozo', email: process.env.EXPO_PUBLIC_MOZO_EMAIL, pass: process.env.EXPO_PUBLIC_MOZO_PASSWORD },
//   { label: 'Cocinero', email: process.env.EXPO_PUBLIC_COCINERO_EMAIL, pass: process.env.EXPO_PUBLIC_COCINERO_PASSWORD },
//   { label: 'Cantinero', email: process.env.EXPO_PUBLIC_CANTINERO_EMAIL, pass: process.env.EXPO_PUBLIC_CANTINERO_PASSWORD },
//   { label: 'Cliente', email: process.env.EXPO_PUBLIC_CLIENTE_EMAIL, pass: process.env.EXPO_PUBLIC_CLIENTE_PASSWORD },
//   { label: 'Anónimo', email: process.env.EXPO_PUBLIC_ANONIMO_EMAIL, pass: process.env.EXPO_PUBLIC_ANONIMO_PASSWORD },
// ];

// interface QuickAccessGridProps {
//   onSelectRole: (email?: string, pass?: string) => void;
// }

// export default function QuickAccessButton({ onSelectRole }: QuickAccessGridProps) {
//   return (
//     <View style={styles.quickAccessContainer}>
//       <View style={styles.gridContainer}>
//         {ROLES_PRUEBA.map((item) => (
//           <TouchableOpacity
//             key={item.label}
//             style={styles.roleButton}
//             onPress={() => onSelectRole(item.email, item.pass)}
//           >
//             <View style={styles.circleIcon}>
//               <Text style={styles.iconText}>👤</Text>
//             </View>
//             <Text style={styles.roleText}>{item.label}</Text>
//           </TouchableOpacity>
//         ))}
//       </View>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   quickAccessContainer: {
//     backgroundColor: 'rgba(70, 0, 0, 0.45)',
//     borderTopLeftRadius: 28,
//     borderTopRightRadius: 28,
//     paddingVertical: 14,
//     paddingHorizontal: 15,
//     width: '100%',
//   },
//   gridContainer: {
//     flexDirection: 'row',
//     flexWrap: 'wrap',
//     justifyContent: 'space-between',
//   },
//   roleButton: {
//     alignItems: 'center',
//     width: '23%',
//     marginBottom: 10,
//   },
//   circleIcon: {
//     width: 44,
//     height: 44,
//     borderRadius: 22,
//     backgroundColor: 'rgba(217, 119, 70, 0.85)',
//     justifyContent: 'center',
//     alignItems: 'center',
//     marginBottom: 4,
//     elevation: 3,
//   },
//   iconText: {
//     fontSize: 16,
//   },
//   roleText: {
//     color: '#FFF7ED',
//     fontSize: 10,
//     fontWeight: '600',
//     textAlign: 'center',
//   },
// });