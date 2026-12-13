"use client";

import { useState } from "react";
import { suggestCategoryCodes } from "@/lib/category-code";

// Name + code for a category, shared by the create form and the edit dialog.
// The code is generated from the name against every code already in use, so
// the prefix stays unique.
export default function CategoryFields({
  category,
  codes,
}: {
  category?: { name: string; code: string | null } | null;
  codes: string[];
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [code, setCode] = useState(category?.code ?? "");

  const used = codes.map((item) => item.trim().toUpperCase());
  const suggestions = suggestCategoryCodes(name, used).filter(
    (suggestion) => suggestion !== code.trim().toUpperCase(),
  );
  const duplicate =
    code.trim().length > 0 && used.includes(code.trim().toUpperCase());

  return (
    <div className="form-grid">
      <label>
        <span className="label">Name</span>
        <input
          name="name"
          value={name}
          onChange={(event) => {
            const next = event.target.value;
            setName(next);
            // Keep the prefix in step with the name until someone edits it.
            if (!code) {
              setCode(suggestCategoryCodes(next, used)[0] ?? "");
            }
          }}
          required
          maxLength={80}
          placeholder="e.g. Audio"
          className="input"
        />
      </label>

      <label>
        <span className="label">Code</span>
        <div className="flex gap-2">
          <input
            name="code"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            maxLength={12}
            pattern="[A-Za-z0-9_-]*"
            placeholder="e.g. AUD"
            className="input"
          />
          <button
            type="button"
            onClick={() => setCode(suggestions[0] ?? "")}
            disabled={suggestions.length === 0}
            className="btn-small shrink-0"
          >
            Generate
          </button>
        </div>
        {duplicate ? (
          <p className="mt-0.5 text-xs text-negative">
            This code is already used.
          </p>
        ) : suggestions.length > 0 ? (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
            Suggest:
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setCode(suggestion)}
                className="pill font-mono"
              >
                {suggestion}
              </button>
            ))}
          </p>
        ) : null}
      </label>
    </div>
  );
}
