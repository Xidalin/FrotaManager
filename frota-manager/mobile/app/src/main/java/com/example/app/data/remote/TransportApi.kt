package com.example.app.data.remote

import com.example.app.data.model.Viagem
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.Path
import retrofit2.http.Query

interface TransportApi {

    @GET("viagens")
    suspend fun listarViagens(
        @Query("motoristaId") motoristaId: String? = null
    ): List<Viagem>

    @PATCH("viagens/{id}/iniciar")
    suspend fun iniciarViagem(
        @Path("id") id: String,
        @Body corpo: IniciarViagemBody
    ): Viagem

    @PATCH("viagens/{id}/concluir")
    suspend fun concluirViagem(
        @Path("id") id: String,
        @Body corpo: ConcluirViagemBody
    ): Viagem

    @PATCH("viagens/{id}/cancelar")
    suspend fun cancelarViagem(@Path("id") id: String): Viagem
}

data class IniciarViagemBody(val odometroSaida: Double)
data class ConcluirViagemBody(val odometroChegada: Double)