"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mensagemDeErro } from "@/lib/api";
import { listarOcorrencias, type Ocorrencia } from "@/lib/ocorrencias";
import { formatarDataHora } from "@/lib/viagens";

const rotulosStatus: Record<string, string> = {
  AGENDADA: "Agendada",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

const estilosStatus: Record<string, string> = {
  AGENDADA: "bg-blue-50 text-blue-700 border-blue-200",
  EM_ANDAMENTO: "bg-amber-50 text-amber-800 border-amber-200",
  CONCLUIDA: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELADA: "bg-slate-100 text-slate-600 border-slate-200",
};

export function OcorrenciasTela() {
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;

    listarOcorrencias()
      .then((lista) => {
        if (!ativo) return;
        setOcorrencias(lista);
        setErro(null);
      })
      .catch((e: unknown) => {
        if (ativo) setErro(mensagemDeErro(e));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [versao]);

  function atualizar() {
    setErro(null);
    setCarregando(true);
    setVersao((valor) => valor + 1);
  }

  const viagensAfetadas = new Set(ocorrencias.map((item) => item.viagemId)).size;
  const semDados = carregando || erro !== null;

  return (
    <>
      <PageHeader
        titulo="Ocorrências"
        descricao="Imprevistos reportados pelos motoristas durante as viagens."
        acoes={
          <Button variant="outline" onClick={atualizar} disabled={carregando}>
            <RefreshCw aria-hidden="true" />
            Atualizar
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Ocorrências ativas
          </p>
          <p className="mt-2 text-3xl font-bold text-foreground">
            {semDados ? "–" : ocorrencias.length}
          </p>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Viagens afetadas
          </p>
          <p className="mt-2 text-3xl font-bold text-foreground">
            {semDados ? "–" : viagensAfetadas}
          </p>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        {erro ? (
          <div
            role="alert"
            className="flex flex-col items-center gap-3 px-6 py-12 text-center"
          >
            <p className="font-medium text-foreground">
              Não foi possível carregar as ocorrências
            </p>
            <p className="max-w-md text-sm text-muted-foreground">{erro}</p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando ocorrências...
          </p>
        ) : ocorrencias.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-medium text-foreground">
              Nenhuma ocorrência registrada
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              As ocorrências das viagens aparecerão aqui.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Data</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Viagem</TableHead>
                <TableHead>Veículo</TableHead>
                <TableHead>Motorista</TableHead>
                <TableHead className="pr-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ocorrencias.map((ocorrencia) => {
                const status = ocorrencia.viagem.status;

                return (
                  <TableRow key={ocorrencia.id}>
                    <TableCell className="pl-4 whitespace-nowrap">
                      {formatarDataHora(ocorrencia.criadoEm)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{ocorrencia.tipo}</Badge>
                    </TableCell>
                    <TableCell className="min-w-52 whitespace-normal">
                      {ocorrencia.descricao}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {ocorrencia.viagem.origem} → {ocorrencia.viagem.destino}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      <p className="font-medium">
                        {ocorrencia.viagem.veiculo.placa}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ocorrencia.viagem.veiculo.marca}{" "}
                        {ocorrencia.viagem.veiculo.modelo}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {ocorrencia.viagem.motorista.funcionario.nome}
                    </TableCell>
                    <TableCell className="pr-4">
                      <Badge
                        variant="outline"
                        className={estilosStatus[status] ?? ""}
                      >
                        {rotulosStatus[status] ?? status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
}