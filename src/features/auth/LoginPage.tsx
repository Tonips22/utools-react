import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ArrowLeft, Bookmark, Plus, Sparkles } from "lucide-react";
import type { Provider } from "@supabase/supabase-js";
import { useAuthStore, loginWithProvider, loginWithPassword, preloadAuth } from "./authStore";
import { addToast } from "@/lib/toast";
import { env } from "@/lib/env";
import Button from "@/ui/Button";
import ToolsWall from "./ToolsWall";
import { GitHubIcon, GoogleIcon, TwitchIcon } from "@/ui/BrandIcons";

// Solo con `pnpm dev` contra el Supabase local (ver supabase/seed.sql)
const isLocalDb = import.meta.env.DEV && /127\.0\.0\.1|localhost/.test(env.supabaseUrl);

const PROVIDERS: { id: Provider; label: string; icon: ReactNode }[] = [
  { id: "google", label: "Continue with Google", icon: <GoogleIcon /> },
  { id: "github", label: "Continue with GitHub", icon: <GitHubIcon /> },
  { id: "twitch", label: "Continue with Twitch", icon: <TwitchIcon /> },
];

const PERKS = [
  { icon: Bookmark, text: "Save your favorites" },
  { icon: Plus, text: "Submit new tools" },
  { icon: Sparkles, text: "Track their review" },
];

export default function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(preloadAuth, []);

  const from = (location.state as { from?: string } | null)?.from;
  if (user) return <Navigate to={from ?? "/"} replace />;

  const run = async (key: string, action: () => Promise<void>) => {
    setPending(key);
    try {
      await action(); // OAuth redirige fuera; con contraseña, el store navega al cambiar `user`
    } catch (error) {
      addToast({ title: "Could not sign in", description: (error as Error).message, color: "danger" });
      setPending(null);
    }
  };

  return (
    <main className="relative min-h-svh overflow-hidden">
      <title>Sign in | Utools</title>
      <ToolsWall />

      <div className="relative z-10 px-4 py-4 md:px-8">
        <Link to="/" className="inline-flex h-10 items-center gap-2 font-primary text-2xl hover:opacity-80 transition-opacity">
          <ArrowLeft size={18} aria-hidden="true" /> Utools
        </Link>
      </div>

      <section className="relative z-10 mx-auto flex min-h-[calc(100svh-4.5rem)] max-w-xl flex-col items-center justify-center gap-8 px-6 pb-16 text-center">
        <div>
          <p className="text-white/60">Welcome to</p>
          <h1 className="font-primary text-7xl md:text-8xl font-bold tracking-tight">Utools</h1>
          <p className="mt-3 text-white/70">Save the tools you love and share new ones.</p>
        </div>

        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-white/60">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="inline-flex items-center gap-1.5">
              <Icon size={15} className="text-white/80" aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>

        <div className="flex flex-col items-center gap-3">
          {PROVIDERS.map(({ id, label, icon }) => (
            <Button
              key={id}
              onClick={() => run(id, () => loginWithProvider(id, from))}
              disabled={pending !== null || isLocalDb}
              className="justify-start min-w-64"
            >
              {icon}
              <span>{pending === id ? "Redirecting…" : label}</span>
            </Button>
          ))}
        </div>

        {isLocalDb && (
          <div className="flex flex-col items-center gap-3">
            <p className="max-w-xs text-xs text-white/60">
              Local database: Google, GitHub and Twitch aren't configured here. Use the dev users below, or run{" "}
              <code className="text-white">pnpm dev:remote</code> to sign in against production.
            </p>
            <div className="flex gap-2 text-xs">
              <Button onClick={() => run("admin", () => loginWithPassword("admin@utools.local", "password123"))}>Dev: admin</Button>
              <Button onClick={() => run("user", () => loginWithPassword("user@utools.local", "password123"))}>Dev: user</Button>
            </div>
          </div>
        )}

        <p className="max-w-xs text-xs text-white/40">
          By continuing you agree to our{" "}
          <Link to="/service" className="underline underline-offset-2 hover:text-white">
            Terms
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-white">
            Privacy Policy
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
