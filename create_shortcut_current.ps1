$WshShell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$proj = $PSScriptRoot
$bat = Join-Path $proj 'launch_local.bat'
$lnk = Join-Path $desktop 'NST.lnk'
$Shortcut = $WshShell.CreateShortcut($lnk)
# Use wscript to run the VBS wrapper which launches the batch hidden
$vbs = Join-Path $proj 'launch_local.vbs'
if (Test-Path $vbs) {
	$Shortcut.TargetPath = "$env:windir\system32\wscript.exe"
	$Shortcut.Arguments = '"' + $vbs + '"'
} else {
	# fallback to running the batch via cmd (visible)
	$Shortcut.TargetPath = "cmd.exe"
	$Shortcut.Arguments = '/c start "" "' + $bat + '"'
}
$Shortcut.WorkingDirectory = $proj
$icon = Join-Path $proj 'public\logo_4k.png'
if (Test-Path $icon) { $Shortcut.IconLocation = $icon } else { $Shortcut.IconLocation = $bat }
$Shortcut.Description = "Nagarajan Agencies Estimate Manager"
$Shortcut.Save()
Write-Output "Created shortcut: $lnk"
