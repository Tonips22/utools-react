import {
  Clapperboard, Gauge, GraduationCap, Image, LayoutGrid, Lightbulb, Package, Palette, PenTool,
  Plug, Rocket, Shapes, Smartphone, Sparkles, Type, WandSparkles, Wrench, type LucideIcon,
} from "lucide-react";

// Iconos de las categorías (columna `icon` = nombre de Lucide), importados uno a uno para no
// arrastrar toda la librería. Estos son los que usan las categorías de siempre y van en el
// bundle del explorador; el resto de opciones del panel están en categoryIconsExtra.ts.
export const BASE_ICONS: Record<string, LucideIcon> = {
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
