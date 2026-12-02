import { FuncionariosTela } from "@/components/funcionarios/funcionarios-tela";

// Funcionários, exclusivo do ADMIN. O AppShell mostra "acesso restrito" para os outros perfis,
// e a API responde 403 para cadastro, edição e inativação feitos por quem não é ADMIN.
export default function FuncionariosPage() {
  return <FuncionariosTela />;
}
