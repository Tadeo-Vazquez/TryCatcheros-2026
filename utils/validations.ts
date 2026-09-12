export interface DatosDni {
    apellido: string;
    nombre: string;
    dni: string;
    cuil? : string;
}

//esta funcion obtiene la información del escaner del dni y retorna los datos separados
export function parsearCodigoDNI(rawData: string): DatosDni | null {
  try {
    const partes = rawData.split('@');

    if (partes.length >= 5) {
      // El formato típico es:
      // [0] Trámite, [1] Apellido, [2] Nombre, [3] Sexo, [4] DNI
      const apellido = partes[1]?.trim() || '';
      const nombre = partes[2]?.trim() || '';
      const dni = partes[4]?.trim() || '';

      return {
        apellido,
        nombre,
        dni,
      };
    }

    
    if (/^\d{7,8}$/.test(rawData.trim())) {
      return { apellido: '', nombre: '', dni: rawData.trim() };
    }

    return null;
  } catch (error) {
    console.error('Error al parsear el DNI:', error);
    return null;
  }
}