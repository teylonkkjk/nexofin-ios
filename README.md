# RS Finance — App Financeiro Pessoal Nativo para Android, Xiaomi e iPhone

Aplicativo financeiro pessoal completo construído com **React + TypeScript + Capacitor (`android/` e `ios/App`)**, iniciando **100% limpo com os seus dados reais (zero dados fictícios)** e pronto para gerar tanto o **`.apk` universal para Android (Xiaomi, Samsung, Motorola, Pixel)** quanto o **`.ipa` para iPhone**.

## Instalação nativa no Android / Xiaomi (`.apk`)

Consulte o guia completo em [INSTALAR_APK_ANDROID.md](INSTALAR_APK_ANDROID.md):
- Workflow automático gratuito no Ubuntu: [`.github/workflows/build-android-apk.yml`](.github/workflows/build-android-apk.yml) (gera `RS-Finance-Android.apk`).
- Script 1-clique no Windows: [`publicar-e-gerar-apk.bat`](publicar-e-gerar-apk.bat) — envia para o GitHub, compila e baixa o `release-apk\RS-Finance-Android.apk` pronto para instalar em qualquer Android (MIUI/HyperOS, One UI, Android 8.0+).

## Instalação nativa no iPhone 16 (`.ipa`)

Consulte o guia completo em [INSTALAR_IPA_IPHONE.md](INSTALAR_IPA_IPHONE.md):
- Workflow automático gratuito no macOS: [`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml) (gera `NexoFin-iOS.ipa`).
- Instalação direta via USB no Windows com **Sideloadly** usando seu Apple ID comum (sem Mac, sem jailbreak, funciona 100% offline no iPhone).

## Recursos Inclusos

- **100% Seus Dados Reais:** inicia zerado (`R$ 0,00`), sem lançamentos, saldos, dívidas ou tetos fictícios — você cadastra sua primeira conta e seus valores reais no assistente inicial ou direto no botão `+`.
- **Início & Saúde Financeira (0–100):** Nota em 5 pilares (Poupança, Reserva de Emergência, Crédito & Dívidas, Regra 50/30/20, Contas em Dia), plano de ação, pendências do mês e indicador **"Gasto seguro por dia"**.
- **Extrato Completo & Recorrências:** Lançamento rápido (`+`) com Pix, Débito, Crédito (`1x` a `48x`), Boleto, Dinheiro e Transferências entre contas; fixos mensais/semanais/anuais automáticos; importação **CSV / OFX** com detecção de duplicidades e exportação/compartilhamento CSV nativo.
- **Cartões de Crédito & Parcelas:** Fechamento automático de fatura, divisão exata de centavos nas parcelas, limite real livre (descontando parcelas futuras), previsão das próximas 5 faturas e quitação em 1 toque.
- **Planejamento:** Regra **50/30/20** customizável, tetos por categoria, **Metas & Cofrinhos**, simulador de **Quitação de Dívidas (Avalanche vs Bola de Neve)** e **Projeção 12 Meses**.
- **Patrimônio, Investimentos & Privacidade:** Contas, carteira de investimentos, **Simulador de Juros Compostos**, **PIN de 4 dígitos**, máscara de privacidade e backup/restauração completa em **JSON**.

## Scripts Locais

```powershell
npm run typecheck    # Verificação estrita TypeScript
npm run test         # Testes automatizados Vitest
npm run build        # Gera bundle de produção em dist/
npx cap sync android # Sincroniza dist/ para o projeto Android em android/
npx cap sync ios     # Sincroniza dist/ para o projeto Xcode em ios/App
```
