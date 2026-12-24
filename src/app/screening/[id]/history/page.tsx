import { redirect } from 'next/navigation';

/** Medical History step has been removed; redirect legacy links to the 2-step flow. */
export default async function HistoryRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/screening/${id}`);
}
