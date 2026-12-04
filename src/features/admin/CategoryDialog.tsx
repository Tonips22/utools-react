import { useState, type FormEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CategoryConflictError, type CategoryInput } from "@/lib/db";
import type { Category } from "@/features/catalog/types";
import { BASE_ICONS } from "@/features/catalog/categoryIcons";
import { EXTRA_ICONS } from "@/features/catalog/categoryIconsExtra";
import Button from "@/ui/Button";
import { useModalDialog } from "@/ui/useModalDialog";
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  slugify,
  toInputColor,
  toStoredColor,
  validateCategory,
  type CategoryErrors,
} from "./categories";

const ICONS: [string, LucideIcon][] = [...Object.entries(BASE_ICONS), ...Object.entries(EXTRA_ICONS)];
const SWATCHES = ["#a855f7", "#f59e0b", "#22c55e", "#ef4444", "#14b8a6", "#0ea5e9", "#f97316", "#64748b"];

const input =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-white outline-none transition-colors placeholder:text-white/30 hover:border-white/25 focus:border-white/40 aria-invalid:border-danger/60";

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-4">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {hint && <span className="text-xs text-white/50">{hint}</span>}
      </div>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

type Props = {
  /** undefined = cerrado · null = nueva · Category = editar */
  category: Category | null | undefined;
  others: Category[];
  saving: boolean;
  onClose: () => void;
  onSave: (input: CategoryInput) => Promise<void>;
};

// Alta y edición de una categoría. El formulario se monta de nuevo cada vez que se abre (ver key en el padre).
export default function CategoryDialog({ category, others, saving, onClose, onSave }: Props) {
  const ref = useModalDialog(category !== undefined);
  const isNew = category === null;

  const [name, setName] = useState(category?.name ?? "");
  const [slug, setSlug] = useState(category?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(!isNew);
  const [description, setDescription] = useState(category?.description ?? "");
  const [color, setColor] = useState(toInputColor(category?.color ?? SWATCHES[0]));
  const [icon, setIcon] = useState(category?.icon ?? "sparkles");
  const [errors, setErrors] = useState<CategoryErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const PreviewIcon = ICONS.find(([key]) => key === icon)?.[1];
  const draft = { name, slug, description };
  const shownErrors = submitted ? { ...validateCategory(draft, others), ...errors } : errors;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const found = validateCategory(draft, others);
    setErrors({});
    if (Object.keys(found).length) return;
    try {
      await onSave({ name, slug, icon, color: toStoredColor(color), description: description.trim() || null });
    } catch (error) {
      if (error instanceof CategoryConflictError) setErrors({ [error.field]: error.message });
      else setErrors({ name: (error as Error).message || "Could not save the category." });
    }
  };

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="category-dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-white/20 bg-dark p-6 text-white shadow-2xl backdrop:bg-bg/60 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: toStoredColor(color) }}>
            {PreviewIcon && <PreviewIcon size={20} aria-hidden="true" />}
          </span>
          <h2 id="category-dialog-title" className="text-2xl font-bold">
            {isNew ? "New category" : "Edit category"}
          </h2>
        </div>

        <Field label="Name" htmlFor="category-name" hint={`${name.trim().length}/${NAME_MAX}`} error={shownErrors.name}>
          <input
            id="category-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugEdited) setSlug(slugify(e.target.value));
            }}
            maxLength={NAME_MAX + 10}
            autoFocus
            autoComplete="off"
            aria-invalid={Boolean(shownErrors.name)}
            aria-describedby={shownErrors.name ? "category-name-error" : undefined}
            className={input}
          />
        </Field>

        <Field label="Slug" htmlFor="category-slug" hint="Used in URLs and #search" error={shownErrors.slug}>
          <input
            id="category-slug"
            value={slug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value.toLowerCase());
            }}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(shownErrors.slug)}
            aria-describedby={shownErrors.slug ? "category-slug-error" : undefined}
            className={`${input} font-mono text-sm`}
          />
        </Field>

        <Field label="Description" htmlFor="category-description" hint={`${description.trim().length}/${DESCRIPTION_MAX}`} error={shownErrors.description}>
          <input
            id="category-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional"
            autoComplete="off"
            aria-invalid={Boolean(shownErrors.description)}
            className={input}
          />
        </Field>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Color</legend>
          <div className="flex flex-wrap items-center gap-2">
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                aria-pressed={color === swatch}
                onClick={() => setColor(swatch)}
                className={`size-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer ${color === swatch ? "border-white" : "border-transparent"}`}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <label className="ml-1 flex items-center gap-2 text-sm text-white/60">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-7 cursor-pointer rounded-full bg-transparent" />
              Custom
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Icon</legend>
          <div className="grid max-h-40 grid-cols-8 gap-1 overflow-y-auto rounded-xl border border-white/10 p-2 sm:grid-cols-10">
            {ICONS.map(([key, Icon]) => (
              <button
                key={key}
                type="button"
                title={key}
                aria-label={key}
                aria-pressed={icon === key}
                onClick={() => setIcon(key)}
                className={`grid aspect-square place-items-center rounded-lg transition-colors cursor-pointer ${
                  icon === key ? "bg-white/15 text-white ring-1 ring-white/40" : "text-white/60 hover:bg-white/8 hover:text-white"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="neutral" onClick={onClose} className="min-w-[100px]">
            Cancel
          </Button>
          <Button htmlType="submit" disabled={saving} className="min-w-[100px]">
            {saving ? "Saving…" : isNew ? "Create" : "Save"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
