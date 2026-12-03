package com.example.app.data.remote

import com.example.app.data.model.Ocorrencia
import com.example.app.data.model.Perfil
import com.example.app.data.model.Viagem
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path

/**
 * Rotas da API (frota-manager/api) que o motorista pode usar.
 * Para o perfil MOTORISTA, GET /viagens já devolve só as viagens dele (RN-04).
 */
interface TransportApi {

    @GET("auth/me")
    suspend fun perfil(): Perfil

    @GET("viagens")
    suspend fun listarViagens(): List<Viagem>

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

    @GET("viagens/{id}/ocorrencias")
    suspend fun listarOcorrencias(@Path("id") viagemId: String): List<Ocorrencia>

    @POST("viagens/{id}/ocorrencias")
    suspend fun registrarOcorrencia(
        @Path("id") viagemId: String,
        @Body corpo: NovaOcorrenciaBody
    ): Ocorrencia
}

data class IniciarViagemBody(val odometroSaida: Double)
data class ConcluirViagemBody(val odometroChegada: Double)
data class NovaOcorrenciaBody(val tipo: String, val descricao: String)
