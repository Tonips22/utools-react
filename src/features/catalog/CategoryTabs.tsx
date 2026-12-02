import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import CategoryIcon from "./CategoryIcon";
import type { Category } from "./types";

type CategoryTabsProps = {
  categories: Category[];
  /** Resultados por categoría para la búsqueda actual */
  counts: Map<number, number>;
  total: number;
  selected: Category | null;
  onSelect: (category: Category | null) => void;
};

const VISIBLE = 6;

// Pestañas tipo Google: "All" + las categorías con más resultados + "More".
// La categoría activa siempre está entre las pestañas visibles.
export default function CategoryTabs({ categories, counts, total, selected, onSelect }: CategoryTabsProps) {
  const byCount = useMemo(
    () => [...categories].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.sortOrder - b.sortOrder),
    [categories, counts],
  );
  const tabs = byCount.slice(0, VISIBLE);
  if (selected && !tabs.some((t) => t.id === selected.id)) tabs[tabs.length - 1] = selected;
  const rest = byCount.filter((c) => !tabs.some((t) => t.id === c.id));

  // Subrayado animado: una sola barra que se mueve a la pestaña activa (sin estado).
  const navRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const activeKey = selected ? String(selected.id) : "all";
  const tabsKey = tabs.map((t) => t.id).join();
  useLayoutEffect(() => {
    const nav = navRef.current;
    const tab = nav?.querySelector<HTMLElement>(`[data-tab="${activeKey}"]`);
    const bar = barRef.current;
    if (!nav || !tab || !bar) return;
    bar.style.transform = `translateX(${tab.offsetLeft}px)`;
    bar.style.width = `${tab.offsetWidth}px`;
    // En móvil la fila tiene scroll: llevar la pestaña activa a la vista (solo en horizontal)
    if (tab.offsetLeft < nav.scrollLeft || tab.offsetLeft + tab.offsetWidth > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: tab.offsetLeft - 24, behavior: "smooth" });
    }
  }, [activeKey, tabsKey]);

  // "More": se cierra con Escape o al hacer clic fuera
  const [open, setOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !moreRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const tab = (active: boolean) =>
    `relative shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 text-sm cursor-pointer transition-colors ${
      active ? "text-white" : "text-white/55 hover:text-white"
    }`;

  return (
    <nav aria-label="Categories" className="relative w-full max-w-3xl mx-auto">
      <div className="flex items-center border-b border-white/10">
        <div ref={navRef} className="relative flex items-center overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button type="button" data-tab="all" aria-pressed={!selected} onClick={() => onSelect(null)} className={tab(!selected)}>
            All <span className="text-xs text-white/40">{total}</span>
          </button>
          {tabs.map((c) => (
            <button
              key={c.id}
              type="button"
              data-tab={c.id}
              aria-pressed={selected?.id === c.id}
              title={c.description ?? undefined}
              onClick={() => onSelect(selected?.id === c.id ? null : c)}
              className={tab(selected?.id === c.id)}
            >
              <CategoryIcon name={c.icon} size={14} />
              {c.name}
            </button>
          ))}
          <span
            ref={barRef}
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-0.5 rounded-full bg-gradient-to-r from-light-blue via-purple to-pink transition-[transform,width] duration-300 ease-out"
          />
        </div>

        {rest.length > 0 && (
          <div ref={moreRef} className="relative ml-auto shrink-0">
            <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} className={tab(false)}>
              More <ChevronDown size={14} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {open && (
              <div className="absolute right-0 top-full z-30 mt-2 grid w-[min(22rem,calc(100vw-2rem))] grid-cols-2 gap-0.5 rounded-2xl border border-white/10 bg-dark/95 p-1.5 shadow-2xl backdrop-blur-md animate-scaleIn origin-top-right">
                {rest.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelect(c);
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm text-white/75 hover:bg-white/8 hover:text-white cursor-pointer transition-colors"
                  >
                    <CategoryIcon name={c.icon} size={14} />
                    <span className="truncate">{c.name}</span>
                    <span className="ml-auto text-xs text-white/40">{counts.get(c.id) ?? 0}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
