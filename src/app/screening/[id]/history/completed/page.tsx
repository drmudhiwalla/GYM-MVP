import { redirect } from 'next/navigation';

/** Medical History step has been removed; redirect legacy completion links to the new summary page. */
export default async function HistoryCompletedRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/screening/${id}/stress/completed`);
}
