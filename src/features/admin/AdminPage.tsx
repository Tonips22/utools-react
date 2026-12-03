import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import Header from "@/layout/Header";

// Panel de admin: se construye en la Fase 6. El acceso ya lo protege
// <RequireAuth admin> (espera a cargar el perfil antes de decidir).
export default function AdminPage() {
  return (
    <div className="relative min-h-svh">
      <title>Admin | Utools</title>
      <Header />
      <div className="px-4 py-4 md:px-8">
        <Link to="/" className="inline-flex h-10 items-center gap-2 font-primary text-2xl hover:opacity-80 transition-opacity">
          <ArrowLeft size={18} aria-hidden="true" /> Utools
        </Link>
      </div>
      <main className="mx-auto max-w-4xl px-4 pt-6 md:px-8">
        <h1 className="font-primary text-5xl">Admin</h1>
        <p className="mt-2 text-white/60">Moderation tools are coming soon.</p>
      </main>
    </div>
  );
}
