package com.example.app.data.model

import java.time.Instant

enum class StatusViagem { AGENDADA, EM_ANDAMENTO, CONCLUIDA, CANCELADA }

data class Veiculo(
    val id: Int,
    val placa: String,
    val modelo: String,
    val marca: String,
    val odometroAtual: Double? = null
)

data class Viagem(
    val id: String,
    val origem: String,
    val destino: String,
    val dataSaida: String,
    val previsaoChegada: String,
    val chegadaReal: String? = null,
    val status: StatusViagem,
    val veiculo: Veiculo? = null,
    val odometroSaida: Double? = null,      // novo
    val odometroChegada: Double? = null     // novo
)

private fun String.paraMillis(): Long = Instant.parse(this).toEpochMilli()

fun duracaoEstimadaMillis(v: Viagem): Long =
    v.previsaoChegada.paraMillis() - v.dataSaida.paraMillis()

fun podeIniciar(v: Viagem, agora: Long): Boolean =
    v.status == StatusViagem.AGENDADA && agora >= v.dataSaida.paraMillis()

// agora sempre devolve um valor (antes podia ser null)
fun momentoLiberacao(v: Viagem): Long =
    v.dataSaida.paraMillis() + (duracaoEstimadaMillis(v) * 0.7).toLong()

fun podeConcluir(v: Viagem, agora: Long): Boolean =
    v.status == StatusViagem.EM_ANDAMENTO && agora >= momentoLiberacao(v)