import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import type { Provider } from "@supabase/supabase-js";
import { useAuthStore, loginWithProvider, loginWithPassword, preloadAuth } from "./authStore";
import { addToast } from "@/lib/toast";
import { env } from "@/lib/env";
import Button from "@/ui/Button";
import AnimatedBg from "@/ui/AnimatedBg";
import { GitHubIcon, GoogleIcon, TwitchIcon } from "@/ui/BrandIcons";

// Solo con `pnpm dev` contra el Supabase local (ver supabase/seed.sql)
const isLocalDb = import.meta.env.DEV && /127\.0\.0\.1|localhost/.test(env.supabaseUrl);

const PROVIDERS: { id: Provider; label: string; icon: ReactNode }[] = [
  { id: "google", label: "Continue with Google", icon: <GoogleIcon /> },
  { id: "github", label: "Continue with GitHub", icon: <GitHubIcon /> },
  { id: "twitch", label: "Continue with Twitch", icon: <TwitchIcon /> },
];

export default function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(preloadAuth, []);

  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? "/dashboard"} replace />;
  }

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
    <main className="grid grid-cols-1 md:grid-cols-2 min-h-screen text-white p-8">
      <title>Sign in | Utools</title>
      <section className="relative flex flex-col items-center justify-center p-8 rounded-lg overflow-hidden min-h-[40vh]">
        <AnimatedBg />
        <h2 className="z-20 text-2xl">Welcome to</h2>
        <Link to="/" className="font-primary z-20 text-8xl hover:scale-105 active:scale-95 transition-transform duration-200">
          Utools
        </Link>
      </section>

      <section className="z-10 flex flex-col items-center justify-center gap-6 p-8">
        <h1 className="font-primary text-7xl">Sign In</h1>
        <p className="font-bold text-white/80">Choose a method to sign in.</p>

        {isLocalDb && (
          <p className="max-w-xs text-xs text-white/60 text-center">
            Local database: Google, GitHub and Twitch aren't configured here. Use the dev users below, or run{" "}
            <code className="text-white">pnpm dev:remote</code> to sign in against production.
          </p>
        )}

        {PROVIDERS.map(({ id, label, icon }) => (
          <Button
            key={id}
            onClick={() => run(id, () => loginWithProvider(id))}
            disabled={pending !== null || isLocalDb}
            className="justify-start min-w-60"
          >
            {icon}
            <span>{pending === id ? "Redirecting…" : label}</span>
          </Button>
        ))}

        {isLocalDb && (
          <div className="flex gap-2 text-xs">
            <Button onClick={() => run("admin", () => loginWithPassword("admin@utools.local", "password123"))}>
              Dev: admin
            </Button>
            <Button onClick={() => run("user", () => loginWithPassword("user@utools.local", "password123"))}>
              Dev: user
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}
