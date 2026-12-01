-- =====================================================================
-- Fase 2 · Imágenes
-- Ejecutar en Supabase → SQL Editor ANTES de desplegar el frontend nuevo.
-- =====================================================================

begin;

-- El frontend ahora optimiza las imágenes en el navegador a WebP
-- (o JPEG en navegadores que no saben codificar WebP, p. ej. algunos Safari).
update storage.buckets
   set file_size_limit = 204800, -- 200 KB
       allowed_mime_types = array['image/webp', 'image/jpeg']
 where id = 'post-images';

-- Cache de 1 año para las imágenes existentes (antes: 1 hora).
-- Es seguro porque cada imagen tiene un nombre único: si cambia, cambia la URL.
-- Storage usa metadata.cacheControl para la cabecera Cache-Control.
update storage.objects
   set metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{cacheControl}', '"max-age=31536000"')
 where bucket_id = 'post-images';

commit;
