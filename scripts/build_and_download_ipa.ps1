$ErrorActionPreference = 'Continue'

$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

# Garante que git e gh estejam no PATH mesmo na mesma sessao pos-instalacao
$env:Path = "C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;" + $env:Path

$ghCmd = Get-Command gh -ErrorAction SilentlyContinue
$ghExe = if ($ghCmd) { $ghCmd.Source } elseif (Test-Path 'C:\Program Files\GitHub CLI\gh.exe') { 'C:\Program Files\GitHub CLI\gh.exe' } else { $null }
if (-not $ghExe) {
    throw 'GitHub CLI (gh.exe) nao encontrado. Instale com: winget install GitHub.cli'
}

Write-Host '=== 1/4 Verificando login no GitHub ===' -ForegroundColor Cyan
& $ghExe auth status 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Abrindo login oficial do GitHub no navegador...' -ForegroundColor Yellow
    & $ghExe auth login --web --git-protocol https --hostname github.com --scopes workflow
    if ($LASTEXITCODE -ne 0) {
        throw 'Login no GitHub cancelado ou falhou.'
    }
}
& $ghExe auth setup-git 2>$null

Write-Host '=== 2/4 Enviando projeto nativo iOS para o GitHub ===' -ForegroundColor Cyan
$hasRemote = $false
try {
    $null = git remote get-url origin 2>$null
    if ($LASTEXITCODE -eq 0) { $hasRemote = $true }
} catch {}

if (-not $hasRemote) {
    & $ghExe repo create nexofin-ios --private --source=. --remote=origin --push
    if ($LASTEXITCODE -ne 0) {
        throw 'Falha ao criar repositorio privado nexofin-ios no GitHub.'
    }
} else {
    $dirty = git status --porcelain
    if ($dirty) {
        git add .
        git commit -m 'Atualizacao NexoFin iOS'
    }
    git push -u origin main
    if ($LASTEXITCODE -ne 0) {
        throw 'Falha no git push para origin/main.'
    }
}

Write-Host '=== 3/4 Compilando NexoFin-iOS.ipa no macOS (GitHub Actions) ===' -ForegroundColor Cyan
Start-Sleep -Seconds 4
$runId = $null
for ($i = 0; $i -lt 15; $i++) {
    $runsJson = & $ghExe run list --workflow build-ios-ipa.yml --branch main --limit 1 --json databaseId,status 2>$null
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
    Write-Host 'Disparando workflow Build NexoFin iOS IPA manualmente...'
    & $ghExe workflow run build-ios-ipa.yml --ref main
    Start-Sleep -Seconds 5
    $runs = (& $ghExe run list --workflow build-ios-ipa.yml --branch main --limit 1 --json databaseId | ConvertFrom-Json)
    $runId = $runs[0].databaseId
}

if (-not $runId) {
    throw 'Nao foi possivel localizar a execucao do workflow no GitHub Actions.'
}

Write-Host "Acompanhe o build macOS (Run ID: $runId)..." -ForegroundColor Green
& $ghExe run watch $runId --exit-status
if ($LASTEXITCODE -ne 0) {
    throw "O build no macOS falhou. Veja os detalhes no GitHub Actions (Run $runId)."
}

Write-Host '=== 4/4 Baixando NexoFin-iOS.ipa ===' -ForegroundColor Cyan
$outDir = Join-Path $Root 'release-ipa'
if (Test-Path $outDir) {
    Remove-Item -Recurse -Force $outDir
}
New-Item -ItemType Directory -Path $outDir | Out-Null

& $ghExe run download $runId --name NexoFin-iOS-ipa --dir $outDir
if ($LASTEXITCODE -ne 0) {
    throw 'Falha ao baixar o artifact NexoFin-iOS-ipa.'
}

$ipaFile = Get-ChildItem -Path $outDir -Recurse -Filter '*.ipa' | Select-Object -First 1
if (-not $ipaFile) {
    throw 'Arquivo .ipa nao encontrado dentro de release-ipa.'
}

Write-Host ''
Write-Host "SUCESSO! Arquivo pronto em: $($ipaFile.FullName)" -ForegroundColor Green
Start-Process explorer.exe "/select,`"$($ipaFile.FullName)`""

$sideloadlyPaths = @(
    "$env:LOCALAPPDATA\Sideloadly\Sideloadly.exe",
    "$env:ProgramFiles\Sideloadly\Sideloadly.exe",
    "${env:ProgramFiles(x86)}\Sideloadly\Sideloadly.exe"
)
$sideloadlyExe = $sideloadlyPaths | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($sideloadlyExe) {
    Write-Host 'Abrindo Sideloadly... Arraste o NexoFin-iOS.ipa, entre com seu Apple ID e clique em Start.' -ForegroundColor Cyan
    Start-Process $sideloadlyExe
}
