import type { PostStatus } from "@/lib/db";

// Etiqueta y colores de cada estado de un post
export const STATUS_STYLES: Record<PostStatus, { label: string; className: string }> = {
  published: { label: "Published", className: "bg-success/15 text-success" },
  pending: { label: "Pending", className: "bg-purple/25 text-[#d9a8f5]" },
  rejected: { label: "Rejected", className: "bg-danger/15 text-danger" },
};
