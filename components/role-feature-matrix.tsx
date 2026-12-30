"use client";

import { useState, useTransition } from "react";
import {
  FEATURES,
  TOGGLEABLE_ROLES,
  type FeatureKey,
  type ToggleableRole,
} from "@/lib/features";
import { ROLE_LABELS } from "@/lib/roles";
import { setRoleFeature } from "@/app/admin/features/actions";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

const GROUPS = ["Daily", "Inventory", "Projects"] as const;

export default function RoleFeatureMatrix({
  states,
}: {
  /** `${role}:${feature}` keys that have an explicit saved state. */
  states: Record<string, boolean>;
}) {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const isEnabled = (role: ToggleableRole, feature: FeatureKey) => {
    const key = `${role}:${feature}`;
    if (key in overrides) return overrides[key];
    if (key in states) return states[key];
    return true;
  };

  const toggle = (role: ToggleableRole, feature: FeatureKey) => {
    const key = `${role}:${feature}`;
    const next = !isEnabled(role, feature);
    setError(null);
    setPendingKey(key);
    startTransition(async () => {
      const result = await setRoleFeature(role, feature, next);
      if (result?.error) {
        setError(result.error);
      } else {
        setOverrides((prev) => ({ ...prev, [key]: next }));
      }
      setPendingKey(null);
    });
  };

  return (
    <div className="space-y-6">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-negative/15 bg-negative-soft px-4 py-3 text-sm text-negative"
        >
          {error}
        </p>
      )}

      {GROUPS.map((group) => {
        const features = FEATURES.filter((feature) => feature.group === group);
        if (features.length === 0) return null;
        return (
          <section key={group} className="card">
            <h2 className="card-title mb-3">{group}</h2>
            <div className="overflow-x-auto">
              <Table className="w-full min-w-[620px] text-sm">
                <TableHeader className="border-b border-line">
                  <TableRow>
                    <TableHead className="th">Feature</TableHead>
                    {TOGGLEABLE_ROLES.map((role) => (
                      <TableHead key={role} className="th text-center">
                        {ROLE_LABELS[role]}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody className="row-divide">
                  {features.map((feature) => (
                    <TableRow key={feature.key}>
                      <TableCell className="td font-medium text-ink">{feature.label}</TableCell>
                      {TOGGLEABLE_ROLES.map((role) => {
                        const supported = feature.roles.includes(role);
                        if (!supported) {
                          return (
                            <TableCell key={role} className="td text-center text-muted">
                              —
                            </TableCell>
                          );
                        }
                        const key = `${role}:${feature.key}`;
                        const enabled = isEnabled(role, feature.key);
                        return (
                          <TableCell key={role} className="td text-center">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              aria-label={`${feature.label} for ${ROLE_LABELS[role]}`}
                              disabled={pendingKey === key}
                              onClick={() => toggle(role, feature.key)}
                              className={`relative inline-flex h-6 w-10 cursor-pointer items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-wait disabled:opacity-60 ${
                                enabled ? "bg-brand" : "bg-soft"
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                                  enabled ? "translate-x-[18px]" : "translate-x-[2px]"
                                }`}
                              />
                            </button>
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
