import { redirect } from 'next/navigation';

export default async function ReturnIndex({ params }: PageProps<'/firm/returns/[id]'>) {
  const { id } = await params;
  redirect(`/firm/returns/${id}/review`);
}
