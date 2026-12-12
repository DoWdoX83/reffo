import { Input } from "@reffo/ui";
import { Search } from "lucide-react";

/** GET form: keeps the other filters as hidden fields and resets the page. */
export function SearchForm({
  action,
  defaultValue,
  placeholder,
  keep = {},
}: {
  action: string;
  defaultValue?: string;
  placeholder: string;
  keep?: Record<string, string | undefined>;
}) {
  return (
    <form action={action} role="search" className="relative w-full max-w-sm">
      <Search
        className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        type="search"
        name="search"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pl-9"
        maxLength={120}
      />
      {Object.entries(keep).map(([k, v]) =>
        v ? <input key={k} type="hidden" name={k} value={v} /> : null,
      )}
    </form>
  );
}
