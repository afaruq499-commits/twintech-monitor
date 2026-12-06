# Mendaftarkan backup harian di Windows Task Scheduler (jam 18:00).
# StartWhenAvailable: jika laptop mati/sleep pada jam itu, backup berjalan begitu laptop menyala.
# Jalankan di PowerShell: .\register_task.ps1   (tanpa perlu Administrator; berjalan sebagai user Anda,
# karena SQL Server memakai Windows Authentication akun Anda)
param([string]$Time = "18:00")

$bat = Join-Path $PSScriptRoot "run_backup.bat"
$action = New-ScheduledTaskAction -Execute $bat -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -Daily -At $Time
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
Register-ScheduledTask -TaskName "TwintechSupabaseBackup" -Action $action -Trigger $trigger -Settings $settings -Description "Backup Supabase ke SQL Server Express" -Force
Write-Host "Task 'TwintechSupabaseBackup' terdaftar, jalan setiap hari jam $Time."
