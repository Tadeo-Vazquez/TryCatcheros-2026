import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import QRCode from 'react-native-qrcode-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export default function CodigoIngresoScreen() {
  const navigation = useNavigation();

  return (
    <LinearGradient colors={['#A35D19', '#5A1F15', '#2E0C0A']} style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={27} color="#FFF7ED" />
        </Pressable>
        <Text style={styles.title}>QR de ingreso</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>TRY CATCHEROS</Text>
        <Text style={styles.heading}>Solicitar una mesa</Text>
        <Text style={styles.description}>Escaneá este código con la aplicación para registrarte en la lista de espera.</Text>
        <View style={styles.qrFrame}>
          <QRCode value="trycatcheros:entrada" size={270} />
        </View>
        <Text style={styles.code}>trycatcheros:entrada</Text>
        <Text style={styles.hint}>Este código puede imprimirse y colocarse en la entrada del local.</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 22, paddingTop: 55 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 15, marginBottom: 24 },
  title: { color: '#FFF7ED', fontSize: 25, fontWeight: '800' },
  card: { alignItems: 'center', backgroundColor: '#FFF7ED', borderRadius: 18, padding: 22 },
  eyebrow: { color: '#D95D39', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  heading: { color: '#104F51', fontSize: 24, fontWeight: '800', marginTop: 8 },
  description: { color: '#5A1F15', fontSize: 14, lineHeight: 20, marginBottom: 22, marginTop: 8, textAlign: 'center' },
  qrFrame: { backgroundColor: '#FFF', padding: 12 },
  code: { color: '#104F51', fontSize: 12, fontWeight: '700', marginTop: 14 },
  hint: { color: '#885A46', fontSize: 12, lineHeight: 17, marginTop: 12, textAlign: 'center' },
});