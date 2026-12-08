$ErrorActionPreference = 'Continue'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

# Garante que git, gh e keytool estejam no PATH mesmo na mesma sessao
$env:Path = "C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;" + $env:Path
if ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME 'bin'))) {
    $env:Path = (Join-Path $env:JAVA_HOME 'bin') + ";" + $env:Path
}

$ghCmd = Get-Command gh -ErrorAction SilentlyContinue
$ghExe = if ($ghCmd) { $ghCmd.Source } elseif (Test-Path 'C:\Program Files\GitHub CLI\gh.exe') { 'C:\Program Files\GitHub CLI\gh.exe' } else { $null }
if (-not $ghExe) {
    throw 'GitHub CLI (gh.exe) nao encontrado. Instale com: winget install GitHub.cli'
}

Write-Host '=== 1/5 Verificando login no GitHub ===' -ForegroundColor Cyan
& $ghExe auth status 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Abrindo login oficial do GitHub no navegador...' -ForegroundColor Yellow
    & $ghExe auth login --web --git-protocol https --hostname github.com --scopes workflow
    if ($LASTEXITCODE -ne 0) {
        throw 'Login no GitHub cancelado ou falhou.'
    }
}
& $ghExe auth setup-git 2>$null

Write-Host '=== 2/5 Preparando assinatura persistente do APK ===' -ForegroundColor Cyan
$keystoreDir = Join-Path $Root '.keystore'
$keystoreFile = Join-Path $keystoreDir 'nexofin-release.jks'
$keystoreMetaFile = Join-Path $keystoreDir 'keystore.json'

$secretsJson = & $ghExe secret list --json name 2>$null
$existingSecrets = @()
if ($secretsJson) {
    $existingSecrets = ($secretsJson | ConvertFrom-Json) | ForEach-Object { $_.name }
}
$hasRemoteSecrets = (
    ($existingSecrets -contains 'NEXOFIN_ANDROID_KEYSTORE_B64') -and
    ($existingSecrets -contains 'NEXOFIN_ANDROID_STORE_PASS') -and
    ($existingSecrets -contains 'NEXOFIN_ANDROID_KEY_ALIAS') -and
    ($existingSecrets -contains 'NEXOFIN_ANDROID_KEY_PASS')
)

if (-not $hasRemoteSecrets) {
    $keytoolCmd = Get-Command keytool -ErrorAction SilentlyContinue
    if ($keytoolCmd) {
        if (-not (Test-Path $keystoreDir)) {
            New-Item -ItemType Directory -Path $keystoreDir | Out-Null
        }
        if ((-not (Test-Path $keystoreFile)) -or (-not (Test-Path $keystoreMetaFile))) {
            $rngBytes = New-Object byte[] 18
            [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($rngBytes)
            $genPass = [Convert]::ToBase64String($rngBytes).Replace('/', 'A').Replace('+', 'B').Replace('=', '')
            $meta = @{
                storePass = $genPass
                keyAlias = 'nexofin'
                keyPass = $genPass
            }
            $meta | ConvertTo-Json | Set-Content -Path $keystoreMetaFile -Encoding UTF8
            if (Test-Path $keystoreFile) {
                Remove-Item -Force $keystoreFile
            }
            & $keytoolCmd.Source -genkeypair -v `
                -keystore $keystoreFile `
                -alias $meta.keyAlias `
                -keyalg RSA `
                -keysize 2048 `
                -validity 10000 `
                -storepass $meta.storePass `
                -keypass $meta.keyPass `
                -dname 'CN=NexoFin, OU=Mobile, O=NexoFin, L=SaoPaulo, ST=SP, C=BR'
            if ($LASTEXITCODE -ne 0) {
                throw 'Falha ao gerar keystore Android com keytool.'
            }
        } else {
            $meta = Get-Content -Path $keystoreMetaFile -Raw | ConvertFrom-Json
        }

        $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keystoreFile))
        $b64 | & $ghExe secret set NEXOFIN_ANDROID_KEYSTORE_B64
        $meta.storePass | & $ghExe secret set NEXOFIN_ANDROID_STORE_PASS
        $meta.keyAlias | & $ghExe secret set NEXOFIN_ANDROID_KEY_ALIAS
        $meta.keyPass | & $ghExe secret set NEXOFIN_ANDROID_KEY_PASS
        Write-Host 'Chave de assinatura configurada nos Secrets do GitHub (updates futuros manterao seus dados).' -ForegroundColor Green
    } else {
        Write-Host 'Aviso: keytool nao encontrado; o build usara assinatura padrao de depuracao.' -ForegroundColor Yellow
    }
} else {
    Write-Host 'Secrets de assinatura Android ja configurados no GitHub.' -ForegroundColor Green
}

