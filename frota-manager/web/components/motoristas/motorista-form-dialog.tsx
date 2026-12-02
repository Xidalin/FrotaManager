"use client";

import { useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth/auth-provider";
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
import { cadastrarFuncionario, formatarCpf, type Funcionario } from "@/lib/funcionarios";
import {
  cadastrarMotorista,
  categoriasCnh,
  editarMotorista,
  type Motorista,
} from "@/lib/motoristas";

const NOVO = "novo";

type Props = {
  aberto: boolean;
  /** Motorista em edição; ausente = cadastro de um novo. */
  motorista?: Motorista;
  /** Funcionários ativos que ainda não são motoristas (para o cadastro). */
  funcionariosLivres: Funcionario[];
  onFechar: () => void;
  onSalvo: (motorista: Motorista) => void;
  /** Avisado quando um funcionário novo é criado, mesmo que o motorista falhe depois. */
  onFuncionarioCriado: (funcionario: Funcionario) => void;
};

// Modal de cadastro e edição de motorista (RF-01).
// Todo motorista é um funcionário: no cadastro, escolhe-se um funcionário existente
// ou cadastra-se um novo (POST /funcionarios) e, em seguida, o motorista (POST /motoristas).
export function MotoristaFormDialog({
  aberto,
  motorista,
  funcionariosLivres,
  onFechar,
  onSalvo,
  onFuncionarioCriado,
}: Props) {
  const editando = motorista !== undefined;
  // Só o ADMIN cadastra funcionário (a API responde 403 para os outros).
  // O FUNCIONARIO vincula a CNH a alguém que o administrador já cadastrou.
  const { usuario } = useAuth();
  const podeCadastrarFuncionario = usuario?.role === "ADMIN";

  const [funcionarioId, setFuncionarioId] = useState<string>(
    podeCadastrarFuncionario ? NOVO : (funcionariosLivres[0]?.id ?? ""),
  );
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [inicioContrato, setInicioContrato] = useState("");
  const [senha, setSenha] = useState("");
  const [cnh, setCnh] = useState(motorista?.cnh ?? "");
  const [categoria, setCategoria] = useState(motorista?.categoriaCnh ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const novoFuncionario = !editando && podeCadastrarFuncionario && funcionarioId === NOVO;
  const escolhido = funcionariosLivres.find((f) => f.id === funcionarioId);

  function conferir(): string | null {
    if (novoFuncionario) {
      if (!nome.trim() || !cpf || !inicioContrato) return "Preencha nome, CPF e início do contrato.";
      if (cpf.length !== 11) return "Informe o CPF com 11 dígitos.";
      if (senha.length < 6 || senha.length > 128)
        return "A senha inicial deve ter entre 6 e 128 caracteres.";
    } else if (!editando && !funcionarioId) {
      return "Escolha o funcionário.";
    }
    if (!/^\d{11}$/.test(cnh)) return "Informe a CNH com 11 dígitos.";
    if (!categoria) return "Escolha a categoria da CNH.";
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
        onSalvo(await editarMotorista(motorista.id, { cnh, categoriaCnh: categoria }));
        return;
      }

      let idDoFuncionario = funcionarioId;
      if (novoFuncionario) {
        const criado = await cadastrarFuncionario({
          nome: nome.trim(),
          cpf,
          cargo: "Motorista",
          email: email.trim() || undefined,
          inicioContrato,
          senha,
          role: "MOTORISTA",
        });
        onFuncionarioCriado(criado);
        // Se o passo seguinte falhar, uma nova tentativa reaproveita este funcionário.
        idDoFuncionario = criado.id;
        setFuncionarioId(criado.id);
      }

      onSalvo(
        await cadastrarMotorista({ funcionarioId: idDoFuncionario, cnh, categoriaCnh: categoria }),
      );
    } catch (e) {
      // Ex.: 409 "CPF já cadastrado." ou "CNH já cadastrada."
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
            <DialogTitle>{editando ? "Editar motorista" : "Novo motorista"}</DialogTitle>
            <DialogDescription>
              {editando
                ? `${motorista.funcionario.nome} · CPF ${formatarCpf(motorista.funcionario.cpf)}`
                : "Vincule a habilitação a um funcionário. CPF e CNH não podem estar repetidos (RF-01)."}
            </DialogDescription>
          </DialogHeader>

          {!editando ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="funcionario">Funcionário *</Label>
              <Select value={funcionarioId} onValueChange={setFuncionarioId}>
                <SelectTrigger id="funcionario" className="w-full">
                  <SelectValue placeholder="Nenhum funcionário disponível" />
                </SelectTrigger>
                <SelectContent>
                  {podeCadastrarFuncionario ? (
                    <SelectItem value={NOVO}>+ Cadastrar novo funcionário</SelectItem>
                  ) : null}
                  {funcionariosLivres.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.nome} · {formatarCpf(f.cpf)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {escolhido?.role === "FUNCIONARIO" ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {escolhido.nome} tem acesso ao site como funcionário. Ao ser cadastrado como
                  motorista, passa a entrar só pelo aplicativo.
                </p>
              ) : null}
              {!podeCadastrarFuncionario ? (
                <p className="text-xs text-muted-foreground">
                  {funcionariosLivres.length === 0
                    ? "Não há funcionários disponíveis. Peça a um administrador para cadastrar a pessoa primeiro."
                    : "Só aparecem funcionários já cadastrados por um administrador."}
                </p>
              ) : null}
            </div>
          ) : null}

          {novoFuncionario ? (
            <div className="grid gap-4 rounded-lg border bg-muted/40 p-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="nome">Nome completo *</Label>
                <Input
                  id="nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  maxLength={150}
                  placeholder="Maria da Silva"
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
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="email">E-mail (opcional)</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maria@empresa.com"
                />
              </div>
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
                <p className="text-xs text-muted-foreground">
                  O motorista usa o CPF e esta senha para entrar no aplicativo.
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cnh">Número da CNH *</Label>
              <Input
                id="cnh"
                inputMode="numeric"
                value={cnh}
                onChange={(e) => setCnh(e.target.value.replace(/\D/g, "").slice(0, 11))}
                placeholder="11 dígitos"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="categoria">Categoria *</Label>
              <Select value={categoria} onValueChange={setCategoria}>
                <SelectTrigger id="categoria" className="w-full">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {categoriasCnh.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
