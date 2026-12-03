# Aplicativo Mobile — FrotaManager (Android)

Aplicativo Android nativo desenvolvido em **Kotlin + Jetpack Compose** para os **motoristas** da frota (`role = MOTORISTA`, `plataforma = MOBILE`), integrado à API REST em [`frota-manager/api`](../api/README.md).

---

## Funcionalidades e Rotas Integradas

| Tela | Rotas da API consumidas | Descrição |
|---|---|---|
| **Login** (`LoginScreen`) | `POST /auth/login` | Autentica por **CPF** ou **e-mail** com `plataforma: "MOBILE"`. Bloqueia perfis `ADMIN`/`FUNCIONARIO` (`403`) e exibe aviso de cold start após 5s em servidores gratuitos. |
| **Viagens** (`ViagensScreen`) | `GET /viagens`, `PATCH /viagens/{id}/iniciar`, `PATCH /viagens/{id}/concluir` | Lista apenas as viagens do motorista autenticado (`RN-04`), permite iniciar/concluir corridas com validação de odômetro (`RN-03`) e atualiza a lista a partir do servidor. |
| **Ocorrências** (`OcorrenciasScreen`) | `GET /viagens`, `GET /viagens/{id}/ocorrencias`, `POST /viagens/{id}/ocorrencias` | Identifica a viagem `EM_ANDAMENTO`, lista ocorrências existentes e permite reportar novas ocorrências (`HU-01`). |
| **Perfil** (`PerfilScreen`) | `GET /auth/me` | Exibe os dados cadastrais do motorista (nome, cargo, e-mail, CPF formatado, CNH e categoria) e permite encerrar a sessão. |

> **Sessão e Segurança:** o `ApiClient` anexa automaticamente `Authorization: Bearer <token>` em todas as requisições autenticadas, encerra a sessão em `401` ou na expiração do JWT (`expiraEm`), desativa redirecionamentos HTTP e ignora proxy do sistema quando conectado a endereços locais (`10.0.2.2`, `127.0.0.1`, `localhost`, redes privadas).

---

## Estrutura do Projeto

```text
frota-manager/mobile/
├── app/
│   ├── build.gradle.kts                 # Configuração Android (SDK 37.1, minSdk 26, BuildConfig.API_URL)
│   └── src/
│       ├── main/
│       │   ├── AndroidManifest.xml      # Permissão INTERNET e usesCleartextTraffic para dev local
│       │   ├── keepRules/rules.keep     # Regras R8/ProGuard para DTOs Gson e Retrofit em release
│       │   ├── res/                     # Ícones, logo, avatar do motorista e strings
│       │   └── java/com/example/app/
│       │       ├── MainActivity.kt
│       │       ├── data/model/          # Viagem, Veiculo, Ocorrencia, Perfil
│       │       ├── data/remote/         # ApiClient (OkHttp/Retrofit/JWT) e TransportApi
│       │       ├── screens/             # login, main, viagens, ocorrencias, perfil
│       │       └── ui/                  # AppNavigation, MenuNavegacaoInferior, RelogioState, theme
│       └── test/                        # Testes unitários JVM (JUnit 4)
├── gradle/
│   ├── libs.versions.toml               # Catálogo de versões (AGP 9.5.3, Kotlin 2.2.10, Compose BOM)
│   ├── gradle-daemon-jvm.properties     # Toolchain JVM 25
│   └── wrapper/                         # Gradle Wrapper 9.6.0
└── gradle.properties                    # Propriedade frota.apiUrl e flags do Gradle
```

---

## Pré-requisitos

### Opção 1 — Android Studio (mais simples)
1. Instale o **Android Studio** atualizado com **Android SDK 37.1** (`Android SDK Platform 37.1`) e **Build-Tools 37.0.0 / 36.0.0**.
2. Abra a pasta `frota-manager/mobile` e aguarde o **Gradle Sync**.
3. Crie/inicie um emulador (API 26+) no **Device Manager** e clique em **Run (`▶`)**.

### Opção 2 — Terminal (macOS / Linux sem Android Studio)
No macOS com Homebrew:

```bash
brew install openjdk@25
brew install --cask android-commandlinetools

# Configurar variáveis no ~/.zshrc (ou ~/.bashrc)
export JAVA_HOME="/opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="/opt/homebrew/share/android-commandlinetools"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"

# Instalar pacotes necessários do SDK
yes | sdkmanager "platform-tools" "platforms;android-37.1" "build-tools;37.0.0"

# (Opcional) Emulador Android no Mac Apple Silicon
yes | sdkmanager "emulator" "system-images;android-35;default;arm64-v8a"
echo no | avdmanager create avd --force -n frota_pixel -k "system-images;android-35;default;arm64-v8a" -d "pixel_6"
```

Crie o arquivo `frota-manager/mobile/local.properties` (ignorado pelo Git) apontando para o seu SDK:

