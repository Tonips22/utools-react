import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { useCatalog } from "@/features/catalog/useCatalog";
import { getPostById, getUserPostsCount, type PostStatus } from "@/lib/db";
import Header from "@/layout/Header";
import Footer from "@/layout/Footer";
import SubmitForm, { type EditablePost } from "./SubmitForm";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LoadedPost = EditablePost & { ownerId: string | null };

// /submit (crear) y /submit/:id (editar). El acceso lo protege <RequireAuth> en el router.
export default function SubmitPage() {
  const { id } = useParams();
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const isAdmin = profile?.is_admin === true;
  const catalog = useCatalog();

  const postQuery = useQuery({
    queryKey: ["post", id],
    queryFn: async (): Promise<LoadedPost | null> => {
      if (!UUID.test(id!)) return null;
      const row = await getPostById(id!);
      return row
        ? {
            id: row.id,
            url: row.enlace,
            title: row.titulo,
            description: row.descripcion ?? "",
            categoryIds: row.post_categories.flatMap((pc) => (pc.categories ? [pc.categories.id] : [])),
            image: row.imagen,
            thumbnail: row.thumbnail,
            favicon: row.favicon,
            status: row.estado as PostStatus,
            rejectionReason: row.rejection_reason,
            ownerId: row.usuario_id,
          }
        : null;
    },
    enabled: id !== undefined,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  const pendingQuery = useQuery({
    queryKey: ["pending-count", user?.id],
    queryFn: () => getUserPostsCount(user!.id, "pending"),
    enabled: id === undefined && user !== null && profile !== undefined && !isAdmin,
    staleTime: 0,
  });

  const post = postQuery.data;
  const loading =
    !user ||
    profile === undefined ||
    !catalog.data ||
    (id !== undefined && postQuery.isPending) ||
    (pendingQuery.fetchStatus === "fetching" && pendingQuery.isPending);
  const forbidden = id !== undefined && !loading && (!post || (post.ownerId !== user?.id && !isAdmin));

  let content;
  if (catalog.isError && !catalog.data) {
    content = <Message title="Could not load Utools" text="Check your connection and try again." />;
  } else if (loading) {
    content = <div className="min-h-[60vh] animate-pulse rounded-2xl bg-white/[0.03]" aria-busy="true" />;
  } else if (postQuery.isError) {
    content = <Message title="Could not load the post" text="Check your connection and try again." />;
  } else if (forbidden) {
    content = <Message title="Post not found" text="This post doesn't exist or you can't edit it." />;
  } else {
    content = (
      <SubmitForm
        key={id ?? "new"}
        catalog={catalog.data}
        userId={user.id}
        isAdmin={isAdmin}
        pendingCount={pendingQuery.data ?? 0}
        post={post ?? undefined}
        returnTo={post && isAdmin && post.ownerId !== user.id ? (post.status === "pending" ? "/admin" : "/admin/posts") : undefined}
      />
    );
  }

  return (
    <div className="relative flex min-h-svh flex-col">
      <title>{id ? "Edit tool | Utools" : "Add a tool | Utools"}</title>
      <Header />
      <div className="px-4 py-4 md:px-8">
        <Link to="/" className="inline-flex h-10 items-center gap-2 font-primary text-2xl hover:opacity-80 transition-opacity">
          <ArrowLeft size={18} aria-hidden="true" /> Utools
        </Link>
      </div>
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-20 md:px-8">
        <h1 className="font-primary text-5xl md:text-6xl">{id ? "Edit tool" : "Add a tool"}</h1>
        <p className="mt-2 mb-10 text-white/60">
          {id ? "Update the details of your tool." : "Paste a link and we'll fill in the rest."}
        </p>
        {content}
      </main>
      <Footer />
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-center">
      <h2 className="font-primary text-3xl">{title}</h2>
      <p className="text-white/60">{text}</p>
      <Link to="/account" className="mt-2 text-sm underline underline-offset-4 text-white/70 hover:text-white">
        Go to my account
      </Link>
    </div>
  );
}
