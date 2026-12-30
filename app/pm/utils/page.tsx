import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { areaHref } from "@/lib/area";
import { areaBase } from "@/lib/area.server";
import { fetchAllRows } from "@/lib/supabase/fetch-all";
import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import ConfirmAction from "@/components/confirm-action";
import DetailEditModal, { AddModal } from "@/components/entity-modal";
import TypeFields from "@/components/type-fields";
import { removeProjectType } from "../actions";
import type { ProjectType } from "@/lib/types";
import { TrashIcon, PlusIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";

export default async function UtilsPage() {
  const supabase = await createServerClient();
  const area = await areaBase();
  const areaLink = (path: string) => areaHref(path, area);
  const profile = await getProfile();
  const isPM = isPmLike(profile?.role);

  const { data: types } = await fetchAllRows<ProjectType>((from, to) =>
    supabase
      .from("project_types")
      .select("id, name, code, description")
      .is("deleted_at", null)
      .order("name")
      .order("id")
      .range(from, to),
  );
  const typeRows = types;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="page-title mt-1">Utils</h1>
        <Link href={areaLink("/pm/utils/archived")} className="btn-ghost">
          Archived
        </Link>
      </div>

      {/* Project types ------------------------------------------------ */}
      <section className="card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="card-title">
            Project types
            <Badge variant="secondary" className="badge ml-2 bg-page text-muted">
              {typeRows.length}
            </Badge>
          </h2>
          {isPM && (
            <AddModal
              title="Add project type"
              trigger={
                <span className="btn-ghost">
                  <PlusIcon /> Add type
                </span>
              }
            >
              <TypeFields />
            </AddModal>
          )}
        </div>

        {typeRows.length === 0 ? (
          <p className="muted mt-4">
            No types yet. Add SI, RSI, dry hire, AV…
          </p>
        ) : (
          <ul className="row-divide mt-4">
            {typeRows.map((type) => (
              <li key={type.id}>
                <DetailEditModal
                  title={type.name}
                  trigger={
                    <div className="-mx-3 flex items-center justify-between gap-3 rounded-[var(--radius-popover)] px-3 py-2.5 transition-colors hover:bg-row-hover">
                      <div className="min-w-0">
                        <p className="text-sm text-ink">
                          {type.name}
                          {type.code && (
                            <Badge variant="secondary" className="badge ml-2 bg-page font-mono text-muted">
                              {type.code}
                            </Badge>
                          )}
                        </p>
                        {type.description && (
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {type.description}
                          </p>
                        )}
                      </div>
                    </div>
                  }
                  detail={
                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-muted">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01" /></svg>
                          Code
                        </div>
                        <p className="mt-1 font-mono text-sm text-ink">
                          {type.code ?? "—"}
                        </p>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 text-xs font-medium text-muted">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" /></svg>
                          Description
                        </div>
                        <p className="mt-1 text-sm text-ink">
                          {type.description ?? "—"}
                        </p>
                      </div>
                    </div>
                  }
                  edit={<TypeFields type={type} />}
                  actions={
                    isPM ? (
                      <ConfirmAction
                        action={removeProjectType}
                        hidden={{ id: type.id }}
                        trigger={
                          <TrashIcon />
                        }
                        triggerClassName="icon-action icon-action-danger"
                        triggerLabel={`Archive ${type.name}`}
                        title={`Archive ${type.name}?`}
                        description="Archives the project type. Existing projects keep their history."
                        confirmLabel="Archive type"
                      />
                    ) : undefined
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
