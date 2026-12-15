import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en las variables de entorno.'
    );
  }

  client = createClient(url, anonKey);
  return client;
}

/**
 * Redimensiona y comprime una imagen a WebP (max 256x256) manteniendo transparencia
 * antes de subirla al bucket `escudos` en Supabase Storage.
 */
async function compressLogoToWebP(file: File, maxSize = 256): Promise<Blob> {
  if (file.type === 'image/svg+xml') {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas para procesar la imagen.');

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo comprimir la imagen.'));
      },
      'image/webp',
      0.85
    );
  });
}

export async function uploadRivalLogo(rivalId: string, file: File): Promise<string> {
  const supabase = getSupabase();
  const isSvg = file.type === 'image/svg+xml';
  const blob = await compressLogoToWebP(file);
  const ext = isSvg ? 'svg' : 'webp';
  const contentType = isSvg ? 'image/svg+xml' : 'image/webp';
  const safeId = rivalId.replace(/[^a-zA-Z0-9_-]/g, '');
  const filePath = `${safeId}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage.from('escudos').upload(filePath, blob, {
    contentType,
    cacheControl: '31536000',
    upsert: true,
  });

  if (error) {
    throw new Error(`Error subiendo escudo: ${error.message}`);
  }

  const { data } = supabase.storage.from('escudos').getPublicUrl(filePath);
  return data.publicUrl;
}
