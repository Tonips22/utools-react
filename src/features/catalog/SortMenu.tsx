import { ArrowUpDown } from "lucide-react";
import SelectMenu from "@/ui/SelectMenu";
import { SORTS, type SortKey } from "./filter";

const OPTIONS = Object.entries(SORTS) as [SortKey, string][];

// Selector de orden del explorador.
export default function SortMenu({ value, onChange }: { value: SortKey; onChange: (sort: SortKey) => void }) {
  return (
    <SelectMenu
      value={value}
      options={OPTIONS}
      onChange={onChange}
      label="Sort by"
      icon={<ArrowUpDown size={14} className="text-white/60" aria-hidden="true" />}
    />
  );
}
