import AvailabilityView from "@/components/availability-view";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    q?: string;
    exact?: string;
  }>;
}) {
  const { from, to, q, exact } = await searchParams;
  return (
    <AvailabilityView
      from={from}
      to={to}
      q={q}
      exact={exact === "1"}
      area="/pm-inv/availability"
    />
  );
}
