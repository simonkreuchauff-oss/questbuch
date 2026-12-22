# =====================================================================
#  Questbuch – Schlüssel für die Erinnerungen (Push) erzeugen
#  Einmal in PowerShell ausführen. Die Ausgabe bleibt auf deinem Rechner.
#  Den geheimen Teil NUR bei Supabase eintragen, nie in eine Datei im Repository.
# =====================================================================
$ErrorActionPreference = 'Stop'
function ConvertTo-B64Url([byte[]]$b) { [Convert]::ToBase64String($b).TrimEnd('=').Replace('+', '-').Replace('/', '_') }

$ec = [System.Security.Cryptography.ECDsa]::Create([System.Security.Cryptography.ECCurve+NamedCurves]::nistP256)
$p = $ec.ExportParameters($true)
$x = ConvertTo-B64Url $p.Q.X
$y = ConvertTo-B64Url $p.Q.Y
$d = ConvertTo-B64Url $p.D
$public = ConvertTo-B64Url ([byte[]](@(4) + $p.Q.X + $p.Q.Y))
$keys = '{"publicKey":{"kty":"EC","crv":"P-256","x":"' + $x + '","y":"' + $y + '"},"privateKey":{"kty":"EC","crv":"P-256","x":"' + $x + '","y":"' + $y + '","d":"' + $d + '"}}'
$rnd = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($rnd)
$cron = ConvertTo-B64Url $rnd

Write-Host ''
Write-Host '1) Öffentlicher Schlüssel, kommt in config.js als vapidPublicKey:' -ForegroundColor Yellow
Write-Host $public
Write-Host ''
Write-Host '2) Secret VAPID_KEYS für Supabase (geheim!):' -ForegroundColor Yellow
Write-Host $keys
Write-Host ''
Write-Host '3) Secret CRON_SECRET für Supabase und den Zeitplan (geheim!):' -ForegroundColor Yellow
Write-Host $cron
Write-Host ''
