import {
  Clapperboard, Gauge, GraduationCap, Image, LayoutGrid, Lightbulb, Package, Palette, PenTool,
  Plug, Rocket, Shapes, Smartphone, Sparkles, Tag, Type, WandSparkles, Wrench, type LucideIcon,
} from "lucide-react";

// Iconos de las categorías (columna `icon` = nombre de Lucide). Importados uno a uno
// para no arrastrar toda la librería; si se añade una categoría nueva, añadir aquí su icono.
const ICONS: Record<string, LucideIcon> = {
  sparkles: Sparkles,
  "layout-grid": LayoutGrid,
  package: Package,
  "wand-sparkles": WandSparkles,
  shapes: Shapes,
  type: Type,
  palette: Palette,
  image: Image,
  clapperboard: Clapperboard,
  smartphone: Smartphone,
  gauge: Gauge,
  "pen-tool": PenTool,
  lightbulb: Lightbulb,
  wrench: Wrench,
  plug: Plug,
  rocket: Rocket,
  "graduation-cap": GraduationCap,
};

export default function CategoryIcon({ name, size = 16, className }: { name: string | null; size?: number; className?: string }) {
  const Icon = (name && ICONS[name]) || Tag;
  return <Icon size={size} className={className} aria-hidden="true" />;
}
