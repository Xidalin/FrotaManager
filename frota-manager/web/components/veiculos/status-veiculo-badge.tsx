import { Badge } from "@/components/ui/badge";
import { rotuloStatus, type StatusVeiculo } from "@/lib/veiculos";

// Cores das etiquetas do protótipo. O texto sempre acompanha a cor.
const estilos: Record<StatusVeiculo, string> = {
  DISPONIVEL: "bg-emerald-50 text-emerald-700 border-emerald-200",
  EM_VIAGEM: "bg-blue-50 text-blue-700 border-blue-200",
  EM_MANUTENCAO: "bg-amber-50 text-amber-800 border-amber-200",
  INATIVO: "bg-slate-100 text-slate-600 border-slate-200",
};

export function StatusVeiculoBadge({ status }: { status: StatusVeiculo }) {
  return (
    <Badge variant="outline" className={estilos[status]}>
      {rotuloStatus[status]}
    </Badge>
  );
}
