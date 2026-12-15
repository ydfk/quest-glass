$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"
$BackendDir = Join-Path $Root "backend"
$WebDistDir = Join-Path $BackendDir "internal\webdist\dist"

Write-Host "[1/3] 构建前端静态产物..." -ForegroundColor Cyan
pnpm --dir $FrontendDir build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "[2/3] 同步前端产物到 Go embed 目录..." -ForegroundColor Cyan
if (Test-Path $WebDistDir) {
  Get-ChildItem -Path $WebDistDir -Force | Where-Object { $_.Name -ne ".gitkeep" } | Remove-Item -Recurse -Force
}
Copy-Item -Path (Join-Path $FrontendDir "dist\*") -Destination $WebDistDir -Recurse -Force

Write-Host "[3/3] 编译单二进制可执行文件..." -ForegroundColor Cyan
$OutBin = Join-Path $Root "questglass.exe"
go -C $BackendDir build -trimpath -ldflags="-s -w" -o $OutBin ./cmd
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "构建完成: $OutBin" -ForegroundColor Green
