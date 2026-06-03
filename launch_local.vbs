Set WshShell = CreateObject("WScript.Shell")
Dim projPath
projPath = Replace(WScript.ScriptFullName, WScript.ScriptName, "")
projPath = projPath
WshShell.Run "cmd /c """ & projPath & "launch_local.bat" & """", 0, False
Set WshShell = Nothing
