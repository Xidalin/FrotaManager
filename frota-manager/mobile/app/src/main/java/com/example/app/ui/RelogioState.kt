package com.example.app.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import kotlinx.coroutines.delay
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.Instant

@Composable
fun rememberAgora(intervaloMs: Long = 1_000L): Long {
    var agora by remember { mutableLongStateOf(System.currentTimeMillis()) }

    LaunchedEffect(Unit) {
        while (true) {
            delay(intervaloMs)
            agora = System.currentTimeMillis()
        }
    }
    return agora
}

fun formatarDuracao(millis: Long): String {
    val totalMin = millis.coerceAtLeast(0L) / 60_000
    val h = totalMin / 60
    val m = totalMin % 60
    return if (h > 0) "${h}h${m}min" else "${m}min"
}

fun formatarDataHora(iso: String): String {
    val formato = DateTimeFormatter.ofPattern("dd/MM/yy HH:mm")
        .withZone(ZoneId.systemDefault())
    return formato.format(Instant.parse(iso))
}