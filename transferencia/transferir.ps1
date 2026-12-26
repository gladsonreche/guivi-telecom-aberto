# Recebe o clique do painel e digita os codigos da central na chamada em andamento.
#   guivi-transfer:101      -> *1101  (consulta o ramal; desligar conclui a transferencia)
#   guivi-transfer:retorno  -> *21#   (volta para a chamada)
param([string]$Link, [switch]$Simular)

# So ramais internos (2 a 6 digitos) ou o retorno; nada alem disso vai para o MicroSIP
if ($Link -match '\Aguivi-transfer:([0-9]{2,6})\z') { $codigo = "*1$($Matches[1])" }
elseif ($Link -match '\Aguivi-transfer:retorno\z') { $codigo = '*21#' }
else { exit 1 }

if ($Simular) { Write-Output "/dtmf:$codigo"; exit 0 }
$proc = Get-Process microsip -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $proc) { exit 2 }
& $proc.Path "/dtmf:$codigo"
