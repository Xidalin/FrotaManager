package com.example.app.screens.viagens

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import java.util.Locale

// Até 8 dígitos inteiros e até 2 casas decimais (o limite do servidor é 99.999.999,99)
private val padraoOdometro = Regex("^\\d{1,8}([.,]\\d{1,2})?$")

fun textoParaOdometro(texto: String): Double? {
    val t = texto.trim()
    if (!padraoOdometro.matches(t)) return null
    return t.replace(',', '.').toDouble()
}

fun formatarKm(valor: Double): String =
    String.format(Locale.forLanguageTag("pt-BR"), "%,.2f", valor)

@Composable
fun DialogOdometro(
    titulo: String,
    rotulo: String,
    minimo: Double?,
    onConfirmar: (Double) -> Unit,
    onCancelar: () -> Unit
) {
    var texto by remember { mutableStateOf("") }
    var erro by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onCancelar,
        title = { Text(titulo) },
        text = {
            OutlinedTextField(
                value = texto,
                onValueChange = { texto = it; erro = null },   // limpa o erro ao digitar
                label = { Text(rotulo) },
                singleLine = true,
                isError = erro != null,
                supportingText = {
                    // mostra o erro; se não houver, mostra o mínimo aceito (quando conhecido)
                    val mensagem = erro ?: minimo?.let { "Mínimo: ${formatarKm(it)} km" }
                    if (mensagem != null) Text(mensagem)
                },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth()
            )
        },
        confirmButton = {
            TextButton(onClick = {
                val valor = textoParaOdometro(texto)
                when {
                    texto.isBlank() -> erro = "Informe o odômetro."
                    valor == null -> erro = "Use apenas números, com até duas casas decimais."
                    minimo != null && valor < minimo ->
                        erro = "Não pode ser menor que ${formatarKm(minimo)} km."
                    else -> onConfirmar(valor)
                }
            }) { Text("Confirmar") }
        },
        dismissButton = {
            TextButton(onClick = onCancelar) { Text("Cancelar") }
        }
    )
}