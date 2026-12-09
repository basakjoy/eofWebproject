$ErrorActionPreference = 'Stop'

function New-DockerSecret {
  $bytes = New-Object byte[] 32
  $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $generator.GetBytes($bytes)
  } finally {
    $generator.Dispose()
  }
  return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

$envPath = Join-Path $PSScriptRoot '.env'
if (-not (Test-Path $envPath)) {
  @(
    'POSTGRES_USER=eofweb'
    'POSTGRES_DB=empire_forex'
    "POSTGRES_PASSWORD=$(New-DockerSecret)"
    "REDIS_PASSWORD=$(New-DockerSecret)"
    "JWT_SECRET=$(New-DockerSecret)"
    "NEXTAUTH_SECRET=$(New-DockerSecret)"
    'CORS_ORIGIN=http://localhost:8080,http://127.0.0.1:8080'
    'FRONTEND_URL=http://localhost:8080'
  ) | Set-Content -Path $envPath -Encoding ASCII
  Write-Host 'Created frontend/.env with local-only generated secrets.'
}

$envContent = Get-Content -Path $envPath -Raw
foreach ($key in @('POSTGRES_PASSWORD', 'REDIS_PASSWORD', 'JWT_SECRET', 'NEXTAUTH_SECRET')) {
  if ($envContent -notmatch "(?m)^$key=.+$") {
    throw "Add a non-empty $key entry to frontend/.env before starting Docker."
  }
}

Push-Location $PSScriptRoot
try {
  & docker compose up --build -d
  if ($LASTEXITCODE -ne 0) {
    throw 'Docker Compose failed to start. Check the output above.'
  }
} finally {
  Pop-Location
}

Write-Host ''
Write-Host 'Local app: http://localhost:8080'
Write-Host 'Public Quick Tunnel URL: run docker compose logs -f cloudflared from frontend/.'
Write-Host 'Keep this computer, Docker, and its internet connection running while sharing the link.'
