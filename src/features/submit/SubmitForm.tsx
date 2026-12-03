import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CircleAlert, CircleCheck, Link2, LoaderCircle, TriangleAlert } from "lucide-react";
import { fetchLinkMetadata, fetchRemoteImage, friendlyDbError, type PostStatus } from "@/lib/db";
import { optimizeCover, optimizeImage, PRESETS } from "@/lib/images";
import { addToast } from "@/lib/toast";
import { safeUrl } from "@/lib/url";
import { urlKey } from "@/lib/urlKey";
import Button from "@/ui/Button";
import PostCard from "@/features/catalog/PostCard";
import type { Catalog, CatalogPost } from "@/features/catalog/types";
import CategoryPicker from "./CategoryPicker";
import CoverPicker from "./CoverPicker";
import { DESCRIPTION_MAX, TITLE_MAX, initialState, reducer, validate, type Cover, type Favicon } from "./formState";
import { savePost } from "./save";

export type EditablePost = {
  id: string;
  url: string;
  title: string;
  description: string;
  categoryIds: number[];
  image: string | null;
  thumbnail: string | null;
  favicon: string | null;
  status: PostStatus;
  rejectionReason: string | null;
};

type Props = {
  catalog: Catalog;
  userId: string;
  isAdmin: boolean;
  /** Posts pendientes del usuario (solo al crear, no admin) */
  pendingCount?: number;
  post?: EditablePost;
  /** Moderación: el admin edita un post ajeno y al guardar vuelve al panel */
  returnTo?: string;
};

const PENDING_LIMIT = 5;
const AUTOFILL_DELAY = 600;

type MetaStatus = { status: "idle" | "loading" | "ok" | "empty" | "error"; message?: string };

const input =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-white outline-none transition-colors placeholder:text-white/30 hover:border-white/25 focus:border-white/40 aria-invalid:border-danger/60";

async function loadSiteCover(url: string, signal: AbortSignal): Promise<Extract<Cover, { kind: "new" }>> {
  const blob = await fetchRemoteImage(url, signal);
  const { image, thumbnail } = await optimizeCover(blob);
  return { kind: "new", source: "site", image, thumbnail, preview: URL.createObjectURL(image.blob), originalSize: blob.size };
}

async function loadFavicon(url: string, signal: AbortSignal): Promise<Favicon> {
  const blob = await fetchRemoteImage(url, signal);
  const image = await optimizeImage(blob, PRESETS.favicon);
  return { kind: "new", image, preview: URL.createObjectURL(image.blob) };
}

