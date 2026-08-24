import { ActivityIndicator, Pressable, StyleSheet, Text, type PressableProps } from 'react-native';

type ButtonProps = PressableProps & {
  titulo: string;
  cargando?: boolean;
};

export function Button({ titulo, cargando = false, disabled, style, ...props }: ButtonProps) {
  return (
    <Pressable
      {...props}
      disabled={disabled || cargando}
      style={(state) => [styles.button, (disabled || cargando) && styles.disabled, state.pressed && styles.pressed, typeof style === 'function' ? style(state) : style]}>
      {cargando ? <ActivityIndicator color="#FFF7ED" /> : <Text style={styles.text}>{titulo}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', backgroundColor: '#D95D39', borderRadius: 12, minHeight: 50, justifyContent: 'center', paddingHorizontal: 20 },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  text: { color: '#FFF7ED', fontSize: 16, fontWeight: '700' },
});
