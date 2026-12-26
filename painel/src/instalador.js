// Instalador unico (.bat) que o painel entrega a cada cliente.
// O cmd le so o comeco; o resto e PowerShell. Nao usar crase nem ${ dentro dos textos.
const MODELO = String.raw`@echo off
set "GUIVI=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:GUIVI); iex $t.Substring($t.LastIndexOf('#PS#')+4)"
pause
exit /b
#PS#
$ErrorActionPreference = 'Stop'
$endereco = '__ENDERECO__'

$ini = Join-Path $env:APPDATA 'MicroSIP\MicroSIP.ini'
$proc = Get-Process microsip -ErrorAction SilentlyContinue | Select-Object -First 1
$exe = if ($proc) { $proc.Path }
if (-not (Test-Path -LiteralPath $ini) -and $exe) { $ini = Join-Path (Split-Path $exe) 'MicroSIP.ini' }
if (-not (Test-Path -LiteralPath $ini)) { Write-Host 'MicroSIP nao encontrado. Instale, abra uma vez e rode de novo.'; return }

# O MicroSIP regrava as configuracoes ao fechar, entao precisa fechar antes
if ($proc) {
    & $exe /exit
    for ($i = 0; $i -lt 20 -and (Get-Process microsip -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 }
    if (Get-Process microsip -ErrorAction SilentlyContinue) { Write-Host 'Feche o MicroSIP (menu > Exit) e rode de novo.'; return }
}

# 1) Agenda automatica
Copy-Item -LiteralPath $ini -Destination "$ini.bak" -Force
Add-Type -Namespace Guivi -Name Ini -MemberDefinition '[DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool WritePrivateProfileString(string s, string k, string v, string f);'
if (-not [Guivi.Ini]::WritePrivateProfileString('Settings', 'usersDirectory', $endereco, $ini)) { Write-Host 'Nao foi possivel gravar a configuracao.'; return }

# 2) Botoes Transferir e Retorno
$pasta = Join-Path $env:LOCALAPPDATA 'GuiviTelecom'
New-Item -ItemType Directory -Force $pasta | Out-Null
$script = Join-Path $pasta 'transferir.ps1'
@'
param([string]$Link)
if ($Link -match '\Aguivi-transfer:([0-9]{2,6})\z') { $codigo = "*1$($Matches[1])" }
elseif ($Link -match '\Aguivi-transfer:retorno\z') { $codigo = '*21#' }
else { exit 1 }
$proc = Get-Process microsip -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $proc) { exit 2 }
& $proc.Path "/dtmf:$codigo"
'@ | Set-Content -LiteralPath $script -Encoding ASCII

$chave = 'HKCU:\Software\Classes\guivi-transfer'
New-Item -Path "$chave\shell\open\command" -Force | Out-Null
Set-Item -Path $chave -Value 'URL:Transferencia Guivi Telecom'
New-ItemProperty -Path $chave -Name 'URL Protocol' -Value '' -Force | Out-Null
$ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$comando = '"{0}" -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{1}" "%1"' -f $ps, $script
Set-Item -Path "$chave\shell\open\command" -Value $comando

if ($exe) { Start-Process $exe }
Write-Host 'Pronto! A agenda agora se atualiza sozinha neste computador.'
`;

export const instalador = (endereco) => MODELO.replace('__ENDERECO__', () => endereco).replace(/\r?\n/g, '\r\n');
