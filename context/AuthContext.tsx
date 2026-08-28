import React, { ReactNode, createContext, useContext, useState } from 'react';
//estos son los datos que devuelve supabase al iniciar sesión
export interface Usuario {
    id: string
    email:string;
    nombre: string;
    apellido: string;
    perfil: string;
    foto_url?: string;
    estado_aprobacion: string;
}   

interface AuthContextType {
    usuario: Usuario | null;
    guardarUsuario: (usuario: Usuario) => void;
    cerrarSesion: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({children}: {children: ReactNode}){

    const [usuario,SetUsuario] = useState<Usuario|null>(null);

    const guardarUsuario = (nuevoUsuario : Usuario) => {
        SetUsuario(nuevoUsuario);
    }

    const cerrarSesion = () => {
        SetUsuario(null);
    }

    return (
        <AuthContext.Provider value={{usuario,guardarUsuario,cerrarSesion}}>
            {children}
        </AuthContext.Provider>
    )

    

}

// Hook personalizado para consumir el contexto fácilmente
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
}