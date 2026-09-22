import { supabase } from '@/lib/supabase';

// ============================================================================
// EXPRESIONES REGULARES BASE
// ============================================================================
export const REGEX_SOLO_NUMEROS = /^\d+$/;
export const REGEX_NOMBRE_APELLIDO = /^[A-Za-zÁÉÍÓÚáéíóúñÑ ]+(?:[ '-][A-Za-zÁÉÍÓÚáéíóúñÑ ]+)*$/;
export const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const REGEX_PRODUCTO = /^[A-Za-zÁÉÍÓÚáéíóúñÑ0-9\s.,'()\-]+$/;

const CUIL_PREFIJOS_VALIDOS = new Set(['20', '23', '24', '27']);

// Tipo auxiliar para datos leídos del código de barras
export type DatosDni = {
  nombre?: string;
  apellido?: string;
  dni?: string;
  cuil?: string;
};

// ============================================================================
// 1. VALIDACIONES DE USUARIOS (Clientes y Empleados)
// ============================================================================

export const validarNombre = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El nombre es obligatorio.';
  if (limpio.length < 2) return 'Debe tener al menos 2 letras.';
  if (limpio.length > 25) return 'Máximo 25 caracteres.';
  if (!REGEX_NOMBRE_APELLIDO.test(limpio)) return 'Solo puede contener letras y espacios.';
  return '';
};

export const validarApellido = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El apellido es obligatorio.';
  if (limpio.length < 2) return 'Debe tener al menos 2 letras.';
  if (limpio.length > 25) return 'Máximo 25 caracteres.';
  if (!REGEX_NOMBRE_APELLIDO.test(limpio)) return 'Solo puede contener letras y espacios.';
  return '';
};

export const validarDni = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El DNI es obligatorio.';
  if (!REGEX_SOLO_NUMEROS.test(limpio)) return 'El DNI debe contener solo números.';
  if (limpio.length < 7 || limpio.length > 8) return 'El DNI debe tener 7 u 8 dígitos.';
  const num = parseInt(limpio, 10);
  if (num < 1000000 || num > 99999999) return 'Número de DNI fuera de rango válido.';
  return '';
};

export const esCuilValido = (cuil: string, dni: string): boolean => {
  if (!/^\d{11}$/.test(cuil) || !CUIL_PREFIJOS_VALIDOS.has(cuil.slice(0, 2))) {
    return false;
  }
  const dniEsperado = dni.padStart(8, '0');
  if (cuil.slice(2, 10) !== dniEsperado) {
    return false;
  }
  const multiplicadores = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = cuil
    .slice(0, 10)
    .split('')
    .reduce((total, digito, indice) => total + Number(digito) * multiplicadores[indice], 0);
  const resto = 11 - (suma % 11);
  const digitoVerificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return digitoVerificador === Number(cuil[10]);
};

export const validarCuil = (cuil: string, dni: string, obligatorio = true): string => {
  const limpio = cuil.trim();
  if (!limpio) {
    return obligatorio ? 'El CUIL es obligatorio.' : '';
  }
  if (!REGEX_SOLO_NUMEROS.test(limpio)) return 'El CUIL debe contener solo números.';
  if (limpio.length !== 11) return 'El CUIL debe tener exactamente 11 números.';
  if (!esCuilValido(limpio, dni.trim())) return 'El CUIL no corresponde al DNI ingresado.';
  return '';
};

export const validarEmail = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El correo electrónico es obligatorio.';
  if (!REGEX_EMAIL.test(limpio)) return 'Formato de correo electrónico inválido.';
  return '';
};

export const validarPassword = (valor: string): string => {
  if (!valor) return 'La contraseña es obligatoria.';
  if (valor.length < 6) return 'Debe tener al menos 6 caracteres.';
  return '';
};

export const validarConfirmPassword = (pass: string, confirm: string): string => {
  if (!confirm) return 'Confirma tu contraseña.';
  if (pass !== confirm) return 'Las contraseñas no coinciden.';
  return '';
};

export const validarFoto = (uriOrBase64: string | null): string => {
  if (!uriOrBase64) return 'La foto personal es obligatoria.';
  return '';
};

// ============================================================================
// 2. COMPROBACIONES ASÍNCRONAS EN BASE DE DATOS (Duplicados)
// ============================================================================

export const verificarDniExistente = async (dni: string): Promise<string> => {
  const limpio = dni.trim();
  if (!limpio) return '';

  const { data, error } = await supabase
    .from('usuarios')
    .select('id')
    .eq('dni', limpio)
    .maybeSingle();

  if (error) {
    console.error('Error al verificar DNI duplicado:', error);
    return '';
  }

  return data ? 'Este DNI ya se encuentra registrado.' : '';
};

export const verificarEmailExistente = async (email: string): Promise<string> => {
  const limpio = email.trim().toLowerCase();
  if (!limpio) return '';

  const { data, error } = await supabase
    .from('usuarios')
    .select('id')
    .eq('email', limpio)
    .maybeSingle();

  if (error) {
    console.error('Error al verificar Correo duplicado:', error);
    return '';
  }

  return data ? 'Este correo electrónico ya está registrado.' : '';
};

// ============================================================================
// 3. VALIDACIONES DE PRODUCTOS (Comidas y Bebidas)
// ============================================================================

export const validarNombreProducto = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El nombre del producto es obligatorio.';
  if (limpio.length < 3) return 'Mínimo 3 caracteres.';
  if (limpio.length > 40) return 'Máximo 40 caracteres.';
  if (!REGEX_PRODUCTO.test(limpio)) return 'Contiene caracteres no permitidos.';
  return '';
};

export const validarDescripcionProducto = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'La descripción es obligatoria.';
  if (limpio.length < 10) return 'Debe detallar al menos 10 caracteres (ingredientes/alérgenos).';
  if (limpio.length > 250) return 'Máximo 250 caracteres.';
  return '';
};

export const validarTiempoProducto = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El tiempo es obligatorio.';
  const num = Number(limpio);
  if (!Number.isInteger(num) || num < 1 || num > 240) {
    return 'Debe ser un número entero entre 1 y 240 minutos.';
  }
  return '';
};

export const validarPrecioProducto = (valor: string): string => {
  const limpio = valor.trim().replace(',', '.');
  if (!limpio) return 'El precio es obligatorio.';
  const num = Number(limpio);
  if (!Number.isFinite(num) || num < 50 || num > 2000000) {
    return 'El precio debe estar entre $50 y $2.000.000.';
  }
  return '';
};

export const validarFotosProducto = (fotos: (string | null)[]): string => {
  if (fotos.length < 3 || fotos.some((f) => f === null)) {
    return 'Es obligatorio cargar las 3 fotografías.';
  }
  return '';
};

// ============================================================================
// 4. VALIDACIONES DE MESAS
// ============================================================================

export const validarNumeroMesa = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'El número de mesa es obligatorio.';
  const num = Number(limpio);
  if (!Number.isInteger(num) || num < 1 || num > 50) {
    return 'El número debe estar entre 1 y 50.';
  }
  return '';
};

export const validarComensalesMesa = (valor: string): string => {
  const limpio = valor.trim();
  if (!limpio) return 'La cantidad de comensales es obligatoria.';
  const num = Number(limpio);
  if (!Number.isInteger(num) || num < 1 || num > 12) {
    return 'La capacidad debe ser entre 1 y 12 personas.';
  }
  return '';
};

export const validarTipoMesa = (valor: string, tiposValidos: readonly string[]): string => {
  if (!tiposValidos.includes(valor)) {
    return 'Seleccione un tipo de mesa válido.';
  }
  return '';
};