package com.example.app.screens.ocorrencias

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import com.example.app.data.remote.ApiClient
import com.example.app.data.remote.NovaOcorrenciaBody
import com.example.app.data.remote.chamarApi
import kotlinx.coroutines.launch
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.app.R
import com.example.app.data.model.Ocorrencia
import com.example.app.data.model.StatusViagem
import com.example.app.data.model.Viagem
import com.example.app.screens.viagens.Containers
import com.example.app.screens.viagens.viagensExemplo
import com.example.app.ui.theme.AppTheme

private val opcoesOcorrencia = listOf(
    "Acidente",
    "Sem Combustível",
    "Problema mecânico",
    "Roubo / Furto",
    "Problema elétrico",
    "Blitz / Multa",
    "Pneu Furado",
    "Estrada Bloqueada",
    "Outro"
)

// ---------------------------------------------------------------- TELA

@Composable
fun OcorrenciasScreen() {
    val scope = rememberCoroutineScope()
    var carregando by remember { mutableStateOf(true) }
    var erro by remember { mutableStateOf<String?>(null) }
    var viagemAtual by remember { mutableStateOf<Viagem?>(null) }
    var ocorrencias by remember { mutableStateOf(emptyList<Ocorrencia>()) }
    var mostrarFormulario by remember { mutableStateOf(false) }
    var enviando by remember { mutableStateOf(false) }
    var erroEnvio by remember { mutableStateOf<String?>(null) }

    // A viagem atual é a do motorista que está EM_ANDAMENTO; depois buscamos as ocorrências dela
    suspend fun carregar() {
        carregando = true
        erro = chamarApi({ ApiClient.api.listarViagens() }) { lista ->
            viagemAtual = lista.firstOrNull { it.status == StatusViagem.EM_ANDAMENTO }
        }
        val viagem = viagemAtual
        if (erro == null && viagem != null) {
            erro = chamarApi({ ApiClient.api.listarOcorrencias(viagem.id) }) { ocorrencias = it }
        } else if (viagem == null) {
            ocorrencias = emptyList()
        }
        carregando = false
    }

    LaunchedEffect(Unit) { carregar() }

    ConteudoOcorrencias(
        viagem = viagemAtual,
        ocorrencias = ocorrencias,
        carregando = carregando,
        erro = erro,
        onAtualizar = { if (!carregando) scope.launch { carregar() } },
        onNovaOcorrencia = { erroEnvio = null; mostrarFormulario = true }
    )

    // O pop-up só existe na tela enquanto mostrarFormulario for true
    val viagem = viagemAtual
    if (mostrarFormulario && viagem != null) {
        Dialog(
            onDismissRequest = { if (!enviando) mostrarFormulario = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = MaterialTheme.colorScheme.background,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
            ) {
                FormularioOcorrencia(
                    enviando = enviando,
                    erroEnvio = erroEnvio,
                    onEnviar = { tipo, descricao ->
                        if (!enviando) {
                            enviando = true
                            erroEnvio = null
                            scope.launch {
                                // POST /viagens/{id}/ocorrencias
                                erroEnvio = chamarApi({
                                    ApiClient.api.registrarOcorrencia(
                                        viagem.id,
                                        NovaOcorrenciaBody(tipo, descricao)
                                    )
                                }) { nova ->
                                    ocorrencias = listOf(nova) + ocorrencias   // a mais recente fica no topo
                                    mostrarFormulario = false
                                }
                                enviando = false
                            }
                        }
                    }
                )
            }
        }
    }
}

