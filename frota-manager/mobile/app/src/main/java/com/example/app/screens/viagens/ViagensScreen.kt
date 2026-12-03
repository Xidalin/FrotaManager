package com.example.app.screens.viagens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import com.example.app.data.remote.ApiClient
import com.example.app.data.remote.ConcluirViagemBody
import com.example.app.data.remote.IniciarViagemBody
import com.example.app.data.remote.chamarApi
import kotlinx.coroutines.launch
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.app.data.model.StatusViagem
import com.example.app.data.model.Veiculo
import com.example.app.data.model.Viagem
import com.example.app.data.model.duracaoEstimadaMillis
import com.example.app.data.model.podeConcluir
import com.example.app.data.model.podeIniciar
import com.example.app.screens.ocorrencias.OcorrenciaButton
import com.example.app.ui.formatarDataHora
import com.example.app.ui.formatarDuracao
import com.example.app.ui.rememberAgora
import com.example.app.ui.theme.AppTheme
import java.time.Instant
import java.util.UUID

private enum class AcaoOdometro { INICIAR, CONCLUIR }

@Composable
fun Containers(placa: String, id: String){

        Column(

        ){
            Text(placa, fontSize = 25.sp)
            Text("#${id.take(8)}", fontSize = 10.sp)

        }

}

@Composable
fun CampoExpansivel(
    viagem: Viagem,
    onIniciar: (Double) -> Unit,
    onConcluir: (Double) -> Unit
) {
    var expandido by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .width(335.dp)
            .clip(RoundedCornerShape(15.dp))
            .background(Color.LightGray)
            .padding(20.dp)
            .animateContentSize(),
        verticalArrangement = Arrangement.spacedBy(15.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Containers(viagem.veiculo?.placa ?: "—", viagem.id)

            // ADICIONADO AQUI: O clickable fica apenas no texto/botão da setinha
            Text(
                text = if (expandido) "▲" else "▼",
                modifier = Modifier
                    .clickable { expandido = !expandido }
                    .padding(8.dp) // Adiciona um padding extra para facilitar o clique do dedo
            )
        }

        AnimatedVisibility(visible = expandido) {
            ViagensInfo(viagem, onIniciar, onConcluir)
        }
    }
}

@Composable
fun ViagensInfo(
    viagem: Viagem,
    onIniciar: (Double) -> Unit,       // agora recebe o odômetro
    onConcluir: (Double) -> Unit
) {
    val agora = rememberAgora()
    var acaoPendente by remember { mutableStateOf<AcaoOdometro?>(null) }

    val textoStatus = when {
        viagem.status == StatusViagem.CONCLUIDA ->
            viagem.chegadaReal?.let { formatarDataHora(it) } ?: "Concluída"   // <- novo
        viagem.status == StatusViagem.EM_ANDAMENTO -> "Em andamento"
        viagem.status == StatusViagem.CANCELADA -> "Cancelada"
        podeIniciar(viagem, agora) -> "Pronta para sair"
        else -> {
            val faltam = Instant.parse(viagem.dataSaida).toEpochMilli() - agora
            "Saída em ${formatarDuracao(faltam)}"
        }
    }

    Column(
        verticalArrangement = Arrangement.spacedBy(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            Info(prefixo = "De:", info = viagem.origem, size = 146)
            Info(prefixo = "Status:", info = textoStatus, size = 116)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            Info(prefixo = "Para:", info = viagem.destino, size = 146)
            Info(
                prefixo = "Tempo Estimado",
                info = formatarDuracao(duracaoEstimadaMillis(viagem)),
                size = 116
            )
        }

        if (viagem.status != StatusViagem.CONCLUIDA) {
            ViagemButton(
                viagem = viagem,
                agora = agora,
                onIniciar = { acaoPendente = AcaoOdometro.INICIAR },
                onConcluir = { acaoPendente = AcaoOdometro.CONCLUIR }
            )
        }

        acaoPendente?.let { acao ->
            val iniciando = acao == AcaoOdometro.INICIAR
            DialogOdometro(
                titulo = if (iniciando) "Iniciar corrida" else "Concluir corrida",
                rotulo = if (iniciando) "Odômetro atual (km)" else "Odômetro final (km)",
                minimo = if (iniciando) viagem.veiculo?.odometroAtual else viagem.odometroSaida ?: viagem.veiculo?.odometroAtual,
                onConfirmar = { odometro ->
                    acaoPendente = null
                    if (iniciando) onIniciar(odometro) else onConcluir(odometro)
                },
                onCancelar = { acaoPendente = null }
            )
        }
    }
}

