# Como gerar e instalar o app nativo (`.apk`) em qualquer Android (Xiaomi, Samsung, Motorola, Pixel)

O **RS Finance** agora também possui projeto nativo **Android (Capacitor `android/` — Android 8.0+ / API 26+)**, **100% offline** e compatível com **Xiaomi (MIUI / HyperOS)**, Samsung (One UI), Motorola, Realme, Pixel e demais aparelhos Android.

---

## Opção 1 — Gerar e baixar o `RS-Finance-Android.apk` com 1 clique

1. Dê duplo clique em [`publicar-e-gerar-apk.bat`](publicar-e-gerar-apk.bat) (ou execute `powershell -File scripts\build_and_download_apk.ps1`).
2. O script faz tudo automaticamente:
   - verifica seu login no **GitHub CLI (`gh`)**;
   - gera (apenas na primeira vez) uma chave de assinatura persistente em `.keystore/` e envia para os *Secrets* do repositório, garantindo que atualizações futuras do APK mantenham todos os seus dados locais salvos no celular;
   - envia o código para `main` e acompanha a compilação no GitHub Actions ([`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml));
   - baixa o arquivo **`RS-Finance-Android.apk`** para a pasta `release-apk\`.

---

## Opção 2 — Como instalar o `RS-Finance-Android.apk` no celular

Envie o arquivo `release-apk\RS-Finance-Android.apk` para o celular (via cabo USB, WhatsApp para você mesmo, Telegram ou Google Drive) e toque nele para instalar.

### No Xiaomi (MIUI / HyperOS)
1. Ao tocar no `RS-Finance-Android.apk` pelo gerenciador **Arquivos**, WhatsApp ou Chrome, se aparecer o aviso de segurança:
   - toque em **Configurações** -> ative **Permitir desta fonte** (ou **Instalar apps desconhecidos**);
   - aguarde a contagem de 10 segundos da MIUI/HyperOS e confirme **OK**.
2. Se o **Google Play Protect** perguntar *"App desconhecido"* (normal para APKs pessoais fora da Play Store), toque em **Mais detalhes -> Instalar assim mesmo**.
3. Se a MIUI tentar escurecer as cores automaticamente, o RS Finance já bloqueia `forceDarkAllowed` nativamente para preservar o tema original escuro/claro.

### No Samsung, Motorola, Pixel e outros Android
1. Toque no `RS-Finance-Android.apk` -> se solicitado, ative **Permitir desta fonte** para o app usado (Meus Arquivos / Files / Chrome / WhatsApp).
2. Toque em **Instalar** (e em **Instalar assim mesmo** caso o Play Protect exiba o aviso de app fora da loja).
3. Pronto! O ícone **RS Finance** aparecerá na sua gaveta de apps e funcionará **100% offline** com suporte completo ao gesto/botão Voltar e compartilhamento nativo de backups JSON e extratos CSV.

---

## Opção 3 — Instalar direto pelo Chrome (PWA sem baixar APK)

1. Abra o link do **RS Finance** (GitHub Pages ou rede local via `iniciar-no-iphone.bat`) no **Google Chrome** do Android.
2. Toque no menu **`⋮`** (canto superior direito) -> **Instalar aplicativo** (ou use o botão **"Instalar App Agora (Android)"** dentro do ícone de QR Code do app).
