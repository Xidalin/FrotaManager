import { chamarApi } from "@/lib/api";

export type Ocorrencia = {
  id: string;
  viagemId: string;
  tipo: string;
  descricao: string;
  ativo: boolean;
  criadoEm: string;
  viagem: {
    id: string;
    origem: string;
    destino: string;
    status: string;
    dataSaida: string;
    veiculo: {
      id: number;
      placa: string;
      marca: string;
      modelo: string;
    };
    motorista: {
      id: string;
      funcionario: {
        nome: string;
        cpf: string;
      };
    };
  };
};

export function listarOcorrencias() {
  return chamarApi<Ocorrencia[]>("/ocorrencias");
}