import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

type InputProps = TextInputProps & {
  etiqueta: string;
  error?: string;
};

export function Input({ etiqueta, error, style, ...props }: InputProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{etiqueta}</Text>
      <TextInput
        placeholderTextColor="#fff7ed94"
        style={[styles.input, error && styles.inputError, style]}
        {...props}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 3,
  },
  error: {
    color: '#FF4D4D',
    fontSize: 11,
    marginTop: 1,
  },
  input: {
    backgroundColor: '#120503b6',
    borderColor: '#B86B5C',
    borderRadius: 8,
    borderWidth: 1,
    color: '#FFF7ED',
    fontSize: 14,
    minHeight: 42,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  inputError: {
    borderColor: '#FF4D4D',
    borderWidth: 1.5,
  },
  label: {
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '600',
  },
});