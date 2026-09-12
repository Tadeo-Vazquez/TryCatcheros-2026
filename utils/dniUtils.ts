export const calcularCuilExacto = (dniStr: string, sexo: string): string => {
  const dniLimpio = dniStr.replace(/\D/g, '').padStart(8, '0');
  let prefijo = sexo.toUpperCase() === 'F' ? '27' : '20';
  
  const calcularResto = (pref: string) => {
    const base = pref + dniLimpio;
    const mult = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    let suma = 0;
    for (let i = 0; i < 10; i++) {
      suma += parseInt(base[i], 10) * mult[i];
    }
    return suma % 11;
  };

  const resto = calcularResto(prefijo);
  let verificador = 0;

  if (resto === 0) {
    verificador = 0;
  } else if (resto === 1) {
    prefijo = '23'; 
    verificador = sexo.toUpperCase() === 'F' ? 4 : 9;
  } else {
    verificador = 11 - resto;
  }

  return prefijo + dniLimpio + verificador.toString();
};

export const procesarQR_DNI = (data: string) => {
  try {
    const dataLimpia = data.trim();
    const partes = dataLimpia.split('@');
    
    if (partes.length >= 5) {
      // 1. ANCLAJE POR SEXO: Buscamos M, F o X
      const indiceSexo = partes.findIndex(p => 
        p.trim().toUpperCase() === 'M' || 
        p.trim().toUpperCase() === 'F' || 
        p.trim().toUpperCase() === 'X'
      );
      
      let nombre = '';
      let apellido = '';
      let sexo = 'M';
      let dniCrudo = '';

      if (indiceSexo !== -1 && indiceSexo >= 2) {
        sexo = partes[indiceSexo].trim().toUpperCase();
        nombre = partes[indiceSexo - 1]?.trim() || '';
        apellido = partes[indiceSexo - 2]?.trim() || '';
        dniCrudo = partes[indiceSexo + 1]?.trim() || '';
      } else {
        const tieneTramite = /^\d+$/.test(partes[0]);
        const offset = tieneTramite ? 1 : 0;
        apellido = partes[offset]?.trim() || '';
        nombre = partes[offset + 1]?.trim() || '';
        sexo = partes[offset + 2]?.trim() || 'M';
        dniCrudo = partes[offset + 3]?.trim() || '';
      }
      
      const dni = dniCrudo.replace(/\D/g, ''); 
      const dniLimpio = dni.padStart(8, '0');
      
      let cuilEncontrado = '';

      // 2. BUSCAR FORMATO LARGO (11 dígitos con DNI en el medio)
      for (const parte of partes) {
        const soloNumeros = parte.replace(/\D/g, '');
        if (soloNumeros.length === 11 && soloNumeros.includes(dniLimpio)) {
          cuilEncontrado = soloNumeros;
          break;
        }
      }
      
      // 3. BUSCAR FORMATO CORTO (Como el tuyo y el de Zoe: 201, 208)
      if (!cuilEncontrado) {
        for (let i = partes.length - 1; i >= 0; i--) {
          const limpio = partes[i].trim();
          // Detecta si es un código de 3 dígitos de ANSES (20, 23, 24, 27)
          if (/^(20|23|24|27)\d$/.test(limpio)) {
            const prefijo = limpio.substring(0, 2); 
            const sufijo = limpio.substring(2, 3);  
            
            // Arma el sándwich perfecto: Prefijo + DNI + Sufijo
            cuilEncontrado = prefijo + dniLimpio + sufijo;
            break;
          }
        }
      }
      
      // 4. FALLBACK: Si es un DNI super viejo, calcula con la fórmula matemática.
      const cuil = cuilEncontrado ? cuilEncontrado : calcularCuilExacto(dni, sexo);
      
      return { exito: true, nombre, apellido, dni, cuil };
    } else {
      const soloDigitos = data.replace(/\D/g, '');
      if (soloDigitos.length >= 7) {
        return { exito: true, nombre: '', apellido: '', dni: soloDigitos, cuil: calcularCuilExacto(soloDigitos, 'M') };
      }
    }
  } catch (error) {
    console.error("Error al procesar QR:", error);
  }
  
  return { exito: false, dni: data.trim() };
};