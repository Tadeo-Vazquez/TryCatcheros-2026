import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';

const spinnerSource = require('../assets/images/icon-spinner.png');
const spinnerUri = spinnerSource?.uri;

if (typeof spinnerUri === 'string') {
  void Image.prefetch(spinnerUri).catch(() => undefined);
}

type LoadingOverlayProps = {
  mensaje?: string;
  visible?: boolean;
};

export default function LoadingOverlay({
  mensaje = 'Cargando',
  visible = true,
}: LoadingOverlayProps) {
  const rotation = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    if (!visible) {
      return;
    }

    const spinAnimation = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.92,
          duration: 500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    spinAnimation.start();
    pulseAnimation.start();

    return () => {
      spinAnimation.stop();
      pulseAnimation.stop();
    };
  }, [pulse, rotation, visible]);

  if (!visible) {
    return null;
  }

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View accessibilityRole="progressbar" style={styles.overlay}>
      <Animated.View style={[styles.wrapper, { transform: [{ scale: pulse }] }]}>
        <View style={styles.spinnerContainer}>
          <Animated.View
            style={[styles.spinner, { transform: [{ rotate: spin }] }]}
            accessibilityLabel="Cargando"
          />
          <Image
            accessibilityLabel="Cargando"
            source={spinnerSource}
            style={styles.spinnerInner}
          />
        </View>

        {mensaje ? <Text style={styles.text}>{mensaje}</Text> : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(14, 9, 9, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
  },
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinnerContainer: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 42,
    borderWidth: 6,
    borderColor: 'rgba(255,255,255,0.08)',
    borderTopColor: '#F4A261',
    borderRightColor: '#D95D39',
    borderBottomColor: '#F4A261',
    borderLeftColor: '#D95D39',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#F4A261',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 18,
    elevation: 10,
  },
  spinnerInner: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    resizeMode: 'cover',
  },
  text: {
    marginTop: 18,
    color: '#FFF7ED',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.8,
    textTransform: 'uppercase',
    textAlign: 'center',
    opacity: 0.96,
  },
});