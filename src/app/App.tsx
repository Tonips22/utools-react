import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { Analytics } from "@vercel/analytics/react";
import ExplorerPage from "@/features/catalog/ExplorerPage";
import { RequireAuth, ReturnAfterLogin } from "@/features/auth/RequireAuth";
import Cursor from "@/ui/Cursor";

// La página principal va en el bundle inicial; el resto se carga al visitarla.
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const AccountPage = lazy(() => import("@/features/account/AccountPage"));
const SubmitPage = lazy(() => import("@/features/submit/SubmitPage"));
const AdminLayout = lazy(() => import("@/features/admin/AdminLayout"));
const ModerationQueue = lazy(() => import("@/features/admin/ModerationQueue"));
const AdminPosts = lazy(() => import("@/features/admin/AdminPosts"));
const AdminCategories = lazy(() => import("@/features/admin/AdminCategories"));
const AdminUsers = lazy(() => import("@/features/admin/AdminUsers"));
const Privacy = lazy(() => import("@/pages/legal/Privacy"));
const Terms = lazy(() => import("@/pages/legal/Terms"));
const NotFound = lazy(() => import("@/pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

// /search?… → /?… (enlaces antiguos)
function LegacySearchRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: "/", search }} replace />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Cursor />
        <ReturnAfterLogin />
        <Toaster theme="dark" position="bottom-right" richColors closeButton />
        <Analytics />
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<ExplorerPage />} />
            <Route path="/search" element={<LegacySearchRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/submit" element={<RequireAuth><SubmitPage /></RequireAuth>} />
            <Route path="/submit/:id" element={<RequireAuth><SubmitPage /></RequireAuth>} />
            <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth admin><AdminLayout /></RequireAuth>}>
              <Route index element={<ModerationQueue />} />
              <Route path="posts" element={<AdminPosts />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="users" element={<AdminUsers />} />
            </Route>
            {/* Rutas antiguas */}
            <Route path="/dashboard/admin" element={<Navigate to="/admin" replace />} />
            <Route path="/dashboard/*" element={<Navigate to="/account" replace />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/service" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