@Composable
fun Info(
    prefixo: String,
    info: String,
    size: Int
){
    Column() {
        Text(prefixo,
            modifier = Modifier
                .width(size.dp)
            ,fontSize = 10.sp)
        Text(info,
            modifier = Modifier
                .width(size.dp)
            ,fontSize = 14.sp)
    }
}


@Composable
fun ViagemButton(
    viagem: Viagem,
    agora: Long,
    onIniciar: () -> Unit,
    onConcluir: () -> Unit
) {
    val texto = when (viagem.status) {
        StatusViagem.AGENDADA -> "Iniciar Corrida"
        StatusViagem.EM_ANDAMENTO ->
            if (podeConcluir(viagem, agora)) "Concluir Corrida" else "Em andamento"
        StatusViagem.CONCLUIDA -> "Concluída"
        StatusViagem.CANCELADA -> "Cancelada"
    }

    // Só um dos dois pode ser verdadeiro: um exige AGENDADA, o outro EM_ANDAMENTO
    val ativo = podeIniciar(viagem, agora) || podeConcluir(viagem, agora)

    Button(
        onClick = {
            if (viagem.status == StatusViagem.AGENDADA) onIniciar() else onConcluir()
        },
        enabled = ativo,
        modifier = Modifier.height(55.dp).width(170.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Black,
            contentColor = Color.White,
            disabledContainerColor = Color.Gray,
            disabledContentColor = Color.White
        )
    ) {
        Text(texto, fontSize = 16.sp, fontWeight = FontWeight.Bold, maxLines = 1)
    }
}

@Composable
fun SecaoViagens(
    titulo: String,
    viagens: List<Viagem>,
    onIniciar: (Viagem, Double) -> Unit = { _, _ -> },
    onConcluir: (Viagem, Double) -> Unit = { _, _ -> },
    limiteInicial: Int = 2
) {
    var mostrarTodas by remember { mutableStateOf(false) }
    val visiveis = if (mostrarTodas) viagens else viagens.take(limiteInicial)

    Column(
        modifier = Modifier
            .width(335.dp)
            .animateContentSize(),
        verticalArrangement = Arrangement.spacedBy(15.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(titulo, fontSize = 16.sp)

            // O botão só aparece se houver mais viagens do que o limite
            if (viagens.size > limiteInicial) {
                Text(
                    text = if (mostrarTodas) "Ver menos" else "Ver mais",
                    fontSize = 10.sp,
                    modifier = Modifier
                        .clickable { mostrarTodas = !mostrarTodas }
                        .padding(end = 20.dp)
                )
            }
        }

        if (viagens.isEmpty()) {
            Text("Nenhuma viagem por aqui.", fontSize = 12.sp)
        }

        visiveis.forEach { viagem ->
            key(viagem.id) {
                CampoExpansivel(
                    viagem = viagem,
                    onIniciar = { odometro -> onIniciar(viagem, odometro) },
                    onConcluir = { odometro -> onConcluir(viagem, odometro) }
                )
            }
        }
    }
}


@Preview(showBackground = true)
@Composable
fun CampoExpansivelPreview() {
    var viagem by remember {
        val saida = Instant.now().plusSeconds(20)
        mutableStateOf(
            Viagem(
                id = "3f2a9c1e-0000-0000-0000-000000000000",
                origem = "São Paulo",
                destino = "Minas Gerais",
                dataSaida = saida.toString(),
                previsaoChegada = saida.plusSeconds(180).toString(),
                status = StatusViagem.AGENDADA,
                veiculo = Veiculo(1, "GHK-4910", "Actros", "Mercedes-Benz")
            )
        )
    }

    CampoExpansivel(
        viagem = viagem,
        onIniciar = { viagem = viagem.copy(status = StatusViagem.EM_ANDAMENTO) },
        onConcluir = { viagem = viagem.copy(status = StatusViagem.CONCLUIDA) }
    )
}

