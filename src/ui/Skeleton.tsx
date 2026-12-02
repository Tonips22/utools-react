// Esqueletos de carga con la forma de las tarjetas (cuadrícula) o de las filas (lista).
export default function Skeleton({ variant = "card" }: { variant?: "card" | "row" }) {
  if (variant === "row") {
    return (
      <div aria-hidden="true" className="flex items-center gap-4 px-4 py-3 animate-pulse">
        <div className="size-9 rounded-lg bg-white/10" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-3 w-40 rounded bg-white/10" />
          <div className="h-4 w-56 rounded bg-white/15" />
          <div className="h-3 w-3/4 rounded bg-white/10" />
        </div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="flex flex-col rounded-2xl border border-white/5 bg-dark overflow-hidden animate-pulse">
      <div className="aspect-video bg-white/10" />
      <div className="flex flex-col gap-3 p-4">
        <div className="h-3 w-1/3 rounded bg-white/10" />
        <div className="h-5 w-2/3 rounded bg-white/15" />
        <div className="h-3 w-full rounded bg-white/10" />
        <div className="h-3 w-1/2 rounded bg-white/10" />
      </div>
    </div>
  );
}
