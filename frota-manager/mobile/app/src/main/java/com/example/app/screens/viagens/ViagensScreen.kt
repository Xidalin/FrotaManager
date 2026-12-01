package com.example.app.screens.viagens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.app.data.model.StatusViagem
import com.example.app.data.model.Veiculo
import com.example.app.data.model.Viagem
import com.example.app.data.model.duracaoEstimadaMillis
import com.example.app.data.model.podeIniciar
import com.example.app.ui.formatarDuracao
import com.example.app.ui.rememberAgora
import java.nio.file.WatchEvent
import java.time.Instant

@Composable
fun Containers(placa: String, id: String){

        Column(

        ){
            Text(placa, fontSize = 25.sp)
            Text("#${id.take(8)}", fontSize = 10.sp)
        }

}

@Composable
fun CampoExpansivel(viagem: Viagem) {
    var expandido by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .width(335.dp)
            .clickable { expandido = !expandido }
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
            Text(text = if (expandido) "▲" else "▼", modifier = Modifier.padding(start = 8.dp))
        }

        AnimatedVisibility(visible = expandido) {
            ViagensInfo(viagem)
        }
    }
}

@Composable
fun ViagensInfo(viagem: Viagem) {
    val agora = rememberAgora()

    val textoStatus = when {
        viagem.status == StatusViagem.EM_ANDAMENTO -> "Em andamento"
        viagem.status == StatusViagem.CONCLUIDA -> "Concluída"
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

        ViagemButton { }   // o botão fica para o Passo 3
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
fun ViagemButton(onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.height(55.dp).width(170.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Black,
            contentColor = Color.White
        )
    ) {
        Text("Iniciar Corrida", fontSize = 16.sp, fontWeight = FontWeight.Bold)
    }
}

@Preview(showBackground = true)
@Composable
fun CampoExpansivelPreview() {
    val saida = Instant.now().plusSeconds(60)
    val viagemTeste = Viagem(
        id = "3f2a9c1e-0000-0000-0000-000000000000",
        origem = "São Paulo",
        destino = "Minas Gerais",
        dataSaida = saida.toString(),
        previsaoChegada = saida.plusSeconds(150 * 60).toString(),
        status = StatusViagem.AGENDADA,
        veiculo = Veiculo(1, "GHK-4910", "Actros", "Mercedes-Benz")
    )
    CampoExpansivel(viagemTeste)
}

