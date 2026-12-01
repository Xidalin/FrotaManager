package com.example.app.ui.navigation

import androidx.compose.runtime.Composable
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
            MainScreen(
                onSair = {
                    navController.navigate(Rotas.LOGIN) {
                        popUpTo(Rotas.PRINCIPAL) { inclusive = true }
                    }
                }
            )
        }
    }
}