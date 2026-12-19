import { getProfile } from "@/lib/auth";
import { isPmLike } from "@/lib/roles";
import { logServerError } from "@/lib/errors";
import { loadProjectExport } from "@/lib/project-export-data";
import { exportFilename } from "@/lib/project-export";
import { renderProjectPdf } from "@/lib/project-export-pdf";
import { renderProjectXlsx } from "@/lib/project-export-xls";

const CONTENT_TYPES = {
  pdf: "application/pdf",
  xls: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; format: string }> },
) {
  // Route handlers sit outside the area layouts' gates. Project pages serve
  // PM and PM-INV (the /pm and /pm-inv shells).
  const profile = await getProfile();
  if (!isPmLike(profile?.role)) {
    return new Response("Not allowed.", { status: 403 });
  }

  const { id, format } = await params;
  if (format !== "pdf" && format !== "xls") {
    return new Response("Not found.", { status: 404 });
  }

  try {
    const data = await loadProjectExport(id);
    if (!data) {
      return new Response("Project not found.", { status: 404 });
    }
    const body =
      format === "pdf"
        ? await renderProjectPdf(data)
        : await renderProjectXlsx(data);
    const filename = exportFilename(
      data.jobId,
      data.eventName,
      format === "pdf" ? "pdf" : "xlsx",
    );
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": CONTENT_TYPES[format],
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    logServerError("projects.export", error);
    return new Response("Could not export this project.", { status: 500 });
  }
}
