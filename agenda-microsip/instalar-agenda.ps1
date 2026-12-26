# Coloca os contatos do ramais.csv na agenda do MicroSIP.
# Contatos que ja existem sao mantidos; o mesmo ramal so tem o nome atualizado.
param(
    [string]$Lista = (Join-Path $PSScriptRoot 'ramais.csv'),
    [string]$Destino  # apenas para teste: grava em outro arquivo e nao mexe no MicroSIP
)
$ErrorActionPreference = 'Stop'

# Le o CSV salvo como UTF-8 ou como CSV comum do Excel (ANSI)
if (-not (Test-Path -LiteralPath $Lista)) { throw "Arquivo nao encontrado: $Lista" }
$bytes = [IO.File]::ReadAllBytes($Lista)
try { $texto = (New-Object Text.UTF8Encoding($false, $true)).GetString($bytes) }
catch { $texto = [Text.Encoding]::GetEncoding(1252).GetString($bytes) }
$texto = $texto.TrimStart([char]0xFEFF)
$sep = if (($texto -split "`n")[0].Contains(';')) { ';' } else { ',' }
$linhas = @($texto | ConvertFrom-Csv -Delimiter $sep | Where-Object { $_.nome -or $_.ramal })
if ($linhas.Count -eq 0) { throw "Nenhum contato no arquivo. Preencha as colunas nome e ramal em $Lista" }
$ruins = @($linhas | Where-Object { -not "$($_.nome)".Trim() -or -not "$($_.ramal)".Trim() })
if ($ruins.Count) { throw "$($ruins.Count) linha(s) sem nome ou sem ramal. Corrija e rode de novo." }
$rep = @($linhas | Group-Object { $_.ramal.Trim() } | Where-Object Count -gt 1)
if ($rep.Count) { throw "Ramal repetido na lista: $(($rep.Name) -join ', ')" }

$teste = [bool]$Destino
if (-not $teste) { $Destino = Join-Path $env:APPDATA 'MicroSIP\Contacts.xml' }
$pasta = Split-Path -Parent $Destino
if (-not (Test-Path -LiteralPath $pasta)) { throw "MicroSIP nao encontrado neste usuario. Instale e abra o MicroSIP uma vez." }

# O MicroSIP regrava a agenda ao fechar, entao precisa estar fechado
$exe = $null
if (-not $teste) {
    $proc = Get-Process microsip -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($proc) {
        $exe = $proc.Path
        & $exe /exit
        for ($i = 0; $i -lt 20 -and (Get-Process microsip -ErrorAction SilentlyContinue); $i++) { Start-Sleep -Milliseconds 500 }
        if (Get-Process microsip -ErrorAction SilentlyContinue) { throw "Feche o MicroSIP (menu > Exit) e rode de novo." }
    }
}

$xml = New-Object Xml.XmlDocument
if ((Test-Path -LiteralPath $Destino) -and (Get-Item -LiteralPath $Destino).Length -gt 0) {
    $xml.Load($Destino)
    Copy-Item -LiteralPath $Destino -Destination "$Destino.$(Get-Date -Format 'yyyyMMdd-HHmmss').bak"
} else {
    $xml.LoadXml('<?xml version="1.0"?><contacts></contacts>')
}

$campos = 'name','number','firstname','lastname','phone','mobile','email','address','city','state','zip','comment','id','info','presence','starred','directory'
$novos = 0; $atualizados = 0
foreach ($l in $linhas) {
    $nome = $l.nome.Trim(); $ramal = $l.ramal.Trim()
    $c = $xml.DocumentElement.SelectNodes('contact') | Where-Object { $_.GetAttribute('number') -eq $ramal } | Select-Object -First 1
    if ($c) { $atualizados++ }
    else {
        $c = $xml.CreateElement('contact')
        foreach ($k in $campos) { $c.SetAttribute($k, '') }
        foreach ($k in 'presence','starred','directory') { $c.SetAttribute($k, '0') }
        $c.SetAttribute('number', $ramal)
        [void]$xml.DocumentElement.AppendChild($c)
        $novos++
    }
    $c.SetAttribute('name', $nome)
    $c.SetAttribute('firstname', $nome)
}
$xml.Save($Destino)
Write-Host "Agenda atualizada: $novos novo(s), $atualizados atualizado(s)."
if ($exe) { Start-Process $exe }
