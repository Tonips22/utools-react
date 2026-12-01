// Variables de entorno públicas (Vite). La anon/publishable key es pública por diseño:
// la seguridad la dan las políticas RLS de la base de datos.
export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string,
  supabaseKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
};
