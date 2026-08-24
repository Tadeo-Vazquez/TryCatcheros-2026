import { getSupabase } from './supabase';

export function signIn(correo: string, clave: string) {
  return getSupabase().auth.signInWithPassword({ email: correo, password: clave });
}

export function signUp(correo: string, clave: string) {
  return getSupabase().auth.signUp({ email: correo, password: clave });
}

export function signOut() {
  return getSupabase().auth.signOut();
}
