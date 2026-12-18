import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { getTemplate } from "@/lib/export/store";
import { PageHeader } from "../../_shell/ui";
import TemplateEditor from "../TemplateEditor";

export const metadata = { title: "Excel Şablonu | Admin" };

export default async function SablonPage({ params }: { params: Promise<{ id: string }> }) {
  noStore();
  const { id } = await params;
  const t = /^[0-9a-f-]{36}$/i.test(id) ? await getTemplate(id) : null;
  if (!t) notFound();
  return (
    <div className="max-w-4xl">
      <PageHeader title={t.name} meta="Değişiklikler kaydedildiği andan itibaren indirilen Excel'lere uygulanır." />
      <TemplateEditor initial={t} id={t.id} />
    </div>
  );
}
