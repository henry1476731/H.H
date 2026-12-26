# Copies every skill in this folder to the place HelloHenry reads user rules from.
# Run after adding or editing a skill:  powershell -ExecutionPolicy Bypass -File install.ps1
$target = Join-Path $HOME '.hello-henry\rules'
New-Item -ItemType Directory -Force $target | Out-Null
Get-ChildItem $target -Filter *.md | Remove-Item
Get-ChildItem $PSScriptRoot -Filter *.md | Where-Object Name -ne 'README.md' | Copy-Item -Destination $target
Get-ChildItem $target -Filter *.md | ForEach-Object { "installed $($_.Name)" }
