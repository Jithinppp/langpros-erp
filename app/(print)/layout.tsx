// Print-only route group: label pages escape the INV chrome so they render
// as a standalone document (no sidebar/header) and avoid nested <html>.
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