function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor: string; hint?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {hint && <span className="text-xs text-white/50">{hint}</span>}
      </div>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default function SubmitForm({ catalog, userId, isAdmin, pendingCount = 0, post, returnTo }: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(reducer, post, initialState);
  const [meta, setMeta] = useState<MetaStatus>({ status: "idle" });
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState<string>();
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverDuplicate, setServerDuplicate] = useState<string | null>(null);

  const normalizedUrl = safeUrl(state.url);
  const categoriesById = useMemo(() => new Map(catalog.categories.map((c) => [c.id, c])), [catalog.categories]);

  // ── Duplicados: contra el catálogo publicado que ya está en memoria ──
  const postsByKey = useMemo(() => new Map(catalog.posts.map((p) => [urlKey(p.url), p])), [catalog.posts]);
  const duplicate = normalizedUrl ? postsByKey.get(urlKey(normalizedUrl)) : undefined;
  const existing = duplicate && duplicate.id !== post?.id ? duplicate : undefined;
  const isServerDuplicate = normalizedUrl !== null && serverDuplicate === urlKey(normalizedUrl);

  // ── Autocompletado ────────────────────────────────────────────────────
  const lastFetched = useRef<string | null>(post ? safeUrl(post.url) : null);
  const controller = useRef<AbortController | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const autofill = useCallback(async (raw: string) => {
    const target = safeUrl(raw);
    if (!target || target === lastFetched.current) return;
    lastFetched.current = target;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    const { signal } = ctrl;

    setMeta({ status: "loading" });
    try {
      const data = await fetchLinkMetadata(target, signal);
      if (signal.aborted) return;
      dispatch({ type: "autofillText", title: data.title, description: data.description });

      const cover = data.image
        ? loadSiteCover(data.image, signal).catch(() => null)
        : Promise.resolve(null);
      const favicon = data.favicon ? loadFavicon(data.favicon, signal).catch(() => null) : Promise.resolve(null);
      setCoverBusy(data.image !== null);
      const [siteCover, siteFavicon] = await Promise.all([cover, favicon]);
      if (signal.aborted) return;
      setCoverBusy(false);
      dispatch({ type: "siteCover", cover: siteCover });
      if (siteFavicon) dispatch({ type: "favicon", favicon: siteFavicon });
      setMeta(data.title || siteCover ? { status: "ok" } : { status: "empty", message: "This site doesn't share its details. Fill them in below." });
    } catch (error) {
      if (signal.aborted) return;
      setCoverBusy(false);
      setMeta({ status: "error", message: `${(error as Error).message} You can fill in the details yourself.` });
    }
  }, []);

  // Al editar un post antiguo sin favicon, se intenta obtener (no toca lo demás)
  useEffect(() => {
    if (!post || post.favicon) return;
    const ctrl = new AbortController();
    fetchLinkMetadata(post.url, ctrl.signal)
      .then((data) => (data.favicon ? loadFavicon(data.favicon, ctrl.signal) : null))
      .then((favicon) => {
        if (favicon && !ctrl.signal.aborted && lastFetched.current === safeUrl(post.url)) dispatch({ type: "favicon", favicon });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [post]);

  useEffect(
    () => () => {
      controller.current?.abort();
      window.clearTimeout(timer.current);
    },
    [],
  );

  const onUrlChange = (value: string) => {
    dispatch({ type: "url", value });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void autofill(value), AUTOFILL_DELAY);
  };

  // ── Imagen propia ────────────────────────────────────────────────────
  // Estable entre renders: CoverPicker lo usa en un listener global de "paste"
  const onFile = useCallback(async (file: Blob) => {
    setCoverBusy(true);
    setCoverError(undefined);
    try {
      const { image, thumbnail } = await optimizeCover(file);
      dispatch({ type: "uploadCover", cover: { kind: "new", source: "upload", image, thumbnail, preview: URL.createObjectURL(image.blob), originalSize: file.size } });
    } catch (error) {
      setCoverError((error as Error).message);
    } finally {
      setCoverBusy(false);
    }
  }, []);

  const onFileVoid = useCallback((file: Blob) => void onFile(file), [onFile]);

  // ── Validación y guardado ────────────────────────────────────────────
  const errors = validate(state, normalizedUrl);
  if (existing || isServerDuplicate) errors.url = "That link is already on Utools.";
  const shown = submitted ? errors : {};
  const limitReached = !post && !isAdmin && pendingCount >= PENDING_LIMIT;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0 || !normalizedUrl || limitReached || coverBusy) {
      const first = document.querySelector<HTMLElement>("[aria-invalid='true'], #categories-error, #cover-error");
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    try {
      const result = await savePost({ state, url: normalizedUrl, userId, isAdmin, original: post });
      if (returnTo) {
        await queryClient.invalidateQueries({ queryKey: ["admin"] });
        if (result.status === "published") await queryClient.invalidateQueries({ queryKey: ["catalog"] });
        addToast({ title: "Changes saved", description: `“${state.title.trim()}” keeps its status (${result.status}).`, color: "success" });
        navigate(returnTo);
      } else if (result.status === "published") {
        await queryClient.invalidateQueries({ queryKey: ["catalog"] });
        addToast({ title: post ? "Changes saved" : "Published", description: `“${state.title.trim()}” is live on Utools.`, color: "success" });
        navigate(`/?q=${encodeURIComponent(state.title.trim())}`);
      } else {
        addToast({ title: "Sent for review", description: "An admin will review it before it goes live.", color: "success" });
        navigate("/account?status=pending");
      }
    } catch (error) {
      if ((error as { code?: string }).code === "23505") setServerDuplicate(urlKey(normalizedUrl));
      addToast({ title: "Could not save", description: friendlyDbError(error), color: "danger" });
      setSaving(false);
    }
  };

  const cancel = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(post ? "/account" : "/");
  };

  // ── Vista previa ─────────────────────────────────────────────────────
  const previewPost: CatalogPost = {
    id: post?.id ?? "preview",
    title: state.title.trim() || "Your tool's name",
    description: state.description.trim() || "A short description of what it does.",
    url: normalizedUrl ?? "https://example.com",
    image: state.cover?.kind === "new" ? state.cover.preview : (state.cover?.image ?? null),
    thumbnail: state.cover?.kind === "stored" ? state.cover.thumbnail : null,
    favicon: state.favicon?.kind === "new" ? state.favicon.preview : (state.favicon?.url ?? null),
    clicks: 0,
    featured: false,
    publishedAt: null,
    categoryIds: state.categoryIds,
  };

  const submitLabel = post ? "Save changes" : isAdmin ? "Publish" : "Submit for review";

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-8">
        {post?.status === "rejected" && (
          <div role="note" className="flex gap-3 rounded-2xl border border-danger/40 bg-danger/10 p-4 text-sm">
            <CircleAlert size={20} className="shrink-0 text-danger" aria-hidden="true" />
            <div>
              <p className="font-medium">This post was rejected</p>
              <p className="mt-1 text-white/70">{post.rejectionReason || "No reason was given."}</p>
              <p className="mt-2 text-white/50">Fix it and save: it will go back to review.</p>
            </div>
          </div>
        )}

        {limitReached && (
          <div role="note" className="flex gap-3 rounded-2xl border border-yellow-400/40 bg-yellow-400/10 p-4 text-sm">
            <TriangleAlert size={20} className="shrink-0 text-yellow-400" aria-hidden="true" />
            <p>
              You already have {PENDING_LIMIT} posts waiting for review. You can add more once the admin reviews them.
            </p>
          </div>
        )}

        <Field
          label="Link"
          htmlFor="url"
          error={existing || isServerDuplicate ? undefined : shown.url}
          hint={<MetaHint meta={meta} />}
        >
          <div className="relative">
            <Link2 size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40" aria-hidden="true" />
            <input
              id="url"
              type="url"
              inputMode="url"
              autoComplete="off"
              autoFocus={!post}
              value={state.url}
              onChange={(e) => onUrlChange(e.target.value)}
              onPaste={(e) => {
                // Al pegar no se espera al debounce: se lee el valor ya pegado en el siguiente tick
                const el = e.currentTarget;
                window.setTimeout(() => {
                  window.clearTimeout(timer.current);
                  void autofill(el.value);
                }, 0);
              }}
              onBlur={() => void autofill(state.url)}
              placeholder="https://"
              aria-invalid={shown.url ? true : undefined}
              aria-describedby={shown.url ? "url-error" : undefined}
              className={`${input} pl-11 text-lg`}
            />
          </div>
          {(existing || isServerDuplicate) && (
            <p role="alert" className="mt-2 flex items-start gap-2 rounded-xl border border-yellow-400/30 bg-yellow-400/10 px-3 py-2 text-sm">
              <TriangleAlert size={16} className="mt-0.5 shrink-0 text-yellow-400" aria-hidden="true" />
              <span>
                {existing ? (
                  <>
                    <Link to={`/?q=${encodeURIComponent(existing.title)}`} className="font-medium underline underline-offset-2">
                      {existing.title}
                    </Link>{" "}
                    is already on Utools.
                  </>
                ) : (
                  "That link is already on Utools (maybe waiting for review)."
                )}
              </span>
            </p>
          )}
          {meta.status !== "idle" && meta.message && <p className="mt-2 text-sm text-white/50">{meta.message}</p>}
        </Field>

        <Field label="Title" htmlFor="title" hint={`${state.title.length}/${TITLE_MAX}`} error={shown.title}>
          <input
            id="title"
            type="text"
            value={state.title}
            onChange={(e) => dispatch({ type: "title", value: e.target.value })}
            maxLength={TITLE_MAX}
            placeholder="Squoosh"
            aria-invalid={shown.title ? true : undefined}
            aria-describedby={shown.title ? "title-error" : undefined}
            className={input}
          />
        </Field>

        <Field label="Description" htmlFor="description" hint={`${state.description.length}/${DESCRIPTION_MAX}`} error={shown.description}>
          <textarea
            id="description"
            rows={3}
            value={state.description}
            onChange={(e) => dispatch({ type: "description", value: e.target.value })}
            maxLength={DESCRIPTION_MAX}
            placeholder="What does it do? Who is it for?"
            aria-invalid={shown.description ? true : undefined}
            aria-describedby={shown.description ? "description-error" : undefined}
            className={`${input} resize-y min-h-24`}
          />
        </Field>

        <CategoryPicker
          categories={catalog.categories}
          selected={state.categoryIds}
          onToggle={(id) => dispatch({ type: "toggleCategory", id })}
          error={shown.categories}
        />

        <CoverPicker
          cover={state.cover}
          canUseSite={state.siteCover !== null && state.cover !== state.siteCover}
          busy={coverBusy}
          error={coverError ?? shown.cover}
          onFile={onFileVoid}
          onUseSite={() => dispatch({ type: "useSiteCover" })}
        />

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-6">
          {!isAdmin && !post && !limitReached && (
            <p className="mr-auto text-sm text-white/50">
              An admin reviews every tool before it goes live ({pendingCount}/{PENDING_LIMIT} waiting).
            </p>
          )}
          {!isAdmin && post && <p className="mr-auto text-sm text-white/50">Saving sends it back to review.</p>}
          <Button variant="neutral" onClick={cancel} disabled={saving}>
            Cancel
          </Button>
          <Button htmlType="submit" disabled={saving || limitReached || coverBusy} className="font-medium">
            {saving && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            {saving ? "Saving…" : submitLabel}
          </Button>
        </div>
      </div>

      <aside aria-label="Preview" className="lg:sticky lg:top-8 lg:self-start">
        <p className="mb-3 text-sm font-medium text-white/60">Preview</p>
        <div className="mx-auto max-w-sm lg:max-w-none">
          <PostCard post={previewPost} categoriesById={categoriesById} preview eager />
        </div>
      </aside>
    </form>
  );
}

function MetaHint({ meta }: { meta: MetaStatus }) {
  if (meta.status === "loading") {
    return (
      <span className="inline-flex items-center gap-1.5" aria-live="polite">
        <LoaderCircle size={12} className="animate-spin" aria-hidden="true" /> Fetching details…
      </span>
    );
  }
  if (meta.status === "ok") {
    return (
      <span className="inline-flex items-center gap-1.5 text-success" aria-live="polite">
        <CircleCheck size={12} aria-hidden="true" /> Details filled in
      </span>
    );
  }
  return <span>Paste a link and we'll fill in the rest</span>;
}
