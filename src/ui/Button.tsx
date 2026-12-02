import type { ButtonHTMLAttributes } from "react";

/**
 * primary → halo con degradado (el de siempre, por defecto)
 * danger  → rojo (rechazar, borrar, cerrar sesión)
 * success → verde (aceptar, publicar)
 * neutral → gris (cancelar)
 */
export type ButtonVariant = "primary" | "danger" | "success" | "neutral";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  variant?: ButtonVariant;
  /** Tipo real del <button>. Por defecto "button" para no enviar formularios sin querer */
  htmlType?: "button" | "submit" | "reset";
}

const GLOW_COLORS: Record<ButtonVariant, string> = {
  primary: "bg-gradient-to-r from-light-blue via-purple to-pink",
  danger: "bg-danger",
  success: "bg-success",
  neutral: "bg-neutral",
};

/** Hover principal de la app: escala + halo. El padre necesita `relative group`. */
export function Glow({ variant = "primary", className = "" }: { variant?: ButtonVariant; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute -inset-[1px] rounded-2xl blur-sm opacity-0 group-hover:opacity-50 -z-10 transition-opacity duration-200 ease-in-out ${GLOW_COLORS[variant]} ${className}`}
    />
  );
}

/** Clases del botón base, reutilizables en enlaces con aspecto de botón (junto a <Glow /> y data-cursor). */
export const buttonClasses =
  "flex items-center justify-center gap-2 bg-dark backdrop-blur-sm rounded-2xl px-4 py-2 border border-white/10 hover:border-white/30 hover:scale-105 active:scale-95 transition-all duration-200 relative group disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 cursor-pointer";

export default function Button({ children, variant = "primary", htmlType = "button", className = "", ...props }: ButtonProps) {
  return (
    <button type={htmlType} data-cursor={variant} className={`${buttonClasses} ${className}`} {...props}>
      {children}
      <Glow variant={variant} />
    </button>
  );
}
