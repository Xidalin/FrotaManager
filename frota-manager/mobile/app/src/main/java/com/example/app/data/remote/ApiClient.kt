package com.example.app.data.remote

import com.example.app.BuildConfig
import com.google.gson.JsonParser
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import android.util.Log
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.HttpException
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.POST
import java.io.IOException
import java.net.Proxy
import java.net.URI
import java.util.concurrent.TimeUnit

class Credenciais(val identificador: String, val senha: String, val plataforma: String = "MOBILE")
class UsuarioMobile(val role: String?, val plataforma: String?, val motoristaId: String?)
class Sessao(val token: String?, val expiraEm: Long, val usuario: UsuarioMobile?)

interface AuthApi {
    @POST("auth/login")
    suspend fun entrar(@Body dados: Credenciais): Sessao
}

object ApiClient {
    const val TAG = "FrotaApi"

    // Endereço da API, definido em gradle.properties (frota.apiUrl).
    // Padrão: API rodando no seu PC, vista pelo emulador Android em 10.0.2.2.
    private val BASE_URL = normalizarApiUrl(BuildConfig.API_URL)

    // Redes de faculdade/empresa costumam ter proxy configurado, e o emulador herda essa
    // configuração. O proxy não consegue alcançar endereços locais (10.0.2.2, IP do seu PC),
    // então para eles a conexão é feita direto, sem proxy.
    private val enderecoLocal = enderecoEhLocal(BASE_URL)

    init {
        Log.i(TAG, "Endereço da API: $BASE_URL (conexão direta, sem proxy: $enderecoLocal)")
    }
    private val atual = MutableStateFlow<Sessao?>(null)
    val sessao = atual.asStateFlow()

    private val cliente = OkHttpClient.Builder()
        .followRedirects(false)
        // A API hospedada em plano gratuito pode levar até ~1 min para "acordar";
        // no seu PC ela responde na hora, então a espera é menor.
        .connectTimeout(if (enderecoLocal) 10L else 60L, TimeUnit.SECONDS)
        .readTimeout(if (enderecoLocal) 20L else 60L, TimeUnit.SECONDS)
        .writeTimeout(if (enderecoLocal) 20L else 60L, TimeUnit.SECONDS)
        .addInterceptor { chain ->
            val pedido = chain.request()
            val ativa = atual.value
            if (ativa == null || pedido.url.encodedPath.endsWith("/auth/login")) {
                chain.proceed(pedido)
            } else {
                val autorizado = pedido.newBuilder()
                    .header("Authorization", "Bearer ${ativa.token}")
                    .build()
                val resposta = chain.proceed(autorizado)
                if (resposta.code == 401) sair(ativa)
                resposta
            }
        }
        .apply {
            if (enderecoLocal) proxy(Proxy.NO_PROXY)
            // Em modo debug, registra no Logcat (filtro "OkHttp") cada chamada: URL, código e tempo.
            // Nível BASIC não registra o corpo, então a senha não aparece no log.
            if (BuildConfig.DEBUG) {
                addInterceptor(HttpLoggingInterceptor().setLevel(HttpLoggingInterceptor.Level.BASIC))
            }
        }
        .build()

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

/** Garante barra final única para uso no Retrofit. */
internal fun normalizarApiUrl(url: String): String =
    url.trim().trimEnd('/') + "/"

/** true para localhost, 10.0.2.2 (emulador) e IPs de rede interna (10.x, 172.16-31.x, 192.168.x). */
internal fun enderecoEhLocal(url: String): Boolean {
    val host = runCatching { URI(url).host }.getOrNull()?.lowercase() ?: return false
    if (host == "localhost" || host.startsWith("127.")) return true
    val partes = host.split('.').mapNotNull { it.toIntOrNull() }
    if (partes.size != 4) return false
    return partes[0] == 10 ||
        (partes[0] == 192 && partes[1] == 168) ||
        (partes[0] == 172 && partes[1] in 16..31)
}

/**
 * Executa uma chamada à API e devolve null em caso de sucesso,
 * ou uma mensagem de erro pronta para mostrar na tela.
 */
suspend fun <T> chamarApi(bloco: suspend () -> T, sucesso: (T) -> Unit): String? =
    try {
        sucesso(bloco())
        null
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        mensagemErro(e)
    }

/** Traduz uma falha de rede/API em uma mensagem para o motorista. */
fun mensagemErro(e: Throwable): String {
    Log.e(ApiClient.TAG, "Falha na chamada à API", e)
    return when (e) {
        is HttpException -> {
            // A API responde erros no formato { "erro": "mensagem" }
            val doServidor = runCatching {
                val corpo = e.response()?.errorBody()?.string().orEmpty()
                JsonParser.parseString(corpo).asJsonObject.get("erro").asString
            }.getOrNull()
            when {
                e.code() == 401 -> "Sua sessão expirou. Entre novamente."
                !doServidor.isNullOrBlank() -> doServidor
                else -> "O servidor respondeu com erro (${e.code()})."
            }
        }
        is IOException -> "Não foi possível conectar ao servidor (${e.javaClass.simpleName})."
        else -> "Resposta inválida do servidor."
    }
}
