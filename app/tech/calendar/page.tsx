import CalendarMonth from "@/components/calendar-month";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month } = await searchParams;
  return <CalendarMonth month={month} base="/tech/calendar" />;
}
