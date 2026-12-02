"use client";

import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw, Search } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mensagemDeErro } from "@/lib/api";
import {
  obterRelatorioOperacional,
  type FiltrosRelatorio,
  type RelatorioOperacional,
} from "@/lib/relatorios";

type FiltrosFormulario = {
  dataInicio: string;
  dataFim: string;
  veiculoId: string;
  placa: string;
};

const filtrosVazios: FiltrosFormulario = {
  dataInicio: "",
  dataFim: "",
  veiculoId: "",
  placa: "",
};

const numero = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
});

const rotulosStatus: Record<string, string> = {
  DISPONIVEL: "Disponível",
  EM_VIAGEM: "Em viagem",
  EM_MANUTENCAO: "Em manutenção",
  INATIVO: "Inativo",
};

const estilosStatus: Record<string, string> = {
  DISPONIVEL: "border-emerald-200 bg-emerald-50 text-emerald-700",
  EM_VIAGEM: "border-blue-200 bg-blue-50 text-blue-700",
  EM_MANUTENCAO: "border-amber-200 bg-amber-50 text-amber-800",
  INATIVO: "border-slate-200 bg-slate-100 text-slate-600",
};

export function RelatoriosTela() {
  const [filtros, setFiltros] = useState<FiltrosFormulario>(filtrosVazios);
  const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosRelatorio>({});
  const [relatorio, setRelatorio] = useState<RelatorioOperacional | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;

    obterRelatorioOperacional(filtrosAplicados)
      .then((resultado) => {
        if (!ativo) return;
        setRelatorio(resultado);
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
  }, [filtrosAplicados]);

  function aplicarFiltros(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (filtros.dataInicio && filtros.dataFim && filtros.dataFim < filtros.dataInicio) {
      setErro("A data final deve ser igual ou posterior à data inicial.");
      return;
    }

    const veiculoId = filtros.veiculoId.trim()
      ? Number(filtros.veiculoId)
      : undefined;

    if (veiculoId !== undefined && (!Number.isInteger(veiculoId) || veiculoId <= 0)) {
      setErro("O ID do veículo deve ser um número inteiro positivo.");
      return;
    }

    setErro(null);
    setCarregando(true);
    setFiltrosAplicados({
      dataInicio: filtros.dataInicio || undefined,
      dataFim: filtros.dataFim || undefined,
      veiculoId,
      placa: filtros.placa.trim() || undefined,
    });
  }

  function limparFiltros() {
    setCarregando(true);
    setFiltros(filtrosVazios);
    setErro(null);
    setFiltrosAplicados({});
  }

  function atualizar() {
    setCarregando(true);
    setErro(null);
    setFiltrosAplicados({ ...filtrosAplicados });
  }

  const resumo = relatorio?.resumo;
  const indicadores = [
    { rotulo: "Veículos", valor: resumo?.totalVeiculos },
    { rotulo: "Viagens", valor: resumo?.totalViagens },
    {
      rotulo: "Quilometragem percorrida",
      valor:
        resumo === undefined
          ? undefined
          : `${numero.format(resumo.quilometragemTotalPercorrida)} km`,
    },
    { rotulo: "Manutenções", valor: resumo?.totalManutencoes },
    { rotulo: "Ocorrências", valor: resumo?.totalOcorrencias },
  ];

  return (
    <>
      <PageHeader
        titulo="Relatórios"
        descricao="Quilometragem e quantidade de viagens por veículo e período."
        acoes={
          <Button variant="outline" onClick={atualizar} disabled={carregando}>
            <RefreshCw aria-hidden="true" />
            Atualizar
          </Button>
        }
      />

      <form
        onSubmit={aplicarFiltros}
        className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <label className="grid gap-2 text-sm font-medium">
          Data inicial
          <Input
            type="date"
            value={filtros.dataInicio}
            onChange={(evento) =>
              setFiltros({ ...filtros, dataInicio: evento.target.value })
            }
          />
        </label>

        <label className="grid gap-2 text-sm font-medium">
          Data final
          <Input
            type="date"
            value={filtros.dataFim}
            onChange={(evento) =>
              setFiltros({ ...filtros, dataFim: evento.target.value })
            }
          />
        </label>

        <label className="grid gap-2 text-sm font-medium">
          ID do veículo
          <Input
            type="number"
            min="1"
            step="1"
            placeholder="Ex.: 1"
            value={filtros.veiculoId}
            onChange={(evento) =>
              setFiltros({ ...filtros, veiculoId: evento.target.value })
            }
          />
        </label>

        <label className="grid gap-2 text-sm font-medium">
          Placa
          <Input
            type="text"
            placeholder="Ex.: ABC1D23"
            value={filtros.placa}
            onChange={(evento) =>
              setFiltros({ ...filtros, placa: evento.target.value })
            }
          />
        </label>

        <div className="flex items-end gap-2">
          <Button type="submit" disabled={carregando}>
            <Search aria-hidden="true" />
            Filtrar
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={limparFiltros}
            disabled={carregando}
          >
            Limpar
          </Button>
        </div>
      </form>

      {erro ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-card px-6 py-4 text-sm text-destructive"
        >
          {erro}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {indicadores.map((item) => (
          <div key={item.rotulo} className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {item.rotulo}
            </p>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {carregando || erro ? "–" : (item.valor ?? 0)}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        {erro ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">
              Não foi possível carregar o relatório
            </p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando relatório...
          </p>
        ) : !relatorio || relatorio.porVeiculo.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="font-medium text-foreground">
              Nenhum veículo encontrado para esses filtros
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Altere o período ou remova os filtros para tentar novamente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Veículo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Odômetro</TableHead>
                  <TableHead>Viagens</TableHead>
                  <TableHead>Km percorridos</TableHead>
                  <TableHead>Manutenções</TableHead>
                  <TableHead className="pr-4">Ocorrências</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {relatorio.porVeiculo.map((veiculo) => (
                  <TableRow key={veiculo.veiculoId}>
                    <TableCell className="pl-4">
                      <p className="font-semibold">{veiculo.placa}</p>
                      <p className="text-xs text-muted-foreground">
                        {veiculo.marca} {veiculo.modelo} · {veiculo.ano}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={estilosStatus[veiculo.status] ?? ""}
                      >
                        {rotulosStatus[veiculo.status] ?? veiculo.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{numero.format(veiculo.odometroAtual)} km</TableCell>
                    <TableCell>
                      <p>{veiculo.totalViagens} no total</p>
                      <p className="text-xs text-muted-foreground">
                        {veiculo.viagensConcluidas} concluídas ·{" "}
                        {veiculo.viagensEmAndamento} em andamento
                      </p>
                    </TableCell>
                    <TableCell>
                      {numero.format(veiculo.quilometragemPercorrida)} km
                    </TableCell>
                    <TableCell>
                      <p>{veiculo.manutencoes.total} no total</p>
                      <p className="text-xs text-muted-foreground">
                        {veiculo.manutencoes.preventivas} preventivas ·{" "}
                        {veiculo.manutencoes.corretivas} corretivas
                      </p>
                    </TableCell>
                    <TableCell className="pr-4">
                      {veiculo.totalOcorrencias}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </>
  );
}