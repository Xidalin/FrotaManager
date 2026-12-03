package com.example.app.data.model

// Resposta de GET /auth/me
data class Perfil(
    val id: String,
    val nome: String,
    val cpf: String,
    val email: String? = null,
    val cargo: String,
    val role: String,
    val motorista: MotoristaPerfil? = null
)

data class MotoristaPerfil(
    val id: String,
    val cnh: String,
    val categoriaCnh: String,
    val status: String
)
