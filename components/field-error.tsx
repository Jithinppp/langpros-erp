// One look for every inline field error in the app.
export default function FieldError({ error }: { error?: string }) {
  if (!error) return null;
  return <p role="alert" className="mt-1 text-xs text-negative">{error}</p>;
}