@Composable
fun ConteudoOcorrencias(
    viagem: Viagem?,
    ocorrencias: List<Ocorrencia>,
    carregando: Boolean = false,
    erro: String? = null,
    onAtualizar: () -> Unit = {},
    onNovaOcorrencia: () -> Unit = {}
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .statusBarsPadding()
            .padding(vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        Row(
            modifier = Modifier.width(335.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Ocorrências", fontSize = 34.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            TextButton(onClick = onAtualizar) { Text("Atualizar", color = Color.Black) }
        }

        when {
            carregando -> CircularProgressIndicator(color = Color.Black)
            erro != null -> Text(
                erro,
                color = MaterialTheme.colorScheme.error,
                fontSize = 14.sp,
                modifier = Modifier.width(335.dp)
            )
            viagem == null -> Text("Nenhuma viagem em andamento.", fontSize = 14.sp)
            else -> OcorrenciaField(
                viagem = viagem,
                ocorrencias = ocorrencias,
                onNovaOcorrencia = onNovaOcorrencia
            )
        }
    }
}

@Preview(showBackground = true, widthDp = 393, heightDp = 852)
@Composable
fun OcorrenciasScreenPreview() {
    AppTheme {
        ConteudoOcorrencias(
            viagem = viagensExemplo().firstOrNull { it.status == StatusViagem.EM_ANDAMENTO },
            ocorrencias = emptyList()
        )
    }
}

// ---------------------------------------------------------------- CARD

@Composable
fun OcorrenciaField(
    viagem: Viagem,
    ocorrencias: List<Ocorrencia>,
    onNovaOcorrencia: () -> Unit
) {
    Box(
        modifier = Modifier.background(MaterialTheme.colorScheme.background)
    ) {
        CampoOcorrencia(viagem, ocorrencias, onNovaOcorrencia)
    }
}

@Composable
fun CampoOcorrencia(
    viagem: Viagem,
    ocorrencias: List<Ocorrencia>,
    onNovaOcorrencia: () -> Unit
) {
    Column(
        modifier = Modifier
            .width(335.dp)
            .animateContentSize()
            .background(Color(0xFF7DDDC0), shape = RoundedCornerShape(15.dp))
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(15.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Containers(viagem.veiculo?.placa ?: "—", viagem.id)
            OcorrenciaButton(onClick = onNovaOcorrencia)
        }

        ocorrencias.forEach { ocorrencia ->
            ItemOcorrencia(ocorrencia)
        }
    }
}

@Composable
fun ItemOcorrencia(ocorrencia: Ocorrencia) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 40.dp)
            .background(
                Color.White,
                shape = RoundedCornerShape(
                    topStart = 15.dp,
                    topEnd = 5.dp,
                    bottomEnd = 15.dp,
                    bottomStart = 5.dp
                )
            )
            .padding(horizontal = 16.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = ocorrencia.tipo,
            fontSize = 14.sp,
            modifier = Modifier.weight(1f)
        )
        Spacer(Modifier.width(8.dp))
        Icon(
            painter = painterResource(id = R.drawable.ic_left_black),
            contentDescription = null,   // ícone decorativo
            modifier = Modifier.size(24.dp),
            tint = Color.Unspecified
        )
    }
}

@Composable
fun OcorrenciaButton(onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.height(42.dp).width(92.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.White,
            contentColor = Color.Black
        )
    ) {
        Icon(
            painter = painterResource(R.drawable.warning_ocorrencia),
            contentDescription = "Ocorrencia"
        )
    }
}

// ---------------------------------------------------------------- FORMULÁRIO

