package com.example.app.screens.main

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.app.screens.ocorrencias.OcorrenciasScreen
import com.example.app.screens.viagens.ViagensScreen
import com.example.app.ui.components.DestinoMenu
import com.example.app.ui.components.MenuNavegacaoInferior

@Composable
fun MainScreen(
    onSair: () -> Unit
) {
    val menuNavController = rememberNavController()
    val navBackStackEntry by menuNavController.currentBackStackEntryAsState()
    val rotaAtual = navBackStackEntry?.destination?.route

    val destinoAtual = DestinoMenu.entries.find { it.route == rotaAtual }
        ?: DestinoMenu.VIAGENS

    Scaffold(
        bottomBar = {
            MenuNavegacaoInferior(
                destinoAtual = destinoAtual,
                onSelecionarDestino = { destino ->
                    if (destino.route != rotaAtual) {
                        menuNavController.navigate(destino.route) {
                            popUpTo(menuNavController.graph.findStartDestination().id) {
                                saveState = true
                            }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                }
            )
        }
    ) { innerPadding ->
        NavHost(
            navController = menuNavController,
            startDestination = DestinoMenu.VIAGENS.route,
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            composable(DestinoMenu.VIAGENS.route) {
                ViagensScreen()
            }

            composable(DestinoMenu.OCORRENCIAS.route) {
                OcorrenciasScreen()
            }

            composable(DestinoMenu.PERFIL.route) {
                // Substitua pelo seu PerfilScreen(...) — você pode passar onSair para um botão de sair lá dentro
                TelaPlaceholder(nome = "Perfil")
            }
        }
    }
}

@Composable
private fun TelaPlaceholder(nome: String) {
    Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center
    ) {
        Text("Tela de $nome")
    }
}