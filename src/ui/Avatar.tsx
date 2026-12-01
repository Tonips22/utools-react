import { useState } from "react";
import type { User } from "@supabase/supabase-js";

const FALLBACK = "/user-icon.svg";

// Avatar del proveedor OAuth con imagen de reserva si falta o falla.
// referrerPolicy="no-referrer": los avatares de Google a veces dan 403 si se envía el referrer.
export default function Avatar({ user, size = 40, className = "" }: { user: User | null; size?: number; className?: string }) {
  const meta = user?.user_metadata ?? {};
  const src: string = meta.avatar_url || meta.picture || FALLBACK;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  return (
    <img
      src={failedSrc === src ? FALLBACK : src}
      alt={meta.name || meta.full_name || "User"}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`rounded-full object-cover ${className}`}
    />
  );
}
