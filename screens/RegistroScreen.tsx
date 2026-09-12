import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import LoadingOverlay from '@/components/LoadingOverlay';
import { modalService } from '@/services/modal';
import { LinearGradient } from 'expo-linear-gradient';

type RegistroScreenProps = NativeStackScreenProps<AuthStackParamList, 'Registro'>;

const NOMBRE_VALIDO = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+(?:[ '-][A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$/;
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CUIL_PREFIJOS_VALIDOS = new Set(['20', '23', '24', '27']);

function esCuilValido(cuil: string, dni: string) {
  if (!/^\d{11}$/.test(cuil) || !CUIL_PREFIJOS_VALIDOS.has(cuil.slice(0, 2))) {
    return false;
  }

  const dniEsperado = dni.padStart(8, '0');
  if (cuil.slice(2, 10) !== dniEsperado) {
    return false;
  }

  const suma = cuil
    .slice(0, 10)
    .split('')
    .reduce((total, digito, indice) => total + Number(digito) * [5, 4, 3, 2, 7, 6, 5, 4, 3, 2][indice], 0);
  const resto = 11 - (suma % 11);
  const digitoVerificador = resto === 11 ? 0 : resto;

  return digitoVerificador === Number(cuil[10]);
}

export default function RegistroScreen({ navigation }: RegistroScreenProps) {
  // Estados de los campos
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [dni, setDni] = useState('');
  const [cuil, setCuil] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cargando, setCargando] = useState(false);

  // Estados de errores
  const [errorNombre, setErrorNombre] = useState('');
  const [errorApellido, setErrorApellido] = useState('');
  const [errorDni, setErrorDni] = useState('');
  const [errorCuil, setErrorCuil] = useState('');
  const [errorEmail, setErrorEmail] = useState('');
  const [errorPassword, setErrorPassword] = useState('');
  const [errorConfirmPassword, setErrorConfirmPassword] = useState('');

  // Funciones de validación reactiva
  const validarNombre = (texto: string) => {
    const valor = texto.trim();
    if (!texto.trim()) {
      setErrorNombre('El nombre es obligatorio.');
    } else if (valor.length < 2) {
      setErrorNombre('Debe tener al menos 2 caracteres.');
    } else if (valor.length > 20) {
      setErrorNombre('Debe tener un máximo de 20 letras.')
    } else if (!NOMBRE_VALIDO.test(valor)) {
      setErrorNombre('Solo se permiten letras, espacios, apóstrofes y guiones.');
    } else {
      setErrorNombre('');
    }
  };

  const validarApellido = (texto: string) => {
    const valor = texto.trim();
    if (!valor) {
      setErrorApellido('El apellido es obligatorio.');
    } else if (valor.length < 2) {
      setErrorApellido('Debe tener al menos 2 letras.');
    } else if (valor.length > 20) {
      setErrorApellido('Debe tener un máximo de 20 letras.');
    } else if (!NOMBRE_VALIDO.test(valor)) {
      setErrorApellido('Solo se permiten letras, espacios, apóstrofes y guiones.');
    } else {
      setErrorApellido('');
    }
  };

  const validarDni = (texto: string) => {
    const soloNumeros = /^\d+$/;
    if (!texto.trim()) {
      setErrorDni('El DNI es obligatorio.');
    } else if (!soloNumeros.test(texto) || texto.length < 7 || texto.length > 8) {
      setErrorDni('El DNI debe tener entre 7 y 8 números.');
    } else {
      setErrorDni('');
    }
  };

  const validarCuil = (texto: string) => {
    const valor = texto.trim();
    if (!valor) {
      setErrorCuil('El CUIL es obligatorio.');
    } else if (!/^\d{11}$/.test(valor)) {
      setErrorCuil('El CUIL debe tener exactamente 11 números.');
    } else if (!esCuilValido(valor, dni)) {
      setErrorCuil('El CUIL no coincide con el DNI o es inválido.');
    } else {
      setErrorCuil('');
    }
  };

  const validarEmail = (texto: string) => {
    if (!texto.trim()) {
      setErrorEmail('El correo es obligatorio.');
    } else if (!EMAIL_VALIDO.test(texto.trim())) {
      setErrorEmail('Ingresa un correo válido.');
    } else {
      setErrorEmail('');
    }
  };

  const validarPassword = (texto: string) => {
    if (!texto) {
      setErrorPassword('La contraseña es obligatoria.');
    } else if (texto.length < 6) {
      setErrorPassword('Debe tener al menos 6 caracteres.');
    } else {
      setErrorPassword('');
    }

    if (confirmPassword && texto !== confirmPassword) {
      setErrorConfirmPassword('Las contraseñas no coinciden.');
    } else if (confirmPassword && texto === confirmPassword) {
      setErrorConfirmPassword('');
    }
  };

  const validarConfirmPassword = (texto: string) => {
    if (!texto) {
      setErrorConfirmPassword('Confirma tu contraseña.');
    } else if (texto !== password) {
      setErrorConfirmPassword('Las contraseñas no coinciden.');
    } else {
      setErrorConfirmPassword('');
    }
  };

  // Registro en Supabase
  const handleRegistro = async () => {
    // Disparar todas las validaciones
    validarNombre(nombre);
    validarApellido(apellido);
    validarDni(dni);
    validarCuil(cuil);
    validarEmail(email);
    validarPassword(password);
    validarConfirmPassword(confirmPassword);

    const nombreValido = NOMBRE_VALIDO.test(nombre.trim());
    const apellidoValido = NOMBRE_VALIDO.test(apellido.trim());

    const formularioValido =
      nombre.trim().length >= 2 && nombre.trim().length <= 20 && nombreValido &&
      apellido.trim().length >= 2 && apellido.trim().length <= 20 && apellidoValido &&
      /^\d{7,8}$/.test(dni) &&
      esCuilValido(cuil, dni) &&
      EMAIL_VALIDO.test(email.trim()) &&
      password.length >= 6 &&
      password === confirmPassword;

    if (!formularioValido) {
      modalService.show({
        title: 'Formulario inválido',
        message: 'Revisa los campos marcados antes de continuar.',
        confirmText: 'Aceptar',
        showCancel: false,
        onConfirm: () => undefined,
      });
      return;
    }

    setCargando(true);
    try {
      const { data, error } = await supabase.rpc('registrar_usuario', {
        p_nombre: nombre.trim(),
        p_apellido: apellido.trim(),
        p_dni: dni.trim(),
        p_cuil: cuil.trim(),
        p_email: email.trim(),
        p_password: password,
      });

      if (error) throw error;

      modalService.show({
        title: '¡Registro exitoso!',
        message: 'Tu cuenta fue creada correctamente. Ahora puedes iniciar sesión.',
        confirmText: 'Ir al inicio de sesión',
        showCancel: false,
        onConfirm: () => navigation.navigate('Login'),
      });
      console.log('Registro exitoso', data);
    } catch (err: any) {
      modalService.show({
        title: 'No se pudo completar el registro',
        message: err.message || 'Verifica los datos ingresados e inténtalo nuevamente.',
        confirmText: 'Aceptar',
        showCancel: false,
        onConfirm: () => undefined,
      });
    } finally {
      setCargando(false);
    }
  };

  const handleBackToLogin = () => {
    modalService.show({
      title: 'Volver al inicio',
      message: '¿Deseas volver a la pantalla de inicio de sesión?',
      confirmText: 'Sí, volver',
      cancelText: 'Cancelar',
      onConfirm: () => navigation.navigate('Login'),
    });
  };

  return (
    <LinearGradient
      colors={['#C27800', '#814c44', '#460000']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.flex}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {cargando && <LoadingOverlay mensaje="Creando tu cuenta..." />}

        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Crear Cuenta</Text>
          <Text style={styles.subtitle}>Completa tus datos para registrarte en el sistema</Text>

          <View style={styles.form}>
          <Input
            etiqueta="Nombre"
            placeholder="Juan"
            value={nombre}
            onChangeText={(texto) => {
              setNombre(texto);
              validarNombre(texto);
            }}
            error={errorNombre}
          />

          <Input
            etiqueta="Apellido"
            placeholder="Pérez"
            value={apellido}
            onChangeText={(texto) => {
              setApellido(texto);
              validarApellido(texto);
            }}
            error={errorApellido}
          />

          <Input
            etiqueta="DNI"
            placeholder="12345678"
            value={dni}
            onChangeText={(texto) => {
              const valor = texto.replace(/\D/g, '');
              setDni(valor);
              validarDni(valor);
              validarCuil(cuil);
            }}
            keyboardType="numeric"
            maxLength={8}
            error={errorDni}
          />

          <Input
            etiqueta="CUIL"
            placeholder="20123456789"
            value={cuil}
            onChangeText={(texto) => {
              const valor = texto.replace(/\D/g, '');
              setCuil(valor);
              validarCuil(valor);
            }}
            keyboardType="numeric"
            maxLength={11}
            error={errorCuil}
          />

          <Input
            etiqueta="Correo electrónico"
            placeholder="juan.perez@ejemplo.com"
            value={email}
            onChangeText={(texto) => {
              setEmail(texto);
              validarEmail(texto);
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            error={errorEmail}
          />

          <Input
            etiqueta="Contraseña"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChangeText={(texto) => {
              setPassword(texto);
              validarPassword(texto);
            }}
            secureTextEntry
            error={errorPassword}
          />

          <Input
            etiqueta="Repetir Contraseña"
            placeholder="••••••••"
            value={confirmPassword}
            onChangeText={(texto) => {
              setConfirmPassword(texto);
              validarConfirmPassword(texto);
            }}
            secureTextEntry
            error={errorConfirmPassword}
          />

          <Button titulo="Registrarme" onPress={handleRegistro} style={styles.submitBtn} />
          </View>

          <Text style={styles.linkText} onPress={handleBackToLogin}>
            ¿Ya tienes cuenta? <Text style={styles.linkHighlight}>Inicia sesión</Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#104F51',
  },
  scrollContainer: {
    padding: 24,
    paddingBottom: 40,
  },
  title: {
    color: '#FFF7ED',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 20,
  },
  subtitle: {
    color: '#D9F4E7',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    marginTop: 6,
  },
  form: {
    gap: 14,
    width: '100%',
  },
  submitBtn: {
    marginTop: 10,
  },
  linkText: {
    color: '#D9F4E7',
    textAlign: 'center',
    marginTop: 24,
    fontSize: 14,
  },
  linkHighlight: {
    color: '#F4A261',
    fontWeight: '700',
  },
});