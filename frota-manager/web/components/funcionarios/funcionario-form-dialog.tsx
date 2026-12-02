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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mensagemDeErro } from "@/lib/api";
import { rotuloRole, type Role } from "@/lib/auth";
import {
  cadastrarFuncionario,
  editarFuncionario,
  formatarCpf,
  type DadosFuncionario,
  type Funcionario,
} from "@/lib/funcionarios";

type Props = {
  /** Funcionário em edição; ausente = cadastro de um novo. */
  funcionario?: Funcionario;
  /** true quando o ADMIN está editando a si mesmo (não pode tirar o próprio perfil de ADMIN). */
  ehOProprioUsuario: boolean;
  onFechar: () => void;
  onSalvo: (funcionario: Funcionario) => void;
};

// Perfis que esta tela atribui. MOTORISTA é atribuído pela tela de Motoristas, junto com a CNH.
const perfisDaTela: Role[] = ["FUNCIONARIO", "ADMIN"];

/** "AAAA-MM-DD" a partir da data ISO guardada pela API (que é meia-noite UTC). */
function dataParaCampo(iso: string) {
  return iso.slice(0, 10);
}

// Modal de cadastro e edição de funcionário (só ADMIN).
export function FuncionarioFormDialog({
  funcionario,
  ehOProprioUsuario,
  onFechar,
  onSalvo,
}: Props) {
  const editando = funcionario !== undefined;
  const ehMotorista = funcionario?.role === "MOTORISTA";

  const [nome, setNome] = useState(funcionario?.nome ?? "");
  const [cpf, setCpf] = useState(funcionario?.cpf ?? "");
  const [cargo, setCargo] = useState(funcionario?.cargo ?? "");
  const [email, setEmail] = useState(funcionario?.email ?? "");
  const [inicioContrato, setInicioContrato] = useState(
    funcionario ? dataParaCampo(funcionario.inicioContrato) : "",
  );
  const [role, setRole] = useState<Role>(funcionario?.role ?? "FUNCIONARIO");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  // O perfil não muda aqui quando a pessoa é motorista (vínculo com a CNH) ou é o próprio ADMIN.
  const perfilBloqueado = ehMotorista || ehOProprioUsuario;

  function conferir(): string | null {
    if (!nome.trim() || !cpf || !cargo.trim() || !inicioContrato) {
      return "Preencha nome, CPF, cargo e início do contrato.";
    }
    if (cpf.length !== 11) return "Informe o CPF com 11 dígitos.";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "E-mail inválido.";
    if (!editando && (senha.length < 6 || senha.length > 128)) {
      return "A senha inicial deve ter entre 6 e 128 caracteres.";
    }
    return null;
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    const problema = conferir();
    if (problema) {
      setErro(problema);
      return;
    }

    setSalvando(true);
    try {
      if (editando) {
        // Na edição, só manda o que mudou.
        const mudancas: Partial<DadosFuncionario> = {};
        if (nome.trim() !== funcionario.nome) mudancas.nome = nome.trim();
        if (cpf !== funcionario.cpf) mudancas.cpf = cpf;
        if (cargo.trim() !== funcionario.cargo) mudancas.cargo = cargo.trim();
        const novoEmail = email.trim() ? email.trim().toLowerCase() : null;
        if (novoEmail !== funcionario.email) mudancas.email = novoEmail;
        if (inicioContrato !== dataParaCampo(funcionario.inicioContrato)) {
          mudancas.inicioContrato = inicioContrato;
        }
        if (!perfilBloqueado && role !== funcionario.role) mudancas.role = role;
        if (Object.keys(mudancas).length === 0) {
          onFechar();
          return;
        }
        onSalvo(await editarFuncionario(funcionario.id, mudancas));
      } else {
        onSalvo(
          await cadastrarFuncionario({
            nome: nome.trim(),
            cpf,
            cargo: cargo.trim(),
            email: email.trim() ? email.trim().toLowerCase() : undefined,
            inicioContrato,
            senha,
            role,
          }),
        );
      }
    } catch (e) {
      // Ex.: 409 "CPF já cadastrado." ou "Não é possível remover a permissão do único administrador ativo."
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar funcionário" : "Novo funcionário"}</DialogTitle>
            <DialogDescription>
              {editando
                ? `CPF ${formatarCpf(funcionario.cpf)} · a senha é redefinida pelo botão próprio na lista.`
                : "A pessoa entra no sistema com o CPF (ou e-mail) e a senha inicial definida aqui."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="nome">Nome completo *</Label>
              <Input
                id="nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                maxLength={150}
                placeholder="Ana Paula Rodrigues"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cpf">CPF *</Label>
              <Input
                id="cpf"
                inputMode="numeric"
                value={cpf}
                onChange={(e) => setCpf(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="Somente números"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="inicio">Início do contrato *</Label>
              <Input
                id="inicio"
                type="date"
                value={inicioContrato}
                onChange={(e) => setInicioContrato(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cargo">Cargo *</Label>
              <Input
                id="cargo"
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                maxLength={80}
                placeholder="Auxiliar de Logística"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="perfil">Perfil de acesso *</Label>
              {ehMotorista ? (
                <Input id="perfil" value={rotuloRole.MOTORISTA} disabled />
              ) : (
                <Select
                  value={role}
                  onValueChange={(v) => setRole(v as Role)}
                  disabled={perfilBloqueado}
                >
                  <SelectTrigger id="perfil" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {perfisDaTela.map((r) => (
                      <SelectItem key={r} value={r}>
                        {rotuloRole[r]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
              {ehMotorista
                ? "Perfil de motorista é gerenciado na tela de Motoristas, junto com a CNH."
                : ehOProprioUsuario
                  ? "Você não pode remover o seu próprio perfil de administrador."
                  : "Administrador tem acesso total, inclusive a Relatórios e Funcionários. Para cadastrar um motorista, crie como funcionário e vincule a CNH na tela de Motoristas."}
            </p>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="email">E-mail (opcional)</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana.rodrigues@empresa.com"
              />
            </div>
            {!editando ? (
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="senha">Senha inicial *</Label>
                <Input
                  id="senha"
                  type="password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Mínimo de 6 caracteres"
                />
              </div>
            ) : null}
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
