import { supabase } from '@/lib/supabase';
import { decode } from 'base64-arraybuffer';

export async function subirFotoPerfil(base64Image: string, nombreArchivo: string): Promise<string | null> {
  try {
    const filePath = `clientes/${Date.now()}_${nombreArchivo}.jpg`;
    
    const { data, error } = await supabase.storage
      .from('fotos-usuarios')
      .upload(filePath, decode(base64Image), {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from('fotos-usuarios')
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  } catch (err) {
    console.error('Error al subir imagen:', err);
    throw err;
  }
}