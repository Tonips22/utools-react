type LabelProps = {
  text: string;
  color?: string | null;
  className?: string;
  /** Versión con casilla (formulario de posts) */
  hasCheckBox?: boolean;
  isChecked?: boolean;
  onChange?: (text: string, checked: boolean) => void;
};

export default function Label({ text, color, className = "", hasCheckBox = false, isChecked = false, onChange }: LabelProps) {
  const style = { backgroundColor: color ?? undefined };

  if (!hasCheckBox) {
    return (
      <span style={style} className={`inline-flex text-white text-xs font-medium px-2 py-1 rounded-full ${className}`}>
        {text}
      </span>
    );
  }

  return (
    <label style={style} className={`inline-flex items-center gap-2 text-white text-xs font-medium px-2 py-1 rounded-full cursor-pointer ${className}`}>
      <input
        type="checkbox"
        className="size-4 accent-pink cursor-pointer"
        checked={isChecked}
        onChange={(e) => onChange?.(text, e.target.checked)}
      />
      {text}
    </label>
  );
}
