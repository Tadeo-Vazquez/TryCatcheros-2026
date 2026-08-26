import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

type InputProps = TextInputProps & {
  etiqueta: string;
  error?: string;
};

export function Input({ etiqueta, error, style, ...props }: InputProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{etiqueta}</Text>
      {/* Cambiamos el color de fondo y de los bordes para que combinen con el Login */}
      <TextInput placeholderTextColor="#d4a373" style={[styles.input, error && styles.inputError, style]} {...props} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  error: { color: '#ffb5a7', fontSize: 13 },
  input: { 
    backgroundColor: 'rgba(70, 0, 0, 0.5)', // Fondo rojizo semitransparente que combina con el gradiente
    borderColor: '#F4A261', // Borde naranja/brasa
    borderRadius: 10, 
    borderWidth: 1, 
    color: '#FFF7ED', 
    fontSize: 16, 
    minHeight: 50, 
    paddingHorizontal: 14 
  },
  inputError: { borderColor: '#ffb5a7', borderWidth: 2 },
  label: { color: '#FFF7ED', fontSize: 15, fontWeight: '600' },
});




// import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

// type InputProps = TextInputProps & {
//   etiqueta: string;
//   error?: string;
// };

// export function Input({ etiqueta, error, style, ...props }: InputProps) {
//   return (
//     <View style={styles.container}>
//       <Text style={styles.label}>{etiqueta}</Text>
//       <TextInput placeholderTextColor="#D8E6E4" style={[styles.input, error && styles.inputError, style]} {...props} />
//       {error ? <Text style={styles.error}>{error}</Text> : null}
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   container: { gap: 6 },
//   error: { color: '#FFD6C9', fontSize: 13 },
//   input: { backgroundColor: '#2E8C8C', borderColor: '#7FD3CD', borderRadius: 10, borderWidth: 1, color: '#FFF7ED', fontSize: 16, minHeight: 50, paddingHorizontal: 14 },
//   inputError: { borderColor: '#FFD6C9', borderWidth: 2 },
//   label: { color: '#FFF7ED', fontSize: 15, fontWeight: '600' },
// });
