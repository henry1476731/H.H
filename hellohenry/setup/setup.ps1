# HelloHenry personal setup. Run after installing HelloHenry:
#   powershell -ExecutionPolicy Bypass -File setup.ps1
# It installs Ollama (the program that runs the AI model) if needed, downloads the model (about 8 GB),
# and sets up HelloHenry and its skills for this computer. Everything runs on this computer.
param([string]$BaseModel = 'gemma4:12b', [string]$Model = 'hellohenry')
$ErrorActionPreference = 'Stop'

function Find-Ollama {
	$cmd = Get-Command ollama -ErrorAction SilentlyContinue
	if ($cmd) { return $cmd.Source }
	$p = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
	if (Test-Path $p) { return $p }
	return $null
}

# 1. Graphics card. The model wants about 10 GB of graphics memory; with less it still works, slowly.
$vram = 0
try { $vram = [int]((& nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits 2>$null | Select-Object -First 1).Trim()) } catch { }
$ram = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
if ($vram -ge 11000) { $ctx = 65536; Write-Host "Graphics memory: $vram MB. Good." }
elseif ($vram -ge 7000) { $ctx = 16384; Write-Host "Graphics memory: $vram MB. The model will partly run on the processor and answer more slowly." }
else {
	$ctx = 8192
	Write-Host "No NVIDIA graphics card with enough memory was found (memory: $ram GB). The model will run on the processor only: expect slow answers."
	if ($ram -lt 16) { Write-Host "This computer has less than 16 GB of memory, which is too little for this model. Stopping."; exit 1 }
}

# 2. Ollama.
$ollama = Find-Ollama
if (-not $ollama) {
	Write-Host "Installing Ollama..."
	winget install --id Ollama.Ollama --silent --accept-package-agreements --accept-source-agreements | Out-Null
	Start-Sleep 5
	$ollama = Find-Ollama
	if (-not $ollama) { Write-Host "Ollama could not be installed automatically. Install it from https://ollama.com/download and run this script again."; exit 1 }
}
# make sure it is running
$up = $false
for ($i = 0; $i -lt 20 -and -not $up; $i++) {
	try { Invoke-RestMethod 'http://localhost:11434/api/version' -TimeoutSec 3 | Out-Null; $up = $true }
	catch { if ($i -eq 0) { Start-Process (Join-Path (Split-Path $ollama) 'ollama app.exe') -ErrorAction SilentlyContinue }; Start-Sleep 2 }
}
if (-not $up) { Write-Host "Ollama is installed but not answering. Start Ollama from the Start menu and run this script again."; exit 1 }

# 3. The model: download the base model, give it the HelloHenry name and persona.
$ErrorActionPreference = 'Continue'
Write-Host "Downloading the model (about 8 GB the first time)..."
& $ollama pull $BaseModel
if ($LASTEXITCODE -ne 0) { Write-Host "The model download failed. Check the internet connection and run this script again."; exit 1 }
$modelfile = Join-Path $env:TEMP 'hellohenry.Modelfile'
$text = (Get-Content (Join-Path $PSScriptRoot 'Modelfile') -Raw -Encoding UTF8) -replace '(?m)^FROM .*$', "FROM $BaseModel" -replace '(?m)^PARAMETER num_ctx .*$', "PARAMETER num_ctx $ctx"
[IO.File]::WriteAllText($modelfile, $text, (New-Object Text.UTF8Encoding $false))
& $ollama create $Model -f $modelfile | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host "The model could not be created."; exit 1 }
& $ollama rm $BaseModel | Out-Null   # only the extra name; the downloaded data stays in use
Remove-Item $modelfile -ErrorAction SilentlyContinue
$ErrorActionPreference = 'Stop'
Write-Host "Model ready: $Model"

# 4. HelloHenry settings.
$dir = Join-Path $env:APPDATA 'HelloHenry\User'
New-Item -ItemType Directory -Force $dir | Out-Null
$file = Join-Path $dir 'settings.json'
$settings = [ordered]@{}
if (Test-Path $file) {
	try { (Get-Content $file -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $settings[$_.Name] = $_.Value } }
	catch { Copy-Item $file "$file.bak" -Force; Write-Host "Existing settings could not be read; a copy was kept as settings.json.bak." }
}
$settings['helloHenry.models.default'] = "ollama/${Model}:latest"
$settings['helloHenry.chat.defaultMode'] = 'chat'
$settings['helloHenry.providers.ollama.numCtx'] = $ctx
[IO.File]::WriteAllText($file, ($settings | ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding $false))

# 5. Skills, with a note about this computer written for this user.
$rules = Join-Path $HOME '.hello-henry\rules'
New-Item -ItemType Directory -Force $rules | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'skills\*.md') $rules -Force
$python = Get-Command python -ErrorAction SilentlyContinue
$pythonLine = if ($python) { '- Python runs as `python`. Add `-X utf8` to every `python` command that prints Korean. Use the standard library; do not install packages unless the user asks.' } else { '- Python is not installed on this computer. Do not write `python` commands; say that the task needs Python.' }
$desktop = [Environment]::GetFolderPath('Desktop'); $documents = [Environment]::GetFolderPath('MyDocuments'); $downloads = Join-Path $HOME 'Downloads'
if (-not $desktop) { $desktop = Join-Path $HOME 'Desktop' }
if (-not $documents) { $documents = Join-Path $HOME 'Documents' }
$note = @"
---
description: Facts about this computer: where the user's folders are, which shell and programs are installed, and how to run commands on it.
---
# This computer

- Windows. The shell is PowerShell. Paths use backslashes; quote any path with spaces.
- The user's folders: Desktop ``$desktop``, Documents ``$documents``, Downloads ``$downloads``. When the user says "바탕화면" they mean the Desktop folder.
$pythonLine
- You are HelloHenry, running on a local model through Ollama on this computer.
- The model itself is offline, but you can reach the web with the tools ``web_search`` and ``fetch_url`` when they are in your tool list.

PowerShell notes:
- Chain commands with ``;``. ``&&`` does not work in this PowerShell.
- List a folder with ``Get-ChildItem``, find files with ``Get-ChildItem -Recurse -Filter "*.xlsx"``.
"@
[IO.File]::WriteAllText((Join-Path $rules 'this-computer.md'), $note, (New-Object Text.UTF8Encoding $false))

Write-Host "Done. Close HelloHenry if it is open, then start it again."
