# Copia la configuración de Claude Code (MCP Playwright + skill probar-pwa) a su lugar.
# Uso: abre PowerShell en la carpeta finanzas-pwa y ejecuta:
#   powershell -ExecutionPolicy Bypass -File .\setup\instalar-herramientas.ps1

$root = Split-Path -Parent $PSScriptRoot
$src  = $PSScriptRoot

Copy-Item -Path (Join-Path $src "mcp.json") -Destination (Join-Path $root ".mcp.json") -Force

$skillDir = Join-Path $root ".claude\skills\probar-pwa"
New-Item -ItemType Directory -Force -Path $skillDir | Out-Null
Copy-Item -Path (Join-Path $src "probar-pwa\SKILL.md") -Destination (Join-Path $skillDir "SKILL.md") -Force

Write-Host "Listo:"
Write-Host "  $root\.mcp.json"
Write-Host "  $skillDir\SKILL.md"
Write-Host "Abre Claude Code en esta carpeta, acepta el servidor 'playwright' y verifica con /mcp."
