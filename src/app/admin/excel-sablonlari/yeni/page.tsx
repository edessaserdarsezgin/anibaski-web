import { PRESETS } from "@/lib/export/presets";
import type { ExportTemplate } from "@/lib/export/template";
import { PageHeader } from "../../_shell/ui";
import TemplateEditor from "../TemplateEditor";

export const metadata = { title: "Yeni Excel Şablonu | Admin" };

const BLANK: ExportTemplate = {
  name: "", kind: "invoice", sheetName: "Sayfa1", rowMode: "order", extraRows: 0, isActive: true,
  columns: [{ header: "Sipariş No", extra: [], source: "ref" }],
};

type Props = { searchParams: Promise<{ hazir?: string }> };

export default async function YeniSablonPage({ searchParams }: Props) {
  const { hazir } = await searchParams;
  const preset = hazir && hazir in PRESETS ? PRESETS[hazir as keyof typeof PRESETS] : null;
  return (
    <div className="max-w-4xl">
      <PageHeader title="Yeni Excel şablonu" meta={preset ? `“${preset.name}” şablonunun kopyası; kaydetmeden önce düzenleyebilirsiniz.` : undefined} />
      <TemplateEditor initial={preset ? structuredClone(preset) : BLANK} />
    </div>
  );
}
