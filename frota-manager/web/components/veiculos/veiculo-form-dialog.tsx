"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mensagemDeErro } from "@/lib/api";
import {
  cadastrarVeiculo,
  editarVeiculo,
  type DadosVeiculo,
  type Veiculo,
} from "@/lib/veiculos";

type Props = {
  aberto: boolean;
  /** Veículo em edição; ausente = cadastro de um novo. */
  veiculo?: Veiculo;
  onFechar: () => void;
  onSalvo: (veiculo: Veiculo) => void;
};

// Modal de cadastro e edição de veículo (RF-01).
// Os valores iniciais vêm do veículo; o componente pai recria o modal (key) a cada abertura.
export function VeiculoFormDialog({ aberto, veiculo, onFechar, onSalvo }: Props) {
  const editando = veiculo !== undefined;

  const [placa, setPlaca] = useState(veiculo?.placa ?? "");
  const [marca, setMarca] = useState(veiculo?.marca ?? "");
  const [modelo, setModelo] = useState(veiculo?.modelo ?? "");
  const [ano, setAno] = useState(veiculo ? String(veiculo.ano) : "");
  const [quilometragem, setQuilometragem] = useState(
    veiculo ? String(veiculo.quilometragem) : "",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    const dados: DadosVeiculo = {
      placa: placa.trim().toUpperCase(),
      marca: marca.trim(),
      modelo: modelo.trim(),
      ano: Number(ano),
      quilometragem: Number(quilometragem.replace(",", ".")),
    };

    // Conferências básicas na tela; a decisão final é sempre da API.
    if (!dados.placa || !dados.marca || !dados.modelo || !ano || !quilometragem) {
      setErro("Preencha todos os campos.");
      return;
    }
    // Mesmo formato aceito pela API: ABC1234, ABC-1234 ou Mercosul ABC1D23.
    if (!/^[A-Z]{3}-?\d[A-Z0-9]\d{2}$/.test(dados.placa)) {
      setErro("Placa inválida. Use o formato ABC1234 ou ABC1D23.");
      return;
    }
    if (!Number.isInteger(dados.ano) || dados.ano < 1000 || dados.ano > 9999) {
      setErro("Informe o ano com quatro dígitos.");
      return;
    }
    if (!Number.isFinite(dados.quilometragem) || dados.quilometragem < 0) {
      setErro("Quilometragem inválida.");
      return;
    }

    setSalvando(true);
    try {
      const salvo = editando
        ? await editarVeiculo(veiculo.id, dados)
        : await cadastrarVeiculo(dados);
      onSalvo(salvo);
    } catch (e) {
      // Ex.: 409 "Placa já cadastrada." ou 422 "A quilometragem não pode diminuir."
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar veículo" : "Novo veículo"}</DialogTitle>
            <DialogDescription>
              {editando
                ? "Altere os dados do veículo. A quilometragem não pode ser menor que a atual (RN-03)."
                : "Cadastre um veículo da frota. A placa não pode estar repetida (RF-01)."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="placa">Placa *</Label>
              <Input
                id="placa"
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                placeholder="ABC1D23"
                maxLength={8}
                autoComplete="off"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ano">Ano *</Label>
              <Input
                id="ano"
                inputMode="numeric"
                value={ano}
                onChange={(e) => setAno(e.target.value.replace(/\D/g, ""))}
                placeholder="2020"
                maxLength={4}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="marca">Marca *</Label>
              <Input
                id="marca"
                value={marca}
                onChange={(e) => setMarca(e.target.value)}
                placeholder="Fiat"
                maxLength={100}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="modelo">Modelo *</Label>
              <Input
                id="modelo"
                value={modelo}
                onChange={(e) => setModelo(e.target.value)}
                placeholder="Strada 1.4"
                maxLength={100}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="quilometragem">Quilometragem (km) *</Label>
              <Input
                id="quilometragem"
                inputMode="decimal"
                value={quilometragem}
                onChange={(e) => setQuilometragem(e.target.value)}
                placeholder="12000"
              />
            </div>
          </div>

          {erro ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {erro}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
