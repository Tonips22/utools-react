import { useEffect, useRef } from "react";
import "./cursor.css";

// Elementos sobre los que el círculo se agranda. Se detectan por delegación
// (un solo listener), sin observar el DOM ni añadir listeners a cada elemento.
const INTERACTIVE = "a[href], button:not(:disabled), label, select, summary, [role='button'], .hoverable";

export default function Cursor() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const circleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const circle = circleRef.current;
    if (!wrapper || !circle || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let x = 0;
    let y = 0;
    let frame = 0;
    // Se mueve con transform fuera de React: cero renders por movimiento.
    const render = () => {
      frame = 0;
      wrapper.style.transform = `translate3d(${x - 6}px, ${y - 6}px, 0)`;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      wrapper.classList.add("cursor-visible");
      frame ||= requestAnimationFrame(render);
    };
    const onOver = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      circle.classList.toggle("active-circle", Boolean(target?.closest(INTERACTIVE)));
    };
    const onLeave = () => wrapper.classList.remove("cursor-visible");

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="cursor-wrapper" aria-hidden="true">
      <div ref={circleRef} className="circle" />
    </div>
  );
}
