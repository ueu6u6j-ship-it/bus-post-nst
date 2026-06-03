$WshShell = New-Object -ComObject WScript.Shell
$Shortcut = $WshShell.CreateShortcut("$env:USERPROFILE\Desktop\NST.lnk")
$Shortcut.TargetPath = "wscript.exe"
$Shortcut.Arguments = """e:\NST\New folder\launch.vbs"""
$Shortcut.IconLocation = "e:\NST\New folder\public\logo.png"
$Shortcut.Description = "Nagarajan Agencies Estimate Manager"
$Shortcut.WorkingDirectory = "e:\NST\New folder"
$Shortcut.Save()
