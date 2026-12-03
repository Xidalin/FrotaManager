package com.example.app.screens.perfil

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import com.example.app.R
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.rememberCoroutineScope
import com.example.app.data.model.MotoristaPerfil
import com.example.app.data.model.Perfil
import com.example.app.data.remote.ApiClient
import com.example.app.data.remote.chamarApi
import kotlinx.coroutines.launch

@Composable
fun CampoInfo(
    rotulo: String,
    valor: String,
    onValorChange: (String) -> Unit,
    editavel: Boolean = true,
    erro: String? = null,
    modifier: Modifier = Modifier
) {
    val corFundoCampo =
        if (editavel) Color.Transparent else Color(0xFFE6E6E6)

    val corTexto =
        if (editavel) Color.Black else Color.DarkGray

    val corBorda =
        if (erro != null) Color.Red else Color.Black

    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = rotulo,
            fontSize = 10.sp,
            modifier = Modifier.width(90.dp)
        )

        Column(
            modifier = Modifier.weight(1f)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(30.dp)
                    .background(
                        corFundoCampo,
                        RoundedCornerShape(4.dp)
                    )
                    .border(
                        1.dp,
                        corBorda,
                        RoundedCornerShape(4.dp)
                    )
                    .padding(horizontal = 8.dp),
                contentAlignment = Alignment.CenterStart
            ) {
                BasicTextField(
                    value = valor,
                    onValueChange = {
                        if (editavel) onValorChange(it)
                    },
                    enabled = editavel,
                    singleLine = true,
                    textStyle = TextStyle(
                        fontSize = 10.sp,
                        color = corTexto
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            if (erro != null) {
                Text(
                    text = erro,
                    fontSize = 9.sp,
                    color = Color.Red,
                    modifier = Modifier.padding(top = 2.dp, start = 2.dp)
                )
            }
        }
    }
}

@Composable
fun CardInformacoesPessoais(
    perfil: Perfil,
    onSair: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(15.dp),
        color = Color(0xFFD9D9D9),
        tonalElevation = 2.dp,
        modifier = Modifier
            .fillMaxWidth()
            .padding(8.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text(
                text = "Informações Pessoais",
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold
            )

            // Os dados vêm de GET /auth/me. A API não permite que o motorista
            // altere os próprios dados; alterações são feitas pelo gestor no painel Web.
            CampoInfo(rotulo = "Email", valor = perfil.email ?: "—", onValorChange = {}, editavel = false)
            CampoInfo(rotulo = "CPF", valor = formatarCpf(perfil.cpf), onValorChange = {}, editavel = false)
            CampoInfo(rotulo = "CNH", valor = perfil.motorista?.cnh ?: "—", onValorChange = {}, editavel = false)
            CampoInfo(
                rotulo = "Categoria CNH",
                valor = perfil.motorista?.categoriaCnh ?: "—",
                onValorChange = {},
                editavel = false
            )

            Spacer(modifier = Modifier.height(6.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Spacer(modifier = Modifier.weight(1f))

                Button(
                    onClick = onSair,
                    modifier = Modifier
                        .width(53.dp)
                        .height(28.dp),
                    shape = RoundedCornerShape(5.dp),
                    contentPadding = PaddingValues(0.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.Black,
                        contentColor = Color.White
                    )
                ) {
                    Text("Sair", fontSize = 12.sp)
                }
            }
        }
    }
}

@Composable
fun PerfilHeader(
    nome: String,
    cargo: String
) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Foto de perfil: ícone de motorista (res/drawable/avatar_motorista.xml, Vecteezy.com)
        Image(
            painter = painterResource(id = R.drawable.avatar_motorista),
            contentDescription = "Foto de perfil do motorista",
            modifier = Modifier
                .size(110.dp)
                .clip(CircleShape)
                .background(Color.LightGray)
                .border(2.dp, Color.Black, CircleShape)
                .padding(4.dp)
        )

        Spacer(modifier = Modifier.height(10.dp))

        Text(
            text = nome,
            fontSize = 25.sp,
            fontWeight = FontWeight.Medium
        )

        Text(
            text = cargo,
            fontSize = 15.sp
        )
    }
}

@Composable
fun PerfilScreen(
    onSair: () -> Unit = {}
) {
    val scope = rememberCoroutineScope()
    var perfil by remember { mutableStateOf<Perfil?>(null) }
    var erro by remember { mutableStateOf<String?>(null) }

    suspend fun carregar() {
        erro = null
        erro = chamarApi({ ApiClient.api.perfil() }) { perfil = it }
    }

    LaunchedEffect(Unit) { carregar() }

    val atual = perfil
    when {
        atual != null -> ConteudoPerfil(atual, onSair)
        erro != null -> Column(
            modifier = Modifier.fillMaxSize().padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp, Alignment.CenterVertically)
        ) {
            Text(erro ?: "", color = MaterialTheme.colorScheme.error, fontSize = 14.sp)
            TextButton(onClick = { scope.launch { carregar() } }) {
                Text("Tentar novamente", color = Color.Black)
            }
            TextButton(onClick = onSair) { Text("Sair", color = Color.Black) }
        }
        else -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(color = Color.Black)
        }
    }
}

@Composable
fun ConteudoPerfil(perfil: Perfil, onSair: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .statusBarsPadding()
            .padding(vertical = 24.dp, horizontal = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        PerfilHeader(
            nome = perfil.nome,
            cargo = perfil.cargo
        )

        Spacer(modifier = Modifier.height(20.dp))

        CardInformacoesPessoais(
            perfil = perfil,
            onSair = onSair
        )
    }
}

fun formatarCpf(cpf: String): String =
    if (cpf.length == 11 && cpf.all { it.isDigit() })
        "${cpf.substring(0, 3)}.${cpf.substring(3, 6)}.${cpf.substring(6, 9)}-${cpf.substring(9)}"
    else cpf

@Preview(showBackground = true)
@Composable
fun PerfilScreenPreview() {
    ConteudoPerfil(perfil = perfilExemplo, onSair = {})
}

// Usado apenas no Preview do Android Studio
private val perfilExemplo = Perfil(
    id = "00000000-0000-0000-0000-000000000000",
    nome = "Francisco Neto",
    cpf = "12345678900",
    email = "francisconeto123@gmail.com",
    cargo = "Motorista",
    role = "MOTORISTA",
    motorista = MotoristaPerfil(
        id = "00000000-0000-0000-0000-000000000001",
        cnh = "01234567890",
        categoriaCnh = "D",
        status = "ATIVO"
    )
)
