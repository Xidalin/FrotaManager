package com.example.app.data.remote

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.POST

class Credenciais(val identificador: String, val senha: String, val plataforma: String = "MOBILE")
class UsuarioMobile(val role: String?, val plataforma: String?, val motoristaId: String?)
class Sessao(val token: String?, val expiraEm: Long, val usuario: UsuarioMobile?)

interface AuthApi {
    @POST("auth/login")
    suspend fun entrar(@Body dados: Credenciais): Sessao
}

object ApiClient {
    // Servidor local de desenvolvimento acessível pelo emulador Android.
    private const val BASE_URL = "http://10.0.2.2:3001/"
    private val atual = MutableStateFlow<Sessao?>(null)
    val sessao = atual.asStateFlow()

    private val cliente = OkHttpClient.Builder()
        .followRedirects(false)
        .addInterceptor { chain ->
            val pedido = chain.request()
            val ativa = atual.value
            if (ativa == null || pedido.url.encodedPath == "/auth/login") {
                chain.proceed(pedido)
            } else {
                val autorizado = pedido.newBuilder()
                    .header("Authorization", "Bearer ${ativa.token}")
                    .build()
                val resposta = chain.proceed(autorizado)
                if (resposta.code == 401) sair(ativa)
                resposta
            }
        }.build()

    private val retrofit = Retrofit.Builder()
        .baseUrl(BASE_URL)
        .client(cliente)
        .addConverterFactory(GsonConverterFactory.create())
        .build()

    val api: TransportApi by lazy { retrofit.create(TransportApi::class.java) }
    private val auth by lazy { retrofit.create(AuthApi::class.java) }

    suspend fun entrar(identificador: String, senha: String) {
        val resposta = auth.entrar(Credenciais(identificador.trim(), senha))
        val usuario = resposta.usuario
        check(!resposta.token.isNullOrBlank() && resposta.expiraEm > System.currentTimeMillis() / 1000)
        check(usuario != null && usuario.role == "MOTORISTA" &&
            usuario.plataforma == "MOBILE" && !usuario.motoristaId.isNullOrBlank())
        atual.value = resposta
    }

    fun sair(ativa: Sessao) {
        atual.compareAndSet(ativa, null)
    }
}
