import type { ButtonHTMLAttributes } from "react";

type GlowType = "submit" | "danger" | "cancel";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  /** Estilo visual: submit → degradado, danger → rojo, cancel → gris */
  type?: GlowType;
  /** Tipo real del <button>. Por defecto "button" para no enviar formularios sin querer */
  htmlType?: "button" | "submit" | "reset";
}

const GLOW_COLORS: Record<GlowType, string> = {
  submit: "bg-gradient-to-r from-light-blue via-purple to-pink",
  danger: "bg-gradient-to-r from-red-500 via-pink-500 to-red-500",
  cancel: "bg-gradient-to-r from-gray-500 to-gray-700",
};

/** Hover principal de la app: escala + halo con degradado. El padre necesita `relative group`. */
export function Glow({ type = "submit", className = "" }: { type?: GlowType; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute -inset-[1px] rounded-2xl blur-sm opacity-0 group-hover:opacity-50 -z-10 transition-opacity duration-200 ease-in-out ${GLOW_COLORS[type]} ${className}`}
    />
  );
}

/** Clases del botón base, reutilizables en enlaces con aspecto de botón (junto a <Glow />). */
export const buttonClasses =
  "flex items-center justify-center gap-2 bg-dark backdrop-blur-sm rounded-2xl px-4 py-2 border border-white/10 hover:border-white/30 hover:scale-105 active:scale-95 transition-all duration-200 relative group disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 cursor-pointer";

export default function Button({ children, type = "submit", htmlType = "button", className = "", ...props }: ButtonProps) {
  return (
    <button type={htmlType} className={`${buttonClasses} ${className}`} {...props}>
      {children}
      <Glow type={type} />
    </button>
  );
}