```properties
sdk.dir=/opt/homebrew/share/android-commandlinetools
```
*(No Android Studio padrão do macOS: `sdk.dir=/Users/<seu-usuario>/Library/Android/sdk`.)*

---

## Configurando o Endereço da API (`frota.apiUrl`)

A URL da API é injetada em `BuildConfig.API_URL` durante o build (via `gradle.properties`, flag `-Pfrota.apiUrl=...` ou variável de ambiente `FROTA_API_URL`):

| Cenário | Valor de `frota.apiUrl` | Observação |
|---|---|---|
| **Emulador Android + API local** (padrão) | `http://10.0.2.2:3001/` | `10.0.2.2` redireciona para `127.0.0.1` do computador host. |
| **Emulador ou celular USB via túnel `adb`** | `http://127.0.0.1:3001/` | Rode `adb reverse tcp:3001 tcp:3001` antes de testar (funciona mesmo em redes com proxy/firewall). |
| **Celular físico na mesma rede Wi-Fi** | `http://<IP_LOCAL_DO_PC>:3001/` | Suba a API com `HOST=0.0.0.0 npm run dev:local -- --seed`. |
| **Produção / Implantação (Render)** | `https://seu-servico.onrender.com/` | Timeouts sobem automaticamente para `60s` para absorver o cold start do plano gratuito. |

---

## Comandos de Build, Testes e Implantação

Na pasta `frota-manager/mobile`:

```bash
# Rodar testes unitários (desserialização Gson, validações, regras de negócio e erros da API)
./gradlew testDebugUnitTest

# Gerar APK de debug (saída: app/build/outputs/apk/debug/app-debug.apk)
./gradlew assembleDebug

# Instalar APK de debug direto no emulador ou celular conectado
./gradlew installDebug

# Abrir o aplicativo no dispositivo/emulador via ADB
adb shell am start -n com.example.app/.MainActivity

# Gerar APK de release apontando para a API em produção (com R8 ativado)
./gradlew assembleRelease -Pfrota.apiUrl=https://seu-servico.onrender.com/

# Gerar Android App Bundle (.aab) para publicação na Play Store
./gradlew bundleRelease -Pfrota.apiUrl=https://seu-servico.onrender.com/
```

> **Assinatura para distribuição:** o `assembleRelease` gera `app/build/outputs/apk/release/app-release-unsigned.apk`. Para instalar o APK de release diretamente em dispositivos Android físicos ou publicar na Play Store, assine com uma keystore (`apksigner sign` ou configure `signingConfigs` usando variáveis de ambiente fora do repositório — nunca versione arquivos `.jks`/`.keystore`).

---

## Como Testar Localmente Ponta a Ponta

1. **Suba a API local com seed (`demo`)** em um terminal:
   ```bash
   cd frota-manager/api
   npm ci
   npm run generate
   npm run dev:local -- --seed
   ```
2. **Inicie o emulador** (ou conecte um celular Android com Depuração USB):
   ```bash
   emulator -avd frota_pixel
   ```
3. **Instale e abra o app**:
   ```bash
   cd frota-manager/mobile
   ./gradlew installDebug
   adb shell am start -n com.example.app/.MainActivity
   ```
4. **Entre com um motorista do seed** (senha padrão: **`Frota@2026`**):

| Perfil | Nome | CPF | E-mail | Resultado esperado no Mobile |
|---|---|---|---|---|
| `MOTORISTA` | Mariana Souza Lima | `22233344455` | `mariana.lima@frotamanager.com` | Entra (`200`) e lista sua viagem agendada (`DEF2E34`). |
| `MOTORISTA` | Carlos Eduardo Silva | `11122233344` | `carlos.silva@frotamanager.com` | Entra (`200`) e lista sua viagem concluída (`JKL4G56`). |
| `ADMIN` | Carlos Gestor da Frota | `00011122233` | `admin@frotamanager.com` | Bloqueado (`403` — exclusivo para motoristas). |
| `FUNCIONARIO` | João Pedro Alves | `33344455566` | `joao.alves@frotamanager.com` | Bloqueado (`403` — exclusivo para motoristas). |

> **Dica de diagnóstico:** em modo `debug`, todas as chamadas HTTP ficam visíveis no Logcat filtrando por `FrotaApi` ou `OkHttp`:
> ```bash
> adb logcat -s FrotaApi OkHttp AndroidRuntime
> ```

---

## Solução de Problemas Comuns

- **`permission denied: ./gradlew` (macOS/Linux):** rode `chmod +x gradlew`.
- **Emulador acusa falta de espaço na partição `userdata`:** edite `~/.android/avd/<nome>.avd/config.ini` e reduza `disk.dataPartition.size=2G`.
- **App não alcança a API local em rede de faculdade/empresa:** use `adb reverse tcp:3001 tcp:3001` e compile com `-Pfrota.apiUrl=http://127.0.0.1:3001/`.
- **Demora no primeiro login com API no Render:** o plano gratuito suspende a API por inatividade; o app já aguarda até `60s` e exibe aviso durante a conexão inicial.
