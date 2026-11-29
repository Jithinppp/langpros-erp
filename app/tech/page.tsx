import { redirect } from "next/navigation";

// Projects now live at /tech/projects; keep /tech as a shortcut.
export default function TechIndexPage() {
  redirect("/tech/projects");
}