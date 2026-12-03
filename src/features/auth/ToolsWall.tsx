import { useMemo } from "react";
import { useCatalog } from "@/features/catalog/useCatalog";
import "./tools-wall.css";

const ROWS = 3;
const PER_ROW = 8;

// Fondo del login: el propio catálogo. Tres filas inclinadas de miniaturas reales que se
// desplazan despacio y se desvanecen hacia el centro, donde va el formulario.
// Decorativo: sin interacción, oculto a lectores de pantalla y quieto con reduced-motion.
export default function ToolsWall() {
  const { data } = useCatalog();
  const rows = useMemo(() => {
    const images = (data?.posts ?? []).flatMap((p) => (p.thumbnail ?? p.image ? [p.thumbnail ?? p.image!] : [])).slice(0, ROWS * PER_ROW);
    if (images.length < PER_ROW) return [];
    return Array.from({ length: ROWS }, (_, r) => images.filter((_, i) => i % ROWS === r));
  }, [data]);

  if (rows.length === 0) return null;
  return (
    <div aria-hidden="true" className="tools-wall">
      <div className="tools-wall-tilt">
        {rows.map((row, r) => (
          <div key={r} className="tools-wall-row" style={{ animationDirection: r % 2 ? "reverse" : "normal" }}>
            {/* Dos copias seguidas: al llegar a -50% la fila vuelve al inicio sin salto */}
            {[...row, ...row].map((src, i) => (
              <img key={i} src={src} alt="" width={400} height={225} decoding="async" className="tools-wall-card" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
