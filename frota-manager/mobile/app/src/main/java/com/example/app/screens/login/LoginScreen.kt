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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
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
fun LoginButton(onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.height(55.dp).width(335.dp),
        shape = RoundedCornerShape(10.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color.Black,
            contentColor = Color.White
        )
    ) {
        Text("LOGIN", fontSize = 16.sp, fontWeight = FontWeight.Bold)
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
        label = { Text("Email") },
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
    var email by remember { mutableStateOf("") }
    var senha by remember { mutableStateOf("") }
    var erroEmail by remember { mutableStateOf<String?>(null) }
    var erroSenha by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 430.dp)   // permite crescer se aparecerem mensagens de erro
            .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp))
            .background(color = Color(0xFFEEEEEE)),
        verticalArrangement = Arrangement.spacedBy(15.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("LOGIN", fontSize = 32.sp, fontWeight = FontWeight.SemiBold)

        EmailField(
            valor = email,
            onValorChange = { email = it; erroEmail = null },  // limpa o erro ao digitar
            erro = erroEmail
        )
        PasswordField(
            valor = senha,
            onValorChange = { senha = it; erroSenha = null },
            erro = erroSenha
        )

        LoginButton(onClick = {
            erroEmail = validarEmail(email)
            erroSenha = validarSenha(senha)

            if (erroEmail == null && erroSenha == null) {
                onLoginSucesso()   // por enquanto, entra direto
            }
        })
    }
}


@Composable
fun LoginScreen(onLoginSucesso: () -> Unit) {

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(color = Color.White)
    ) {
        Image(
            painter = painterResource(id = R.drawable.logo_frota),
            contentDescription = "Logo do aplicativo",
            modifier = Modifier
                .size(325.dp)
                .align(Alignment.Center)
                .offset(y = (-200).dp)
        )

        Login(
            onLoginSucesso = onLoginSucesso,
            modifier = Modifier.align(Alignment.BottomCenter)
        )
    }
}

@Preview(showBackground = true)
@Composable
fun LoginScreenPreview() {
    AppTheme { LoginScreen(onLoginSucesso = {}) }
}

fun validarEmail(email: String): String? = when {
    email.isBlank() -> "Informe o e-mail"
    !Patterns.EMAIL_ADDRESS.matcher(email).matches() -> "E-mail inválido"
    else -> null
}

fun validarSenha(senha: String): String? = when {
    senha.isBlank() -> "Informe a senha"
    senha.length < 6 -> "A senha deve ter ao menos 6 caracteres"
    else -> null
}



