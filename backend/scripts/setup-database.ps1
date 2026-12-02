param([int]$DatabasePort = 5432)
$ErrorActionPreference = 'Stop'
if ($DatabasePort -lt 1 -or $DatabasePort -gt 65535) { throw 'Invalid database port.' }
Push-Location (Join-Path $PSScriptRoot '..')
try {
    Write-Host 'Only merchant_intelligence and merchant_intelligence_app will be prepared.'
    $adminSecure = Read-Host 'PostgreSQL postgres administrator password (hidden; never sent to chat)' -AsSecureString
    $adminCredential = [System.Net.NetworkCredential]::new('', $adminSecure)
    try {
        $payload = @{ password = $adminCredential.Password; port = $DatabasePort } | ConvertTo-Json -Compress
        $payload | node scripts/bootstrap.js
        if ($LASTEXITCODE -ne 0) { throw 'Database setup failed. See the safe error code above; no password needs to be shared.' }
    } finally {
        $payload = $null
        $adminCredential = $null
        $adminSecure.Dispose()
    }
} finally { Pop-Location }
