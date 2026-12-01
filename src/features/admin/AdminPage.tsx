// Panel de admin: se construye en la Fase 6. El acceso ya lo protege
// <RequireAuth admin> (espera a cargar el perfil antes de decidir).
export default function AdminPage() {
  return (
    <div className="p-8">
      <title>Admin | Utools</title>
      <h1 className="text-2xl font-bold mb-4">Admin</h1>
      <p className="text-white/70">Moderation tools are coming soon.</p>
    </div>
  );
}