Write-Host '=== 3/5 Enviando projeto Android/iOS para o GitHub ===' -ForegroundColor Cyan
$hasRemote = $false
try {
    $null = git remote get-url origin 2>$null
    if ($LASTEXITCODE -eq 0) { $hasRemote = $true }
} catch {}

if (-not $hasRemote) {
    & $ghExe repo create nexofin-ios --private --source=. --remote=origin --push
    if ($LASTEXITCODE -ne 0) {
        throw 'Falha ao criar repositorio privado no GitHub.'
    }
} else {
    $dirty = git status --porcelain
    if ($dirty) {
        git add .
        git commit -m 'Atualizacao RS Finance Android e iOS'
    }
    git push -u origin main
    if ($LASTEXITCODE -ne 0) {
        throw 'Falha no git push para origin/main.'
    }
}

Write-Host '=== 4/5 Compilando RS-Finance-Android.apk no GitHub Actions ===' -ForegroundColor Cyan
Start-Sleep -Seconds 4
$runId = $null
for ($i = 0; $i -lt 15; $i++) {
    $runsJson = & $ghExe run list --workflow build-android-apk.yml --branch main --limit 1 --json databaseId,status 2>$null
    if ($runsJson) {
        $runs = $runsJson | ConvertFrom-Json
        if ($runs.Count -gt 0) {
            $runId = $runs[0].databaseId
            break
        }
    }
    Start-Sleep -Seconds 2
}

if (-not $runId) {
    Write-Host 'Disparando workflow Build RS Finance Android APK manualmente...'
    & $ghExe workflow run build-android-apk.yml --ref main
    Start-Sleep -Seconds 5
    $runs = (& $ghExe run list --workflow build-android-apk.yml --branch main --limit 1 --json databaseId | ConvertFrom-Json)
    $runId = $runs[0].databaseId
}

if (-not $runId) {
    throw 'Nao foi possivel localizar a execucao do workflow no GitHub Actions.'
}

Write-Host "Acompanhe o build Android (Run ID: $runId)..." -ForegroundColor Green
& $ghExe run watch $runId --exit-status
if ($LASTEXITCODE -ne 0) {
    throw "O build Android falhou. Veja os detalhes no GitHub Actions (Run $runId)."
}

Write-Host '=== 5/5 Baixando RS-Finance-Android.apk ===' -ForegroundColor Cyan
$outDir = Join-Path $Root 'release-apk'
if (Test-Path $outDir) {
    Remove-Item -Recurse -Force $outDir
}
New-Item -ItemType Directory -Path $outDir | Out-Null

& $ghExe run download $runId --name RS-Finance-Android-apk --dir $outDir
if ($LASTEXITCODE -ne 0) {
    throw 'Falha ao baixar o artifact RS-Finance-Android-apk.'
}

$apkFile = Get-ChildItem -Path $outDir -Recurse -Filter '*.apk' | Select-Object -First 1
if (-not $apkFile) {
    throw 'Arquivo .apk nao encontrado dentro de release-apk.'
}

Write-Host ''
Write-Host "SUCESSO! APK universal pronto em: $($apkFile.FullName)" -ForegroundColor Green
Start-Process explorer.exe "/select,`"$($apkFile.FullName)`""
