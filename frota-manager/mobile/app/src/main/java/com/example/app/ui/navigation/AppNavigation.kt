package com.example.app.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import com.example.app.data.remote.ApiClient
import kotlinx.coroutines.delay
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.app.screens.login.LoginScreen
import com.example.app.screens.main.MainScreen

object Rotas {
    const val LOGIN = "login"
    const val PRINCIPAL = "main"
}

@Composable
fun AppNavigation() {
    val navController = rememberNavController()

    NavHost(
        navController = navController,
        startDestination = Rotas.LOGIN
    ) {
        composable(Rotas.LOGIN) {
            LoginScreen(
                onLoginSucesso = {
                    navController.navigate(Rotas.PRINCIPAL) {
                        popUpTo(Rotas.LOGIN) { inclusive = true }
                    }
                }
            )
        }

        composable(Rotas.PRINCIPAL) {
            val ativa = ApiClient.sessao.collectAsState().value
            if (ativa == null) {
                LaunchedEffect(Unit) {
                    navController.navigate(Rotas.LOGIN) {
                        popUpTo(Rotas.PRINCIPAL) { inclusive = true }
                        launchSingleTop = true
                    }
                }
            } else {
                LaunchedEffect(ativa) {
                    delay((ativa.expiraEm * 1000L - System.currentTimeMillis()).coerceAtLeast(0L))
                    ApiClient.sair(ativa)
                }
                MainScreen(onSair = { ApiClient.sair(ativa) })
            }
        }
    }
}
