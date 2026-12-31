import { Estudio } from "@/components/estudio/estudio";
import { PageHeader } from "@/components/ui/page-header";

export default async function PaginaEstudio({ searchParams }: { searchParams: Promise<{ oferta?: string }> }) {
  const { oferta } = await searchParams;
  return (
    <div>
      <PageHeader subtitulo="Monte a arte de um produto ou o convite do seu grupo e publique no WhatsApp, no feed e nos stories, na hora ou com horário marcado." />
      <Estudio ofertaInicial={typeof oferta === "string" ? oferta : undefined} />
    </div>
  );
}
