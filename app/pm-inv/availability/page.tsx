import AvailabilityView from "@/components/availability-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; q?: string }>;
}) {
  const { from, to, q } = await searchParams;
  return (
    <AvailabilityView
      from={from}
      to={to}
      q={q}
      area="/pm-inv/availability"
    />
  );
}