@Composable
fun ViagensScreen() {
    val scope = rememberCoroutineScope()
    var viagens by remember { mutableStateOf<List<Viagem>?>(null) }
    var erro by remember { mutableStateOf<String?>(null) }
    var carregando by remember { mutableStateOf(false) }
    var enviando by remember { mutableStateOf(false) }

    // Busca na API as viagens do motorista logado (GET /viagens)
    suspend fun carregar() {
        carregando = true
        erro = chamarApi({ ApiClient.api.listarViagens() }) { viagens = it }
        carregando = false
    }

    // Executa uma ação (iniciar/concluir) e recarrega a lista com os dados do servidor
    fun executar(acao: suspend () -> Unit) {
        if (enviando) return
        enviando = true
        scope.launch {
            val falha = chamarApi({ acao() }) {}
            carregar()
            if (falha != null) erro = falha
            enviando = false
        }
    }

    LaunchedEffect(Unit) { carregar() }

    ConteudoViagens(
        viagens = viagens.orEmpty(),
        carregando = carregando && viagens == null,
        erro = erro,
        onAtualizar = { if (!carregando) scope.launch { carregar() } },
        onIniciar = { v, odometro ->
            executar { ApiClient.api.iniciarViagem(v.id, IniciarViagemBody(odometro)) }
        },
        onConcluir = { v, odometro ->
            executar { ApiClient.api.concluirViagem(v.id, ConcluirViagemBody(odometro)) }
        }
    )
}

@Composable
fun ConteudoViagens(
    viagens: List<Viagem>,
    carregando: Boolean = false,
    erro: String? = null,
    onAtualizar: () -> Unit = {},
    onIniciar: (Viagem, Double) -> Unit = { _, _ -> },
    onConcluir: (Viagem, Double) -> Unit = { _, _ -> }
) {
    // Próximas = agendadas ou em andamento, da mais cedo para a mais tarde
    val proximas = viagens
        .filter { it.status == StatusViagem.AGENDADA || it.status == StatusViagem.EM_ANDAMENTO }
        .sortedBy { Instant.parse(it.dataSaida) }

    // Concluídas = as mais recentes primeiro
    val concluidas = viagens
        .filter { it.status == StatusViagem.CONCLUIDA }
        .sortedByDescending { it.chegadaReal?.let { c -> Instant.parse(c) } ?: Instant.parse(it.dataSaida) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .statusBarsPadding()
            .padding(vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(30.dp)
    ) {
        Row(
            modifier = Modifier.width(335.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Viagens", fontSize = 40.sp, fontWeight = FontWeight.Bold)
            TextButton(onClick = onAtualizar) { Text("Atualizar", color = Color.Black) }
        }

        erro?.let {
            Text(
                it,
                color = MaterialTheme.colorScheme.error,
                fontSize = 14.sp,
                modifier = Modifier.width(335.dp)
            )
        }

        if (carregando) {
            CircularProgressIndicator(color = Color.Black)
        } else {
            SecaoViagens(
                titulo = "Próximas Viagens",
                viagens = proximas,
                onIniciar = onIniciar,
                onConcluir = onConcluir
            )

            SecaoViagens(
                titulo = "Viagens Concluídas",
                viagens = concluidas
            )
        }
    }
}

private fun viagemExemplo(
    placa: String,
    origem: String,
    destino: String,
    saida: Instant,
    duracaoMin: Long,
    status: StatusViagem
): Viagem {
    val chegada = saida.plusSeconds(duracaoMin * 60)
    return Viagem(
        id = UUID.randomUUID().toString(),
        origem = origem,
        destino = destino,
        dataSaida = saida.toString(),
        previsaoChegada = chegada.toString(),
        chegadaReal = if (status == StatusViagem.CONCLUIDA) chegada.toString() else null,
        status = status,
        veiculo = Veiculo(1, placa, "Actros", "Mercedes-Benz")
    )
}

fun viagensExemplo(): List<Viagem> {
    val agora = Instant.now()
    val hora = 3600L
    val dia = 86400L
    return listOf(
        // próximas
        viagemExemplo("GHK-4910", "São Paulo", "Minas Gerais", agora.plusSeconds(20), 3, StatusViagem.AGENDADA),
        viagemExemplo("ABC-1D23", "Palmas", "Goiânia", agora.minusSeconds(hora), 150, StatusViagem.EM_ANDAMENTO),
        viagemExemplo("XYZ-9K87", "Brasília", "Uberlândia", agora.plusSeconds(3 * hora), 120, StatusViagem.AGENDADA),
        // concluídas
        viagemExemplo("GHK-4910", "Goiânia", "Palmas", agora.minusSeconds(2 * dia), 150, StatusViagem.CONCLUIDA),
        viagemExemplo("ABC-1D23", "Palmas", "Araguaína", agora.minusSeconds(4 * dia), 200, StatusViagem.CONCLUIDA),
        viagemExemplo("XYZ-9K87", "Brasília", "Palmas", agora.minusSeconds(6 * dia), 600, StatusViagem.CONCLUIDA)
    )
}

@Preview(showBackground = true, widthDp = 393, heightDp = 852)
@Composable
fun ViagensScreenPreview() {
    AppTheme { ConteudoViagens(viagens = viagensExemplo()) }
}

