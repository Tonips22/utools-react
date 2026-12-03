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
const DashboardLayout = lazy(() => import("@/features/account/DashboardLayout"));
const MyPostsPage = lazy(() => import("@/features/account/MyPostsPage"));
const ProfilePage = lazy(() => import("@/features/account/ProfilePage"));
const SubmitPage = lazy(() => import("@/features/submit/SubmitPage"));
const AdminPage = lazy(() => import("@/features/admin/AdminPage"));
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
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <DashboardLayout />
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="my-posts" replace />} />
              <Route path="my-posts" element={<MyPostsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route
                path="admin"
                element={
                  <RequireAuth admin>
                    <AdminPage />
                  </RequireAuth>
                }
              />
            </Route>
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/service" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
