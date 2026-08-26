declare const process: { env: Record<string, string | undefined> };

import { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Alert, Pressable, StyleSheet, Text, View, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient'; // <-- Sumamos el gradiente

import type { AuthStackParamList } from '../navigation/types';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import LoadingOverlay from '../components/LoadingOverlay';
import { signIn } from '../services/auth';

type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

const ROLES_PRUEBA = [
  { label: 'Dueño', email: process.env.EXPO_PUBLIC_DUENO_EMAIL, pass: process.env.EXPO_PUBLIC_DUENO_PASSWORD },
  { label: 'Supervisor', email: process.env.EXPO_PUBLIC_SUPERVISOR_EMAIL, pass: process.env.EXPO_PUBLIC_SUPERVISOR_PASSWORD },
  { label: 'Metre', email: process.env.EXPO_PUBLIC_METRE_EMAIL, pass: process.env.EXPO_PUBLIC_METRE_PASSWORD },
  { label: 'Mozo', email: process.env.EXPO_PUBLIC_MOZO_EMAIL, pass: process.env.EXPO_PUBLIC_MOZO_PASSWORD },
  { label: 'Cocinero', email: process.env.EXPO_PUBLIC_COCINERO_EMAIL, pass: process.env.EXPO_PUBLIC_COCINERO_PASSWORD },
  { label: 'Cantinero', email: process.env.EXPO_PUBLIC_CANTINERO_EMAIL, pass: process.env.EXPO_PUBLIC_CANTINERO_PASSWORD },
  { label: 'Cliente Registrado', email: process.env.EXPO_PUBLIC_CLIENTE_EMAIL, pass: process.env.EXPO_PUBLIC_CLIENTE_PASSWORD },
  { label: 'Cliente Anónimo', email: process.env.EXPO_PUBLIC_ANONIMO_EMAIL, pass: process.env.EXPO_PUBLIC_ANONIMO_PASSWORD },
];

export default function LoginScreen({ navigation }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  const manejarLogin = async () => {
    if (!email || !password) {
      Alert.alert('Datos incompletos', 'Por favor ingresá tu correo y contraseña.');
      return;
    }

    setCargando(true);
    const { error } = await signIn(email, password);
    setCargando(false);

    if (error) {
      Alert.alert('Error al iniciar sesión', error.message);
    }
  };

  const cargarRolPrueba = (correo?: string, clave?: string) => {
    if (correo && clave) {
      setEmail(correo);
      setPassword(clave);
    } else {
      Alert.alert('Atención', 'Asegurate de haber configurado este rol en el archivo .env');
    }
  };

  return (
    // Envolvemos toda la pantalla con el mismo gradiente del Splash Screen
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      end={{ x: 0.5, y: 1 }}
      start={{ x: 0.5, y: 0 }}
      style={styles.gradientBackground}
    >
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {cargando && <LoadingOverlay mensaje="Iniciando sesión..." />}

        <View style={styles.header}>
          <Text style={styles.routeTitle}>TryCatcheros</Text>
          <Text style={styles.description}>Ingresá tus credenciales para continuar</Text>
        </View>

        <View style={styles.testRolesContainer}>
          <Text style={styles.testRolesTitle}>Accesos rápidos (Desarrollo):</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.testRolesScroll}>
            {ROLES_PRUEBA.map((rol) => (
              <Pressable 
                key={rol.label} 
                style={styles.chip} 
                onPress={() => cargarRolPrueba(rol.email, rol.pass)}
              >
                <Text style={styles.chipText}>{rol.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={styles.form}>
          <Input
            etiqueta="Correo electrónico"
            placeholder="tu@email.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Input
            etiqueta="Contraseña"
            placeholder="********"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <Button 
          titulo="Iniciar Sesión" 
          onPress={manejarLogin} 
          cargando={cargando}
          style={{ marginTop: 12 }} 
        />

        <Pressable onPress={() => navigation.navigate('Registro')} style={styles.link}>
          <Text style={styles.linkText}>¿No tenés cuenta? Registrate acá</Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientBackground: {
    flex: 1, // Hace que el gradiente ocupe toda la pantalla real
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 28,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  routeTitle: {
    color: '#FFF7ED',
    fontSize: 32,
    fontWeight: '800',
  },
  description: {
    color: '#D9F4E7', // Actualizado para coincidir con la splash
    fontSize: 16,
    marginTop: 8,
    textAlign: 'center',
  },
  testRolesContainer: {
    marginBottom: 24,
  },
  testRolesTitle: {
    color: '#D9F4E7', // Actualizado para coincidir con la splash
    fontSize: 13,
    marginBottom: 8,
    fontWeight: '600',
  },
  testRolesScroll: {
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    backgroundColor: 'rgba(244, 162, 97, 0.15)', // Tono naranja sutil del proyecto
    borderColor: '#F4A261', // Naranja/brasa del divider de la splash
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    color: '#FFF7ED',
    fontSize: 13,
    fontWeight: '600',
  },
  form: {
    gap: 16,
    marginBottom: 24,
  },
  link: {
    alignItems: 'center',
    marginTop: 24,
    padding: 10,
  },
  linkText: {
    color: '#F4A261', // Naranja/brasa del divider
    fontSize: 15,
    fontWeight: '600',
  },
});




// import { useState } from 'react';
// import type { NativeStackScreenProps } from '@react-navigation/native-stack';
// import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

// import type { AuthStackParamList } from '../navigation/types';

// // Importamos tus componentes y servicios
// import { Input } from '../components/Input';
// import { Button } from '../components/Button';
// import LoadingOverlay from '../components/LoadingOverlay';
// import { signIn } from '../services/auth';

// type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

// export default function LoginScreen({ navigation }: LoginScreenProps) {
//   const [email, setEmail] = useState('');
//   const [password, setPassword] = useState('');
//   const [cargando, setCargando] = useState(false);

//   const manejarLogin = async () => {
//     // Validación para evitar enviar peticiones vacías a Supabase
//     if (!email || !password) {
//       Alert.alert('Datos incompletos', 'Por favor ingresá tu correo y contraseña.');
//       return;
//     }

//     setCargando(true);
    
//     // Llamada real a la base de datos
//     const { error } = await signIn(email, password);
    
//     setCargando(false);

//     if (error) {
//       Alert.alert('Error al iniciar sesión', error.message);
//     }
//     // Si fue exitoso, no hacemos nada más. index.tsx detectará la sesión y cambiará la pantalla.
//   };

//   return (
//     <View style={styles.container}>
      
//       {cargando && <LoadingOverlay mensaje="Iniciando sesión..." />}

//       <View style={styles.header}>
//         <Text style={styles.routeTitle}>TryCatcheros</Text>
//         <Text style={styles.description}>Ingresá tus credenciales para continuar</Text>
//       </View>

//       <View style={styles.form}>
//         <Input
//           etiqueta="Correo electrónico"
//           placeholder="tu@email.com"
//           keyboardType="email-address"
//           autoCapitalize="none"
//           value={email}
//           onChangeText={setEmail}
//         />

//         <Input
//           etiqueta="Contraseña"
//           placeholder="********"
//           secureTextEntry
//           value={password}
//           onChangeText={setPassword}
//         />
//       </View>

//       <Button 
//         titulo="Iniciar Sesión" 
//         onPress={manejarLogin} 
//         cargando={cargando}
//         style={{ marginTop: 12 }} 
//       />

//       <Pressable onPress={() => navigation.navigate('Registro')} style={styles.link}>
//         <Text style={styles.linkText}>¿No tenés cuenta? Registrate acá</Text>
//       </Pressable>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     backgroundColor: '#197B7D',
//     flex: 1,
//     justifyContent: 'center',
//     padding: 28,
//   },
//   header: {
//     alignItems: 'center',
//     marginBottom: 32,
//   },
//   routeTitle: {
//     color: '#FFF7ED',
//     fontSize: 32,
//     fontWeight: '800',
//   },
//   description: {
//     color: '#D8E6E4',
//     fontSize: 16,
//     marginTop: 8,
//     textAlign: 'center',
//   },
//   form: {
//     gap: 16,
//     marginBottom: 24,
//   },
//   link: {
//     alignItems: 'center',
//     marginTop: 24,
//     padding: 10,
//   },
//   linkText: {
//     color: '#F4A261',
//     fontSize: 15,
//     fontWeight: '600',
//   },
// });

















// import type { NativeStackScreenProps } from '@react-navigation/native-stack';
// import { Pressable, StyleSheet, Text, View } from 'react-native';

// import type { AuthStackParamList } from '../navigation/types';

// type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, 'Login'>;

// export default function LoginScreen({ navigation }: LoginScreenProps) {
//   return (
//     <View style={styles.container}>
//       <Text style={styles.routeTitle}>Ruta actual: Login</Text>
//       <Text style={styles.description}>Pantalla de inicio de sesión</Text>

//       <Pressable onPress={() => navigation.navigate('Registro')} style={styles.link}>
//         <Text style={styles.linkText}>Ir a Registro</Text>
//       </Pressable>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     alignItems: 'center',
//     backgroundColor: '#5c4300',
//     flex: 1,
//     justifyContent: 'center',
//     padding: 28,
//   },
//   routeTitle: {
//     color: '#FFF7ED',
//     fontSize: 30,
//     fontWeight: '800',
//   },
//   description: {
//     color: '#FFF7ED',
//     fontSize: 17,
//     marginTop: 12,
//   },
//   link: {
//     backgroundColor: '#F4A261',
//     borderRadius: 8,
//     marginTop: 28,
//     paddingHorizontal: 22,
//     paddingVertical: 14,
//   },
//   linkText: {
//     color: '#3D1F00',
//     fontSize: 16,
//     fontWeight: '700',
//   },
// });
