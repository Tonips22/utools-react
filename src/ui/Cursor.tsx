import { useEffect, useRef, type CSSProperties } from "react";
import "./cursor.css";

// Cursor propio. Todo ocurre fuera de React (cero renders por movimiento): listeners
// delegados en document, un único bucle rAF que se para cuando todo está quieto y
// clases/variables CSS.
//
// Estados según lo que haya bajo el puntero (atributo `data-cursor` o tipo de elemento):
//   reposo                          → punto con degradado arriba a la derecha + estela; respira si se para
//   primary|success|danger|neutral  → se convierte en el contorno del botón, que se deja atraer
//   card y enlaces externos         → "Open ↗" en blanco
//   campo de texto                  → barra vertical centrada en la punta
//   "transparent": enlaces internos y otros interactivos → anillo blanco sin relleno centrado en la punta
//
// El cursor es un popover: así puede ir en la "top layer" por encima de los <dialog> modales
// (cada vez que se abre uno, se vuelve a mostrar para quedar encima).
// Y en cada clic, una ráfaga de partículas blanca (verde/roja/gris en botones de acción).

const INTERACTIVE = "a[href], button:not(:disabled), label, select, summary, input, textarea, [role='button'], [role='tab'], [role='option'], [data-cursor]";
const BUTTON_KINDS = new Set(["primary", "danger", "success", "neutral"]);
const TRAIL = 4;
const HEAD_EASE = 0.32;
const TRAIL_EASE = 0.38;
const MAGNET = 0.15; // cuánto se desplaza el botón hacia el puntero
const IDLE_MS = 1200;

type Kind = "primary" | "danger" | "success" | "neutral" | "card" | "text" | "link" | "transparent";

/** Enlace que sale de la app (otra web o pestaña nueva) */
function isExternal(a: HTMLAnchorElement) {
  return a.target === "_blank" || a.origin !== window.location.origin;
}

function kindOf(el: Element): Kind {
  const tagged = el.closest<HTMLElement>("[data-cursor]")?.dataset.cursor;
  if (tagged) return tagged as Kind;
  if (el.matches("textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])")) return "text";
  if (el instanceof HTMLAnchorElement && el.href) return isExternal(el) ? "link" : "transparent";
  return "transparent";
}

export default function Cursor() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const head = root.querySelector<HTMLElement>(".cursor-head")!;
    const circle = root.querySelector<HTMLElement>(".circle")!;
    const trail = [...root.querySelectorAll<HTMLElement>(".cursor-trail")];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const pointer = { x: -100, y: -100 };
    const pos = { x: -100, y: -100 };
    const trailPos = trail.map(() => ({ x: -100, y: -100 }));
    let frame = 0;
    let idleTimer = 0;
    let target: HTMLElement | null = null; // elemento interactivo bajo el puntero
    let morphing = false;

    const tick = () => {
      frame = 0;
      let goalX = pointer.x;
      let goalY = pointer.y;

      if (morphing && target) {
        // El círculo envuelve el botón; el botón se deja atraer un poco hacia el puntero.
        const rect = target.getBoundingClientRect();
        const dx = (pointer.x - (rect.left + rect.width / 2)) * MAGNET;
        const dy = (pointer.y - (rect.top + rect.height / 2)) * MAGNET;
        target.style.translate = `${dx}px ${dy}px`;
        goalX = rect.left + dx - 4;
        goalY = rect.top + dy - 4;
        circle.style.width = `${rect.width + 8}px`;
        circle.style.height = `${rect.height + 8}px`;
      }

      const ease = reducedMotion ? 1 : HEAD_EASE;
      pos.x += (goalX - pos.x) * ease;
      pos.y += (goalY - pos.y) * ease;
      head.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;

      // Estela: cada punto persigue al anterior
      let moving = Math.abs(goalX - pos.x) > 0.1 || Math.abs(goalY - pos.y) > 0.1;
      let leader = pos;
      trailPos.forEach((p, i) => {
        p.x += (leader.x - p.x) * TRAIL_EASE;
        p.y += (leader.y - p.y) * TRAIL_EASE;
        trail[i].style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
        if (Math.abs(leader.x - p.x) > 0.1 || Math.abs(leader.y - p.y) > 0.1) moving = true;
        leader = p;
      });

      if (moving) frame = requestAnimationFrame(tick);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(tick);
    };

    const release = () => {
      if (target) target.style.translate = "";
      morphing = false;
      circle.classList.remove("is-morph");
      circle.style.width = "";
      circle.style.height = "";
      circle.style.borderRadius = "";
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!root.classList.contains("cursor-visible")) {
        // Primera aparición: sin animación desde la esquina
        pos.x = e.clientX;
        pos.y = e.clientY;
        for (const p of trailPos) Object.assign(p, pos);
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      root.classList.add("cursor-visible");
      root.classList.remove("is-idle");
      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => root.classList.add("is-idle"), IDLE_MS);
      schedule();
    };

    const onOver = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(INTERACTIVE) : null;
      if (el === target) return;
      release();
      target = el;

      const kind: Kind | "" = el ? kindOf(el) : "";
      root.dataset.kind = kind;
      if (el && BUTTON_KINDS.has(kind) && !reducedMotion) {
        morphing = true;
        circle.classList.add("is-morph");
        circle.style.borderRadius = getComputedStyle(el).borderRadius;
      }
      schedule();
    };

    // Ráfaga de partículas + onda en cada clic
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || reducedMotion) return;
      const layer = document.createElement("div");
      layer.className = "cursor-burst";
      layer.dataset.kind = target ? kindOf(target) : "";
      layer.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      for (let i = 0; i < 8; i++) {
        const dot = document.createElement("span");
        dot.style.setProperty("--angle", `${i * 45 + Math.random() * 20}deg`);
        layer.append(dot);
      }
      root.append(layer); // dentro del popover: también por encima de los modales
      setTimeout(() => layer.remove(), 600);
    };

    const onLeave = () => {
      root.classList.remove("cursor-visible");
      release();
      target = null;
      root.dataset.kind = "";
    };

    // Por encima de todo, también de los <dialog> modales (top layer)
    const raise = () => {
      try {
        if (root.matches(":popover-open")) root.hidePopover();
        root.showPopover();
      } catch {
        // navegador sin popover: el cursor queda bajo los modales
      }
    };
    raise();
    const observer = new MutationObserver((records) => {
      if (records.some((r) => r.target instanceof HTMLDialogElement && r.target.open)) raise();
    });
    observer.observe(document.body, { subtree: true, attributeFilter: ["open"] });

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(idleTimer);
      release();
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={rootRef} className="cursor" data-kind="" aria-hidden="true" popover="manual">
      {Array.from({ length: TRAIL }, (_, i) => (
        <div key={i} className="cursor-trail" style={{ "--i": i } as CSSProperties} />
      ))}
      <div className="cursor-head">
        <div className="circle">
          <span className="circle-label">Open ↗</span>
        </div>
      </div>
    </div>
  );
}
