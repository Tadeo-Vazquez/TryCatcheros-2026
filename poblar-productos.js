import { Buffer } from 'node:buffer';
import { createClient } from '@supabase/supabase-js';

// 1. REEMPLAZA ESTOS DATOS CON LOS DE TU PROYECTO DE SUPABASE
const SUPABASE_URL = 'https://odwpvvpdmqmqoghyyhyo.supabase.co';
// Usa la anon key o preferentemente la service_role key si la tienes
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kd3B2dnBkbXFtcW9naHl5aHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc1MjQzNjEsImV4cCI6MjEwMzEwMDM2MX0.GdpdwKVdEhg_Yb6t7DW2YCwrNn2Br3iLa7NnaIV-SZk'; 
const BUCKET_NAME = 'product-images';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const productosACargar = [
  // COMIDAS
  {
    nombre: 'Bife de Chorizo con Papas',
    descripcion: 'Corte de carne vacuna tradicional de 400g acompañado de papas rústicas.',
    tiempo_elaboracion: 25,
    precio: 8500.00,
    tipo: 'comida'
  },
  {
    nombre: 'Empanadas de Carne Cuchillo',
    descripcion: 'Empanadas tradicionales salteñas cortadas a cuchillo.',
    tiempo_elaboracion: 15,
    precio: 1500.00,
    tipo: 'comida'
  },
  {
    nombre: 'Milanesa Napolitana con Fritas',
    descripcion: 'Milanesa de ternera gratinada con queso, jamón y salsa de tomate casera.',
    tiempo_elaboracion: 20,
    precio: 6200.00,
    tipo: 'comida'
  },
  {
    nombre: 'Hamburguesa Completa',
    descripcion: 'Doble medallón de carne, queso cheddar, panceta crocante y salsa especial.',
    tiempo_elaboracion: 18,
    precio: 5500.00,
    tipo: 'comida'
  },
  // BEBIDAS
  {
    nombre: 'Cerveza Artesanal IPA 500ml',
    descripcion: 'Cerveza tirada con amargor equilibrado y notas cítricas.',
    tiempo_elaboracion: 5,
    precio: 2800.00,
    tipo: 'bebida'
  },
  {
    nombre: 'Vino Malbec Reserva',
    descripcion: 'Botella de vino tinto 750ml con añejamiento en barrica de roble.',
    tiempo_elaboracion: 5,
    precio: 7200.00,
    tipo: 'bebida'
  },
  {
    nombre: 'Limonada con Menta y Jengibre',
    descripcion: 'Limonada fresca natural de 1 litro.',
    tiempo_elaboracion: 5,
    precio: 2000.00,
    tipo: 'bebida'
  },
  // POSTRES
  {
    nombre: 'Flan Casero con Mixto',
    descripcion: 'Flan casero servido con abundante dulce de leche y crema.',
    tiempo_elaboracion: 10,
    precio: 2200.00,
    tipo: 'postre'
  },
  {
    nombre: 'Volcán de Chocolate',
    descripcion: 'Bizcochuelo caliente con centro fluido de chocolate y una bocha de helado.',
    tiempo_elaboracion: 15,
    precio: 3100.00,
    tipo: 'postre'
  }
];

async function descargarYSubirImagenes(producto) {
  const urlsSubidas = [];

  for (let i = 1; i <= 3; i++) {
    try {
      const randomSeed = Math.floor(Math.random() * 10000);
      const imageUrl = `https://picsum.photos/seed/${randomSeed}/800/600`;
      
      const response = await fetch(imageUrl);
      if (!response.ok) throw new Error('Error al descargar la imagen remota');

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const nombreLimpio = producto.nombre.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const fileName = `${nombreLimpio}_${i}_${Date.now()}.jpg`;

      const { error } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(fileName, buffer, {
          contentType: 'image/jpeg',
          upsert: true
        });

      if (error) throw error;

      const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(fileName);

      urlsSubidas.push(publicUrlData.publicUrl);
      console.log(`  └─ Imagen ${i}/3 subida correctamente al bucket`);

    } catch (err) {
      console.error(`  └─ Error procesando imagen ${i}:`, err.message);
    }
  }

  return urlsSubidas;
}

async function poblarBaseDeDatos() {
  console.log('🚀 Iniciando la carga masiva de productos...\n');

  for (const prod of productosACargar) {
    console.log(`📦 Procesando: ${prod.nombre}`);

    const fotosUrls = await descargarYSubirImagenes(prod);

    if (fotosUrls.length === 0) {
      console.log(`⚠️ No se pudieron subir imágenes para "${prod.nombre}". Omitiendo...\n`);
      continue;
    }

    const { error: insertError } = await supabase
      .from('productos')
      .insert({
        nombre: prod.nombre,
        descripcion: prod.descripcion,
        tiempo_elaboracion: prod.tiempo_elaboracion,
        precio: prod.precio,
        tipo: prod.tipo,
        fotos_urls: fotosUrls
      });

    if (insertError) {
      console.error(`❌ Error al insertar el producto ${prod.nombre}:`, insertError.message);
    } else {
      console.log(`✅ Producto insertado exitosamente en la base de datos.\n`);
    }
  }

  console.log('🎉 Carga finalizada por completo.');
}

poblarBaseDeDatos();