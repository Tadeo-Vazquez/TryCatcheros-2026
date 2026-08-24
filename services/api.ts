import { getSupabase } from './supabase';

export type ResultadoServicio<T> = {
  datos: T | null;
  error: string | null;
};

// Wrappers de ejemplo para futuras llamadas a Supabase.
export async function obtenerProductos() {
  const supabase = getSupabase();
  const { data, error } = await supabase.from('productos').select('*');
  if (error) throw error;
  return data;
}

export async function obtenerPedidos() {
  const supabase = getSupabase();
  const { data, error } = await supabase.from('pedidos').select('*');
  if (error) throw error;
  return data;
}

