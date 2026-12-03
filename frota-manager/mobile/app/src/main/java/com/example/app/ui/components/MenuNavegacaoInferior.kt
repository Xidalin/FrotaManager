package com.example.app.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.app.R
import com.example.app.ui.theme.AppTheme

enum class DestinoMenu(
    val rotulo: String,
    val route: String,
    @param:DrawableRes val iconeRes: Int
) {
    VIAGENS(
        rotulo = "Viagens",
        route = "viagens",
        iconeRes = R.drawable.truck
    ),
    OCORRENCIAS(
        rotulo = "Ocorrências",
        route = "ocorrencias",
        iconeRes = R.drawable.ocorrencias
    ),
    PERFIL(
        rotulo = "Perfil",
        route = "perfil",
        iconeRes = R.drawable.user
    )
}

@Composable
fun ItemMenuNavegacao(
    destino: DestinoMenu,
    selecionado: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val formato = RoundedCornerShape(14.dp)
    val corFundo = if (selecionado) Color.White else Color.Transparent
    val corConteudo = if (selecionado) Color.Black else Color.White

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
        modifier = modifier
            .heightIn(min = 48.dp)
            .clip(formato)
            .background(corFundo)
            .clickable(
                role = Role.Tab,
                onClick = onClick
            )
            .animateContentSize(
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioNoBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            )
            .padding(horizontal = if (selecionado) 14.dp else 10.dp, vertical = 10.dp)
    ) {
        Icon(
            painter = painterResource(id = destino.iconeRes),
            contentDescription = destino.rotulo,
            tint = corConteudo,
            modifier = Modifier.size(28.dp)
        )

        AnimatedVisibility(
            visible = selecionado,
            enter = expandHorizontally(expandFrom = Alignment.Start) + fadeIn(),
            exit = shrinkHorizontally(shrinkTowards = Alignment.Start) + fadeOut()
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = destino.rotulo,
                    color = corConteudo,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.labelLarge
                )
            }
        }
    }
}

@Composable
fun MenuNavegacaoInferior(
    destinoAtual: DestinoMenu,
    onSelecionarDestino: (DestinoMenu) -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = Color.Black,
            tonalElevation = 2.dp,
            shadowElevation = 4.dp,
            modifier = Modifier.width(300.dp)
        ) {
            Row(
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                DestinoMenu.entries.forEach { destino ->
                    ItemMenuNavegacao(
                        destino = destino,
                        selecionado = destino == destinoAtual,
                        onClick = { onSelecionarDestino(destino) }
                    )
                }
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun MenuNavegacaoInferiorPreview() {
    var atual by remember { mutableStateOf(DestinoMenu.VIAGENS) }
    AppTheme {
        MenuNavegacaoInferior(
            destinoAtual = atual,
            onSelecionarDestino = { atual = it }
        )
    }
}


