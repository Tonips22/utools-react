import { useEffect, useState } from "react";
import { Tag, type LucideIcon } from "lucide-react";
import { BASE_ICONS } from "./categoryIcons";

// Los iconos extra (categoryIconsExtra.ts) se descargan una sola vez y solo si hace falta.
let extraIcons: Record<string, LucideIcon> | undefined;
let extraLoad: Promise<void> | undefined;
const loadExtraIcons = () =>
  (extraLoad ??= import("./categoryIconsExtra").then((m) => {
    extraIcons = m.EXTRA_ICONS;
  }));

export default function CategoryIcon({ name, size = 16, className }: { name: string | null; size?: number; className?: string }) {
  const base = name ? BASE_ICONS[name] : undefined;
  const needsExtra = Boolean(name) && !base && !extraIcons;
  const [, setLoaded] = useState(false);
  useEffect(() => {
    if (needsExtra) void loadExtraIcons().then(() => setLoaded(true));
  }, [needsExtra]);

  const Icon = base ?? (name ? extraIcons?.[name] : undefined) ?? Tag;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
