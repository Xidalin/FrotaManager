package com.example.app

import com.example.app.data.model.Ocorrencia
import com.example.app.data.model.Perfil
import com.example.app.data.model.StatusViagem
import com.example.app.data.model.Viagem
import com.example.app.data.model.duracaoEstimadaMillis
import com.example.app.data.model.momentoLiberacao
import com.example.app.data.model.podeConcluir
import com.example.app.data.model.podeIniciar
import com.example.app.data.remote.Sessao
import com.example.app.data.remote.enderecoEhLocal
import com.example.app.data.remote.mensagemErro
import com.example.app.data.remote.normalizarApiUrl
import com.example.app.screens.perfil.formatarCpf
import com.example.app.screens.viagens.textoParaOdometro
import com.example.app.ui.formatarDuracao
import com.google.gson.Gson
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import retrofit2.HttpException
import retrofit2.Response
import java.io.IOException
import java.time.Instant

class FrotaMobileUnitTest {
    private val gson = Gson()

    @Test
    fun normalizarApiUrlGaranteUnicaBarraFinal() {
        assertEquals("https://api.onrender.com/", normalizarApiUrl("https://api.onrender.com"))
        assertEquals("https://api.onrender.com/", normalizarApiUrl("https://api.onrender.com/"))
        assertEquals("https://api.onrender.com/", normalizarApiUrl("  https://api.onrender.com///  "))
        assertEquals("http://10.0.2.2:3001/", normalizarApiUrl("http://10.0.2.2:3001"))
    }

    @Test
    fun enderecoEhLocalDetectaRedesLocaisVsProducao() {
        assertTrue(enderecoEhLocal("http://10.0.2.2:3001/"))
        assertTrue(enderecoEhLocal("http://127.0.0.1:3001/"))
        assertTrue(enderecoEhLocal("http://localhost:3001/"))
        assertTrue(enderecoEhLocal("http://192.168.1.50:3001/"))
        assertTrue(enderecoEhLocal("http://172.16.0.10:3001/"))
        assertFalse(enderecoEhLocal("https://frotamanager-api.onrender.com/"))
        assertFalse(enderecoEhLocal("https://api.frotamanager.com/"))
    }

    @Test
    fun mensagemErroTraduzHttpJsonRedeEGenerico() {
        val corpo422 = """{"erro":"O odômetro não pode diminuir."}"""
            .toResponseBody("application/json".toMediaType())
        val ex422 = HttpException(Response.error<Any>(422, corpo422))
        assertEquals("O odômetro não pode diminuir.", mensagemErro(ex422))

        val corpo401 = """{"erro":"Token expirado."}"""
            .toResponseBody("application/json".toMediaType())
        val ex401 = HttpException(Response.error<Any>(401, corpo401))
        assertEquals("Sua sessão expirou. Entre novamente.", mensagemErro(ex401))

        val corpoHtml502 = "<html>502 Bad Gateway</html>"
            .toResponseBody("text/html".toMediaType())
        val ex502 = HttpException(Response.error<Any>(502, corpoHtml502))
        assertEquals("O servidor respondeu com erro (502).", mensagemErro(ex502))

        val msgRede = mensagemErro(IOException("timeout"))
        assertTrue(msgRede.contains("Não foi possível conectar ao servidor"))

        assertEquals("Resposta inválida do servidor.", mensagemErro(IllegalStateException("boom")))
    }

    @Test
    fun desserializaViagemComDecimaisDoPrismaComoString() {
        val json = """
            {
              "id": "00000000-0000-4000-8000-000000000102",
              "origem": "Palmas - TO",
              "destino": "Porto Nacional - TO",
              "dataSaida": "2026-12-20T11:00:00.000Z",
              "previsaoChegada": "2026-12-20T13:00:00.000Z",
              "chegadaReal": null,
              "odometroSaida": "18300.5",
              "odometroChegada": null,
              "status": "EM_ANDAMENTO",
              "veiculo": {
                "id": 2,
                "placa": "DEF2E34",
                "marca": "Volkswagen",
                "modelo": "Saveiro Robust",
                "status": "EM_VIAGEM",
                "odometroAtual": "18300"
              }
            }
        """.trimIndent()

        val viagem = gson.fromJson(json, Viagem::class.java)
        assertEquals(StatusViagem.EM_ANDAMENTO, viagem.status)
        assertEquals(18300.5, viagem.odometroSaida!!, 0.001)
        assertNull(viagem.odometroChegada)
        assertNotNull(viagem.veiculo)
        assertEquals("DEF2E34", viagem.veiculo!!.placa)
        assertEquals(18300.0, viagem.veiculo!!.odometroAtual!!, 0.001)
        assertEquals(2 * 3600 * 1000L, duracaoEstimadaMillis(viagem))
    }

