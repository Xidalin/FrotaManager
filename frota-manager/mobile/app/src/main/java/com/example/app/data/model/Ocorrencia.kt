package com.example.app.data.model

data class Ocorrencia(
    val id: String,
    val viagemId: String,
    val tipo: String,
    val descricao: String,
    val criadoEm: String   // ISO 8601
)