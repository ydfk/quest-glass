import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

export function GuideSearch({
  query,
  onChange,
  placeholder,
}: {
  query: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
      <Input
        type="search"
        aria-label={placeholder}
        value={query}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="glass-input h-10 rounded-xl px-9 text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          aria-label="清空搜索"
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-slate-300 hover:text-white"
          onClick={() => onChange("")}
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}
