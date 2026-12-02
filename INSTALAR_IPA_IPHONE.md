# Como gerar e instalar o app nativo (.ipa) no seu iPhone 16 pelo Windows

O **NexoFin** agora é um projeto nativo **iOS (Capacitor + Xcode / Swift Package Manager em `ios/App`)**, **100% zerado (sem nenhum dado fictício)** e pronto para rodar offline no seu iPhone sem precisar de navegador ou servidor web.

Como a Apple permite compilar o binário `.ipa` apenas no **Xcode em macOS**, deixamos pronto o workflow automático gratuito no **GitHub Actions (`macos-latest`)** em [`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml).

---

## Passo 1 — Gerar o arquivo `NexoFin-iOS.ipa` na nuvem (grátis, sem Mac)

1. Crie um repositório no seu **GitHub** (pode ser **Privado**).
2. Envie esta pasta (`nexofin-ios`) para o repositório (na branch `main`):
   ```powershell
   git init
   git add .
   git commit -m "NexoFin iOS nativo"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/nexofin-ios.git
   git push -u origin main
   ```
3. No GitHub, abra a aba **Actions** -> **Build NexoFin iOS IPA** (ele inicia automaticamente no push, ou clique em **Run workflow**).
4. Ao concluir (~3 a 5 minutos), baixe o artifact **`NexoFin-iOS-ipa`** na parte inferior da execução e extraia o arquivo **`NexoFin-iOS.ipa`**.

---

## Passo 2 — Instalar o `.ipa` direto no seu iPhone 16 via USB (Windows)

Use o **Sideloadly** (gratuito no Windows, sem jailbreak e funciona com Apple ID comum gratuita):

1. Baixe e instale o **Sideloadly** (versão Windows 64-bit) e tenha o **Apple Mobile Device Support** (instalado junto com iTunes tradicional da Apple ou *Dispositivos Apple* — lembre de usar a versão não-Store caso o Sideloadly peça o driver).
2. Conecte seu **iPhone 16** no cabo USB e toque em **"Confiar neste computador"** no iPhone.
3. Abra o **Sideloadly**:
   - **iDevice:** selecione seu `iPhone` conectado no USB.
   - **IPA:** arraste o arquivo **`NexoFin-iOS.ipa`**.
   - **Apple ID:** informe seu Apple ID e clique em **Start** (o Sideloadly assina com seu certificado gratuito e instala diretamente na tela inicial do iPhone).
4. No iPhone 16, antes de abrir pela primeira vez:
   - Vá em **Ajustes -> Geral -> Gestão de VPN e Dispositivo**.
   - Toque no seu e-mail Apple ID em *App de Desenvolvedor* e toque em **Confiar**.
5. Pronto! O ícone nativo **NexoFin** estará instalado na tela do seu iPhone 16, rodando **100% offline** sem abrir Safari nem depender de PC ou web.

> **Dica (Modo Desenvolvedor no iOS):** Em versões recentes do iOS, caso apareça aviso de *Modo Desenvolvedor necessário*, ative em **Ajustes -> Privacidade e Segurança -> Modo Desenvolvedor** e reinicie o iPhone.
