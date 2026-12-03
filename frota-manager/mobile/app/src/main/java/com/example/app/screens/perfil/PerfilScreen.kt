import android.util.Patterns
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
import androidx.compose.material3.AlertDialog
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

fun validarEmailPerfil(email: String): String? {
    val limpo = email.trim()
    return when {
        limpo.isEmpty() -> "Informe o e-mail"
        !Patterns.EMAIL_ADDRESS.matcher(limpo).matches() -> "E-mail inválido"
        else -> null
    }
}

fun validarTelefone(telefone: String): String? {
    val digitos = telefone.filter { it.isDigit() }
    return when {
        digitos.isEmpty() -> "Informe o celular"
        digitos.length !in 10..11 -> "Celular inválido (DDD + número)"
        digitos.length == 11 && digitos[2] != '9' -> "Celular deve começar com 9 após o DDD"
        else -> null
    }
}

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
    motorista: Motorista,
    onSalvar: (String, String) -> Unit,
    onSair: () -> Unit
) {
    var emEdicao by remember { mutableStateOf(false) }

    var emailRascunho by remember(motorista.email, emEdicao) {
        mutableStateOf(motorista.email)
    }

    var telefoneRascunho by remember(motorista.telefone, emEdicao) {
        mutableStateOf(motorista.telefone)
    }

    var erroEmail by remember { mutableStateOf<String?>(null) }
    var erroTelefone by remember { mutableStateOf<String?>(null) }
    var mostrarPopup by remember { mutableStateOf(false) }

    val emailExibido = if (emEdicao) emailRascunho else motorista.email
    val telefoneExibido = if (emEdicao) telefoneRascunho else motorista.telefone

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

            CampoInfo(
                rotulo = "Email",
                valor = emailExibido,
                onValorChange = {
                    emailRascunho = it
                    erroEmail = null
                },
                editavel = emEdicao,
                erro = erroEmail
            )

            CampoInfo(
                rotulo = "Telefone",
                valor = telefoneExibido,
                onValorChange = {
                    telefoneRascunho = it
                    erroTelefone = null
                },
                editavel = emEdicao,
                erro = erroTelefone
            )

            CampoInfo(
                rotulo = "CNH",
                valor = motorista.cnh,
                onValorChange = {},
                editavel = false
            )

            CampoInfo(
                rotulo = "CPF",
                valor = motorista.cpf,
                onValorChange = {},
                editavel = false
            )

            if (mostrarPopup) {
                AlertDialog(
                    onDismissRequest = { mostrarPopup = false },
                    title = {
                        Text("Sucesso!")
                    },
                    text = {
                        Text("Informações salvas com sucesso.")
                    },
                    confirmButton = {
                        TextButton(
                            onClick = { mostrarPopup = false }
                        ) {
                            Text("OK")
                        }
                    }
                )
            }

            Spacer(modifier = Modifier.height(6.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (!emEdicao) {
                    Button(
                        onClick = {
                            emailRascunho = motorista.email
                            telefoneRascunho = motorista.telefone
                            erroEmail = null
                            erroTelefone = null
                            emEdicao = true
                        },
                        modifier = Modifier
                            .width(58.dp)
                            .height(28.dp),
                        shape = RoundedCornerShape(5.dp),
                        contentPadding = PaddingValues(0.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color.Black,
                            contentColor = Color.White
                        )
                    ) {
                        Text("Editar", fontSize = 12.sp)
                    }
                } else {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Button(
                            onClick = {
                                val validacaoEmail = validarEmailPerfil(emailRascunho)
                                val validacaoTelefone = validarTelefone(telefoneRascunho)

                                erroEmail = validacaoEmail
                                erroTelefone = validacaoTelefone

                                if (validacaoEmail == null && validacaoTelefone == null) {
                                    onSalvar(emailRascunho.trim(), telefoneRascunho.trim())
                                    emEdicao = false
                                    mostrarPopup = true
                                }
                            },
                            modifier = Modifier
                                .width(68.dp)
                                .height(28.dp),
                            shape = RoundedCornerShape(5.dp),
                            contentPadding = PaddingValues(0.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.Black,
                                contentColor = Color.White
                            )
                        ) {
                            Text("Armazenar", fontSize = 11.sp)
                        }

                        Button(
                            onClick = {
                                emailRascunho = motorista.email
                                telefoneRascunho = motorista.telefone
                                erroEmail = null
                                erroTelefone = null
                                emEdicao = false
                            },
                            modifier = Modifier
                                .width(64.dp)
                                .height(28.dp),
                            shape = RoundedCornerShape(5.dp),
                            contentPadding = PaddingValues(0.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.DarkGray,
                                contentColor = Color.White
                            )
                        ) {
                            Text("Cancelar", fontSize = 11.sp)
                        }
                    }
                }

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
        Box(
            modifier = Modifier
                .size(110.dp)
                .background(
                    color = Color.LightGray,
                    shape = CircleShape
                )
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

@Preview(showBackground = true)
@Composable
fun PerfilScreen(
    onSair: () -> Unit = {}
) {
    var motorista by remember {
        mutableStateOf(motoristaExemplo)
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 24.dp)
            .padding(8.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        PerfilHeader(
            nome = motorista.nome,
            cargo = motorista.cargo
        )

        Spacer(modifier = Modifier.height(20.dp))

        CardInformacoesPessoais(
            motorista = motorista,
            onSalvar = { email, telefone ->
                motorista = motorista.copy(
                    email = email,
                    telefone = telefone
                )
            },
            onSair = onSair
        )
    }
}

data class Motorista(
    val nome: String,
    val cargo: String,
    val email: String,
    val telefone: String,
    val cnh: String,
    val cpf: String
)

val motoristaExemplo = Motorista(
    nome = "Francisco Neto",
    cargo = "Motorista",
    email = "francisconeto123@gmail.com",
    telefone = "(63) 99999-1234",
    cnh = "01234567890",
    cpf = "123.456.789-00"
)