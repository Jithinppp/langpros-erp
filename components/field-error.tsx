// One look for every inline field error in the app.
export default function FieldError({ error }: { error?: string }) {
  if (!error) return null;
  return <p className="mt-1 text-xs text-red-700">{error}</p>;
}