    @Test
    fun desserializaSessaoPerfilEOcorrenciaDaApi() {
        val sessaoJson = """
            {
              "token": "jwt-token-exemplo",
              "tipo": "Bearer",
              "expiraEm": 1796265600,
              "usuario": {
                "id": "u1",
                "nome": "Mariana Souza Lima",
                "cpf": "22233344455",
                "email": "mariana.lima@frotamanager.com",
                "cargo": "Motorista",
                "role": "MOTORISTA",
                "plataforma": "MOBILE",
                "motoristaId": "m1"
              }
            }
        """.trimIndent()
        val sessao = gson.fromJson(sessaoJson, Sessao::class.java)
        assertEquals("jwt-token-exemplo", sessao.token)
        assertEquals("MOTORISTA", sessao.usuario?.role)
        assertEquals("MOBILE", sessao.usuario?.plataforma)
        assertEquals("m1", sessao.usuario?.motoristaId)

        val perfilJson = """
            {
              "id": "u1",
              "nome": "Mariana Souza Lima",
              "cpf": "22233344455",
              "email": "mariana.lima@frotamanager.com",
              "cargo": "Motorista",
              "role": "MOTORISTA",
              "motorista": {
                "id": "m1",
                "cnh": "98765432109",
                "categoriaCnh": "B",
                "status": "ATIVO"
              }
            }
        """.trimIndent()
        val perfil = gson.fromJson(perfilJson, Perfil::class.java)
        assertEquals("Mariana Souza Lima", perfil.nome)
        assertEquals("98765432109", perfil.motorista?.cnh)
        assertEquals("B", perfil.motorista?.categoriaCnh)

        val ocorrenciaJson = """
            {
              "id": "oc1",
              "viagemId": "v1",
              "tipo": "Pneu Furado",
              "descricao": "Pneu traseiro furou no km 30",
              "criadoEm": "2026-12-03T10:00:00.000Z"
            }
        """.trimIndent()
        val ocorrencia = gson.fromJson(ocorrenciaJson, Ocorrencia::class.java)
        assertEquals("Pneu Furado", ocorrencia.tipo)
        assertEquals("Pneu traseiro furou no km 30", ocorrencia.descricao)
    }

    @Test
    fun regrasDeHorarioDeInicioEConclusaoDaViagem() {
        val saida = Instant.parse("2026-12-03T10:00:00Z")
        val chegada = Instant.parse("2026-12-03T12:00:00Z")
        val agendada = Viagem(
            id = "1",
            origem = "Palmas",
            destino = "Porto Nacional",
            dataSaida = saida.toString(),
            previsaoChegada = chegada.toString(),
            status = StatusViagem.AGENDADA
        )

        assertFalse(podeIniciar(agendada, saida.minusSeconds(1).toEpochMilli()))
        assertTrue(podeIniciar(agendada, saida.toEpochMilli()))

        val emAndamento = agendada.copy(status = StatusViagem.EM_ANDAMENTO)
        val liberacao = momentoLiberacao(emAndamento)
        assertFalse(podeConcluir(emAndamento, liberacao - 1L))
        assertTrue(podeConcluir(emAndamento, liberacao))
    }

    @Test
    fun validacaoDeOdometroCpfEDuracao() {
        assertEquals(18300.0, textoParaOdometro("18300")!!, 0.001)
        assertEquals(18300.75, textoParaOdometro("18300,75")!!, 0.001)
        assertNull(textoParaOdometro("-10"))
        assertNull(textoParaOdometro("18300.123"))
        assertNull(textoParaOdometro("abc"))

        assertEquals("222.333.444-55", formatarCpf("22233344455"))
        assertEquals("123", formatarCpf("123"))

        assertEquals("2h30min", formatarDuracao(150 * 60_000L))
        assertEquals("45min", formatarDuracao(45 * 60_000L))
        assertEquals("0min", formatarDuracao(-5_000L))
    }
}
