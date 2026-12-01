"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { InativarVeiculoDialog } from "@/components/veiculos/inativar-veiculo-dialog";
import { StatusVeiculoBadge } from "@/components/veiculos/status-veiculo-badge";
import { VeiculoFormDialog } from "@/components/veiculos/veiculo-form-dialog";
import { mensagemDeErro } from "@/lib/api";
import { listarVeiculos, type Veiculo } from "@/lib/veiculos";

const formatoKm = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

// Estado do modal de cadastro/edição: fechado, novo ou editando um veículo.
type Formulario = { aberto: false } | { aberto: true; veiculo?: Veiculo; chave: number };

// Tela "Frota e Veículos" (RF-01): lista, cadastro, edição e inativação.
export function VeiculosTela() {
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({ aberto: false });
  const [paraInativar, setParaInativar] = useState<Veiculo | null>(null);

  // Cada vez que este número muda, a lista é buscada de novo na API.
  const [versao, setVersao] = useState(0);

  // Busca a lista ao abrir a página e a cada "Atualizar".
  useEffect(() => {
    let ativo = true; // ignora respostas que chegam depois de sair da página
    listarVeiculos()
      .then((lista) => {
        if (!ativo) return;
        setVeiculos(lista);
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
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  function abrirFormulario(veiculo?: Veiculo) {
    setFormulario({ aberto: true, veiculo, chave: Date.now() });
  }

  function aoSalvar(salvo: Veiculo) {
    setVeiculos((lista) => {
      const existe = lista.some((v) => v.id === salvo.id);
      return existe ? lista.map((v) => (v.id === salvo.id ? salvo : v)) : [...lista, salvo];
    });
    setFormulario({ aberto: false });
  }

  function aoInativar(id: number) {
    setVeiculos((lista) => lista.filter((v) => v.id !== id));
    setParaInativar(null);
  }

  const indicadores = [
    { rotulo: "Total da frota", valor: veiculos.length },
    { rotulo: "Disponíveis", valor: veiculos.filter((v) => v.status === "DISPONIVEL").length },
    { rotulo: "Em viagem", valor: veiculos.filter((v) => v.status === "EM_VIAGEM").length },
    {
      rotulo: "Em manutenção",
      valor: veiculos.filter((v) => v.status === "EM_MANUTENCAO").length,
    },
  ];

  return (
    <>
      <PageHeader
        titulo="Frota e Veículos"
        descricao="Cadastro, edição e inativação dos veículos da frota (RF-01)."
        acoes={
          <>
            <Button variant="outline" onClick={atualizar} disabled={carregando}>
              <RefreshCw aria-hidden="true" />
              Atualizar
            </Button>
            <Button onClick={() => abrirFormulario()} disabled={carregando || erro !== null}>
              <Plus aria-hidden="true" />
              Novo veículo
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {indicadores.map((item) => (
          <div key={item.rotulo} className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {item.rotulo}
            </p>
            <p className="mt-2 text-3xl font-bold text-foreground">
              {carregando || erro ? "–" : item.valor}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        {erro ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Não foi possível carregar os veículos</p>
            <p className="max-w-md text-sm text-muted-foreground">{erro}</p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando veículos...
          </p>
        ) : veiculos.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Nenhum veículo cadastrado</p>
            <p className="text-sm text-muted-foreground">
              Cadastre o primeiro veículo da frota para começar.
            </p>
            <Button onClick={() => abrirFormulario()}>
              <Plus aria-hidden="true" />
              Novo veículo
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Veículo / placa</TableHead>
                <TableHead>Ano</TableHead>
                <TableHead className="text-right">Quilometragem</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {veiculos.map((veiculo) => (
                <TableRow key={veiculo.id}>
                  <TableCell className="pl-4">
                    <p className="font-semibold text-foreground">{veiculo.placa}</p>
                    <p className="text-xs text-muted-foreground">
                      {veiculo.marca} {veiculo.modelo}
                    </p>
                  </TableCell>
                  <TableCell>{veiculo.ano}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatoKm.format(veiculo.quilometragem)} km
                  </TableCell>
                  <TableCell>
                    <StatusVeiculoBadge status={veiculo.status} />
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirFormulario(veiculo)}
                        aria-label={`Editar ${veiculo.placa}`}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setParaInativar(veiculo)}
                        aria-label={`Inativar ${veiculo.placa}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {formulario.aberto ? (
        <VeiculoFormDialog
          key={formulario.chave}
          aberto
          veiculo={formulario.veiculo}
          onFechar={() => setFormulario({ aberto: false })}
          onSalvo={aoSalvar}
        />
      ) : null}

      <InativarVeiculoDialog
        key={paraInativar?.id ?? "nenhum"}
        veiculo={paraInativar}
        onFechar={() => setParaInativar(null)}
        onInativado={aoInativar}
      />
    </>
  );
}
