param(
  [string]$RpcUrl = $env:GENLAYER_STUDIONET_RPC_URL,
  [string]$DashboardUrl = $env:NEXT_PUBLIC_DASHBOARD_URL,
  [string]$ProjectName = "GenLayer Consensus Watch"
)

$ErrorActionPreference = "Stop"

if (-not $RpcUrl) {
  throw "GENLAYER_STUDIONET_RPC_URL is required. Set it in your environment or pass -RpcUrl."
}

if (-not $DashboardUrl) {
  $DashboardUrl = "local"
}

$contractPath = Join-Path $PSScriptRoot "..\contracts\consensus_watch_registry.py"

if (-not (Test-Path $contractPath)) {
  throw "Contract file not found: $contractPath"
}

Write-Host "Deploying ConsensusWatchRegistry to Studionet..."
Write-Host "RPC: $RpcUrl"
Write-Host "Dashboard URL: $DashboardUrl"

genlayer deploy --contract $contractPath --rpc $RpcUrl --args $ProjectName $DashboardUrl