@Composable
fun FormularioOcorrencia(
    enviando: Boolean = false,
    erroEnvio: String? = null,
    onEnviar: (tipo: String, descricao: String) -> Unit
) {
    var descricao by remember { mutableStateOf("") }
    var selecionado by remember { mutableStateOf<String?>(null) }
    var tentouEnviar by remember { mutableStateOf(false) }

    val erroTipo = tentouEnviar && selecionado == null
    val erroDescricao = tentouEnviar && descricao.isBlank()

    Column(
        modifier = Modifier
            .verticalScroll(rememberScrollState())
            .padding(20.dp)
    ) {
        Text("Tipo de Ocorrência", fontSize = 18.sp, fontWeight = FontWeight.SemiBold)

        Spacer(Modifier.height(15.dp))

        GradeCamposMarcaveis(
            opcoes = opcoesOcorrencia,
            selecionado = selecionado,
            onToggleOpcao = { opcao ->
                selecionado = if (selecionado == opcao) null else opcao
            }
        )

        if (erroTipo) {
            Text(
                "Selecione um tipo.",
                color = MaterialTheme.colorScheme.error,
                fontSize = 12.sp
            )
        }

        Spacer(Modifier.height(20.dp))

        Text("Descrição", fontSize = 18.sp, fontWeight = FontWeight.SemiBold)

        Spacer(Modifier.height(10.dp))

        CampoDescricao(
            descricao = descricao,
            onDescricaoChange = { descricao = it },
            erro = if (erroDescricao) "Descreva o que aconteceu." else null
        )

        Spacer(Modifier.height(20.dp))

        erroEnvio?.let {
            Text(it, color = MaterialTheme.colorScheme.error, fontSize = 12.sp)
            Spacer(Modifier.height(10.dp))
        }

        FormsButton(enviando = enviando, onClick = {
            tentouEnviar = true
            val tipoEscolhido = selecionado
            if (tipoEscolhido != null && descricao.isNotBlank()) {
                onEnviar(tipoEscolhido, descricao.trim())
            }
        })
    }
}

@Preview(showBackground = true)
@Composable
fun FormularioOcorrenciaPreview() {
    AppTheme { FormularioOcorrencia(onEnviar = { _, _ -> }) }
}

@Composable
fun CampoDescricao(
    descricao: String,
    onDescricaoChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    erro: String? = null
) {
    OutlinedTextField(
        value = descricao,
        onValueChange = onDescricaoChange,
        label = { Text("Descrição", fontSize = 12.sp) },
        placeholder = { Text("Digite os detalhes aqui...", fontSize = 12.sp) },
        isError = erro != null,
        supportingText = { if (erro != null) Text(erro) },
        minLines = 2,
        maxLines = 6,
        modifier = modifier.fillMaxWidth()
    )
}

@Composable
fun CampoMarcavel(
    titulo: String,
    marcado: Boolean,
    onMarcadoChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .toggleable(
                value = marcado,
                onValueChange = onMarcadoChange,
                role = Role.Checkbox
            )
            .padding(vertical = 5.dp)
    ) {
        Checkbox(checked = marcado, onCheckedChange = null)
        Spacer(modifier = Modifier.width(4.dp))
        Text(
            text = titulo,
            style = MaterialTheme.typography.bodyLarge,
            fontSize = 10.sp
        )
    }
}

@Composable
fun GradeCamposMarcaveis(
    opcoes: List<String>,
    selecionado: String?,
    onToggleOpcao: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        verticalArrangement = Arrangement.spacedBy(4.dp),
        modifier = modifier.fillMaxWidth()
    ) {
        opcoes.chunked(2).forEach { parDeOpcoes ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                val primeira = parDeOpcoes[0]
                CampoMarcavel(
                    titulo = primeira,
                    marcado = primeira == selecionado,
                    onMarcadoChange = { onToggleOpcao(primeira) },
                    modifier = Modifier.weight(1f)
                )

                if (parDeOpcoes.size == 2) {
                    val segunda = parDeOpcoes[1]
                    CampoMarcavel(
                        titulo = segunda,
                        marcado = segunda == selecionado,
                        onMarcadoChange = { onToggleOpcao(segunda) },
                        modifier = Modifier.weight(1f)
                    )
                } else {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
fun FormsButton(enviando: Boolean = false, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        enabled = !enviando,
        modifier = Modifier.height(55.dp).fillMaxWidth(),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Black,
            contentColor = Color.White
        )
    ) {
        Text(if (enviando) "Enviando…" else "Enviar", fontSize = 16.sp, fontWeight = FontWeight.Bold)
    }
}