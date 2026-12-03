package com.example.app.screens.login

import android.util.Patterns
import androidx.compose.foundation.Image
import com.example.app.R
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import com.example.app.data.remote.ApiClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import retrofit2.HttpException
import java.io.IOException
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.app.ui.theme.AppTheme

/*@Preview(showBackground = true)*/
@Composable
fun LoginButton(enviando: Boolean = false, onClick: () -> Unit) {
    Button(
        enabled = !enviando,
        onClick = onClick,
        modifier = Modifier.height(55.dp).width(335.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Black,
            contentColor = Color.White
        )
    ) {
        Text(if (enviando) "Entrando…" else "LOGIN", fontSize = 16.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun EmailField(
    valor: String,
    onValorChange: (String) -> Unit,
    erro: String? = null
){
    OutlinedTextField(
        modifier = Modifier.width(335.dp),
        value = valor,                      // o que aparece no campo
        onValueChange = onValorChange,     // o que fazer quando o usuário digita
        label = { Text("CPF ou e-mail") },
        shape = RoundedCornerShape(6.dp),
        singleLine = true,
        isError = erro != null,                          // borda vermelha
        supportingText = { if (erro != null) Text(erro) }, // mensagem embaixo
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email)
    )
}

@Composable
fun PasswordField(
    valor: String,
    onValorChange: (String) -> Unit,
    erro: String? = null
) {
    var senhaVisivel by remember { mutableStateOf(false) }  // estado só visual: pode ficar aqui

    OutlinedTextField(
        modifier = Modifier.width(335.dp),
        value = valor,
        onValueChange = onValorChange,
        label = { Text("Senha") },
        singleLine = true,
        isError = erro != null,
        supportingText = { if (erro != null) Text(erro) },
        shape = RoundedCornerShape(6.dp),
        visualTransformation = if (senhaVisivel) VisualTransformation.None
        else PasswordVisualTransformation(),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
        trailingIcon = {
            TextButton(onClick = { senhaVisivel = !senhaVisivel }) {
                Text(if (senhaVisivel) "Ocultar" else "Mostrar")
            }
        }
    )
}




@Composable
fun Login(
    onLoginSucesso: () -> Unit,
    modifier: Modifier = Modifier
) {
    val scope = rememberCoroutineScope()
    var enviando by remember { mutableStateOf(false) }
    var demorando by remember { mutableStateOf(false) }
    var falha by remember { mutableStateOf<String?>(null) }
    var email by remember { mutableStateOf("") }
    var senha by remember { mutableStateOf("") }
    var erroEmail by remember { mutableStateOf<String?>(null) }
    var erroSenha by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(enviando) {
        if (!enviando) {
            demorando = false
        } else {
            delay(5_000L)
            demorando = true
        }
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 430.dp)   // permite crescer se aparecerem mensagens de erro
            .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
            .background(color = Color(0xFFEEEEEE)),
        verticalArrangement = Arrangement.spacedBy(15.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(if (enviando) "Entrando…" else "LOGIN", fontSize = 32.sp, fontWeight = FontWeight.SemiBold)

        EmailField(
            valor = email,
            onValorChange = { if (!enviando) { email = it; erroEmail = null; falha = null } },  // limpa o erro ao digitar
            erro = erroEmail
        )
        PasswordField(
            valor = senha,
            onValorChange = { if (!enviando) { senha = it; erroSenha = null; falha = null } },
            erro = erroSenha
        )

        if (demorando && enviando) {
            Text(
                text = "Conectando ao servidor… na primeira tentativa pode levar alguns segundos.",
                color = Color.DarkGray,
                fontSize = 12.sp,
                modifier = Modifier.width(335.dp)
            )
        }
        falha?.let {
            Text(
                text = it,
                color = MaterialTheme.colorScheme.error,
                modifier = Modifier.width(335.dp)
            )
        }
        LoginButton(enviando = enviando, onClick = {
            if (enviando) return@LoginButton
            falha = null
            erroEmail = validarEmail(email.trim())
            erroSenha = validarSenha(senha)

            if (erroEmail == null && erroSenha == null) {
                enviando = true
                scope.launch {
                    try {
                        ApiClient.entrar(email, senha)
                        senha = ""
                        onLoginSucesso()
                    } catch (e: CancellationException) {
                        throw e
                    } catch (e: HttpException) {
                        android.util.Log.e(ApiClient.TAG, "Login recusado pela API", e)
                        falha = when (e.code()) {
                            400, 401 -> "Confira seu CPF ou e-mail e sua senha."
                            403 -> "Acesso permitido apenas a motoristas ativos."
                            429 -> "Aguarde antes de tentar novamente."
                            else -> "O servidor não conseguiu validar o login."
                        }
                    } catch (e: IOException) {
                        android.util.Log.e(ApiClient.TAG, "Falha de conexão no login", e)
                        falha = "Não foi possível conectar ao servidor (${e.javaClass.simpleName})."
                    } catch (e: RuntimeException) {
                        android.util.Log.e(ApiClient.TAG, "Resposta inválida no login", e)
                        falha = "Resposta inválida do servidor."
                    } finally {
                        enviando = false
                    }
                }
            }
        })
    }
}


@Composable
fun LoginScreen(onLoginSucesso: () -> Unit) {

    // imePadding(): quando o teclado abre, a tela "sobe" para ele não cobrir os campos.
    // (Com enableEdgeToEdge() no MainActivity, o Android não faz isso sozinho.)
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(color = Color.White)
            .imePadding()
    ) {
        // O logo ocupa o espaço que sobra acima do formulário e encolhe quando o teclado aparece
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentAlignment = Alignment.Center
        ) {
            Image(
                painter = painterResource(id = R.drawable.logo_frota),
                contentDescription = "Logo do aplicativo",
                modifier = Modifier
                    .padding(horizontal = 24.dp, vertical = 16.dp)
                    .widthIn(max = 325.dp)
                    .fillMaxSize()
            )
        }

        Login(onLoginSucesso = onLoginSucesso)
    }
}

@Preview(showBackground = true)
@Composable
fun LoginScreenPreview() {
    AppTheme { LoginScreen(onLoginSucesso = {}) }
}

fun validarEmail(email: String): String? = when {
    email.isBlank() -> "Informe o CPF ou e-mail"
    Regex("[0-9]{11}|[0-9]{3}[.][0-9]{3}[.][0-9]{3}-[0-9]{2}").matches(email) -> null
    !Patterns.EMAIL_ADDRESS.matcher(email).matches() -> "CPF ou e-mail inválido"
    else -> null
}

fun validarSenha(senha: String): String? = when {
    senha.isBlank() -> "Informe a senha"
    else -> null
}



