import { redirect } from "next/navigation";

export default async function SectionIndexPage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const { sectionId } = await params;
  redirect(`/dashboard/${sectionId}/upload`);
}

