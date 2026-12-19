"use client";

import { Input } from "@/components/ui/input";
import { useEffect, useId, useRef, useState } from "react";
import { searchAssets, type AssetHit } from "@/app/inv/assets/actions";

function labelOf(asset: AssetHit): string {
  const name = asset.name?.trim() || "Unnamed";
  return `${name} (${asset.asset_tag ?? "no tag"})`;
}

export default function AssetPicker({
  name = "asset_id",
  label = "Asset",
  placeholder = "Search assets…",
}: {
  name?: string;
  label?: string;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [results, setResults] = useState<AssetHit[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchAssets(query)
        .then((hits) => {
          if (cancelled) return;
          setResults(hits);
          setLoading(false);
        })
        .catch(() => {
          if (!cancelled) setLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function choose(asset: AssetHit) {
    setSelected(asset.id);
    setQuery(labelOf(asset));
    setOpen(false);
  }

  return (
    <div className="relative" ref={box}>
      <span className="label">{label}</span>
      <input type="hidden" name={name} value={selected} />
      <div className="relative">
        <Input
          type="text"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={label}
          onFocus={() => {
            setOpen(true);
            setLoading(true);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected("");
            setOpen(true);
            setLoading(true);
          }}
          className="input"
        />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-muted"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-[24px] bg-white py-1 shadow-[0_8px_28px_rgba(0,0,0,0.14)]"
        >
          {results.length === 0 && !loading && (
            <li className="px-3 py-2 text-[13px] text-muted">No matches</li>
          )}
          {results.length === 0 && loading && (
            <li className="px-3 py-2 text-[13px] text-muted">Searching…</li>
          )}
          {results.map((asset) => (
            <li key={asset.id}>
              <button
                type="button"
                role="option"
                aria-selected={selected === asset.id}
                onClick={() => choose(asset)}
                className="block w-full px-4 py-2 text-left text-[13px] text-ink transition-colors hover:bg-soft"
              >
                {labelOf(asset)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
