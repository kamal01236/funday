# Lets other computers on the same network reach Fun Day inside WSL. Run by `make share` as Windows admin.
# It forwards one port on this computer's network address to localhost, which WSL already relays,
# and opens that port to the local network only. `make unshare` undoes both.
param([string]$Ip, [int]$Port = 3000, [switch]$Off)
$ErrorActionPreference = 'Stop'
try {
    $rule = "Fun Day (port $Port)"
    # Clear anything set up earlier; the computer's address may have changed since.
    netsh interface portproxy show v4tov4 | ForEach-Object {
        if ($_ -match "^(\S+)\s+$Port\s+127\.0\.0\.1\s+$Port\s*$") {
            netsh interface portproxy delete v4tov4 listenaddress=$($Matches[1]) listenport=$Port | Out-Null
        }
    }
    Get-NetFirewallRule -DisplayName $rule -ErrorAction SilentlyContinue | Remove-NetFirewallRule
    if (-not $Off) {
        if (-not $Ip) { throw 'No network address given.' }
        netsh interface portproxy add v4tov4 listenaddress=$Ip listenport=$Port connectaddress=127.0.0.1 connectport=$Port | Out-Null
        if ($LASTEXITCODE) { throw 'Windows refused to forward the port.' }
        New-NetFirewallRule -DisplayName $rule -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port -RemoteAddress LocalSubnet -Profile Private, Domain | Out-Null
    }
    exit 0
} catch {
    Write-Host $_ -ForegroundColor Red
    Start-Sleep -Seconds 8
    exit 1
}
