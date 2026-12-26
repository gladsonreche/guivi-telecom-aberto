# Ensina o Windows (somente este usuario) a abrir os links guivi-transfer: do painel.
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $env:LOCALAPPDATA 'GuiviTelecom'
New-Item -ItemType Directory -Force $pasta | Out-Null
$script = Join-Path $pasta 'transferir.ps1'
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'transferir.ps1') -Destination $script -Force

$chave = 'HKCU:\Software\Classes\guivi-transfer'
New-Item -Path "$chave\shell\open\command" -Force | Out-Null
Set-Item -Path $chave -Value 'URL:Transferencia Guivi Telecom'
New-ItemProperty -Path $chave -Name 'URL Protocol' -Value '' -Force | Out-Null
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
Set-Item -Path "$chave\shell\open\command" -Value "`"$ps`" -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" `"%1`""
Write-Host 'Pronto. O botao Transferir do painel ja funciona neste computador.'
