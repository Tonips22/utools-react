import { displayHost } from "@/lib/url";

// Favicon del sitio. Hasta que la Fase 4 rellene `favicon`, se muestra la inicial del dominio.
export default function SiteIcon({ url, favicon, size = 20, className = "" }: { url: string; favicon: string | null; size?: number; className?: string }) {
  const box = { width: size, height: size };
  if (favicon) {
    return <img src={favicon} alt="" style={box} className={`rounded-md shrink-0 ${className}`} loading="lazy" decoding="async" />;
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...box, fontSize: size * 0.5 }}
      className={`grid place-items-center rounded-md shrink-0 bg-white/10 text-white/80 font-semibold uppercase ${className}`}
    >
      {displayHost(url).charAt(0)}
    </span>
  );
}
