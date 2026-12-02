# Como gerar e instalar o app nativo (.ipa) no seu iPhone 16 via USB

O **NexoFin** já está estruturado como aplicativo nativo **iOS (Capacitor + Xcode / Swift Package Manager em `ios/App`)**, **100% limpo sem dados fictícios** e pronto para rodar offline no seu **iPhone 16** sem depender de navegador ou servidor web.

---

## Passo 1 — Gerar e baixar o `NexoFin-iOS.ipa` com 1 clique

1. Dê duplo clique em [`publicar-e-gerar-ipa.bat`](publicar-e-gerar-ipa.bat) (ou execute `powershell -File scripts\build_and_download_ipa.ps1`).
2. Na primeira execução, o **GitHub CLI (`gh`)** abrirá seu navegador para você confirmar o **login oficial na sua conta GitHub**.
3. Depois disso, o script faz tudo sozinho:
   - cria o repositório privado `nexofin-ios` no seu GitHub e envia o código (`main`);
   - acompanha a compilação nativa no **macOS (`macos-latest`)** via [`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml);
   - baixa o arquivo **`NexoFin-iOS.ipa`** direto para a pasta `release-ipa\` e abre o **Sideloadly** automaticamente.

---

## Passo 2 — Instalar no iPhone 16 conectado via USB (Sideloadly)

1. Conecte o **iPhone 16** via cabo USB e toque em **"Confiar neste computador"** no iPhone.
2. No **Sideloadly**:
   - Em **iDevice**, selecione seu `iPhone` conectado no USB;
   - Arraste o arquivo **`release-ipa\NexoFin-iOS.ipa`** para o campo **IPA**;
   - Informe seu **Apple ID** (pode ser Apple ID gratuito comum) e clique em **Start** (confirme o código 2FA se a Apple pedir).
3. No **iPhone 16** (apenas na primeira vez):
   - Abra **Ajustes -> Geral -> Gestão de VPN e Dispositivo**, toque no seu Apple ID e toque em **Confiar**.
   - Se o iOS pedir *Modo Desenvolvedor*, ative em **Ajustes -> Privacidade e Segurança -> Modo Desenvolvedor**.
4. Pronto! O ícone nativo **NexoFin** aparecerá na tela inicial do seu iPhone 16 e funcionará **100% offline**.
