import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/types';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import LoadingOverlay from '@/components/LoadingOverlay';
import { modalService } from '@/services/modal';

type RegistroScreenProps = NativeStackScreenProps<AuthStackParamList, 'Registro'>;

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
    if (!texto.trim()) {
      setErrorNombre('El nombre es obligatorio.');
    } else if (texto.trim().length < 2) {
      setErrorNombre('Debe tener al menos 3 letras.');
    } else if(texto.trim().length > 20) {
      setErrorNombre('Debe tener un máximo de 20 letras.')
    }
    else {
      setErrorNombre('');
    }
  };

  const validarApellido = (texto: string) => {
    if (!texto.trim()) {
      setErrorApellido('El apellido es obligatorio.');
    } else if (texto.trim().length < 2) {
      setErrorApellido('Debe tener al menos 2 letras.');
    }
     else if(texto.trim().length > 20) {
      setErrorNombre('Debe tener un máximo de 20 letras.')
    }
     else {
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
    const soloNumeros = /^\d+$/;
    if (!texto.trim()) {
      setErrorCuil('El CUIL es obligatorio.');
    } else if (!soloNumeros.test(texto) || texto.length !== 11) {
      setErrorCuil('El CUIL debe tener exactamente 11 números.');
    } else {
      setErrorCuil('');
    }
  };

  const validarEmail = (texto: string) => {
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!texto.trim()) {
      setErrorEmail('El correo es obligatorio.');
    } else if (!regexEmail.test(texto.trim())) {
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

    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const soloNumeros = /^\d+$/;

    const formularioValido =
      nombre.trim().length >= 2 &&
      apellido.trim().length >= 2 &&
      soloNumeros.test(dni) && (dni.length >= 7 && dni.length <= 8) &&
      soloNumeros.test(cuil) && cuil.length === 11 &&
      regexEmail.test(email.trim()) &&
      password.length >= 6 &&
      password === confirmPassword;

    if (!formularioValido) {
      Alert.alert('Formulario inválido', 'Revisa los campos marcados en rojo antes de continuar.');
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

      //PONER MODAL MOSTRANDO REGISTRO EXITOSO Y REDIRECCIÓN AL LOGIN
      console.log('Inicio de sesión Exitoso', data)
    } catch (err: any) {
      //MOSTRAR MODAL MOSTRANDO REGISTRO FALLIDO Y VERIFICACIÓN DE LOS CAMPOS
    } finally {
      setCargando(false);
    }
  };

  return (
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
              setDni(texto);
              validarDni(texto);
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
              setCuil(texto);
              validarCuil(texto);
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

        <Text style={styles.linkText} onPress={() => navigation.navigate('Login')}>
          ¿Ya tienes cuenta? <Text style={styles.linkHighlight}>Inicia sesión</Text>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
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
    <View style={styles.container}>
      <Text style={styles.routeTitle}>Ruta actual: Registro</Text>
      <Text style={styles.description}>Pantalla de creación de cuenta</Text>

      <Pressable onPress={handleBackToLogin} style={styles.link}>
        <Text style={styles.linkText}>Volver a Login</Text>
      </Pressable>
    </View>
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