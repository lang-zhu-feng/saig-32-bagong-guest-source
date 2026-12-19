@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo 第32题  手机连接检查
echo 若提示缺少权限，请右键本文件，选择“以管理员身份运行”。
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop';$id='SAIG32-Guest-Demo-8632';$rule=Get-NetFirewallRule -Name $id -ErrorAction SilentlyContinue; if($rule){if((Read-Host '已有本题规则。如要移除，输入 REMOVE') -ceq 'REMOVE'){Remove-NetFirewallRule -Name $id;Write-Host '已移除本题规则'};exit};$c=@(Get-NetTCPConnection -LocalPort 8632 -State Listen);if($c.Count -ne 1){throw '请先启动手机扫码服务'};$ip=$c[0].LocalAddress;$addr=Get-NetIPAddress -AddressFamily IPv4 -IPAddress $ip;$p=Get-Process -Id $c[0].OwningProcess;if($p.ProcessName -ne 'node' -or !$p.Path -or (Get-NetConnectionProfile -InterfaceIndex $addr.InterfaceIndex).NetworkCategory -ne 'Private'){throw '只支持专用网络上的第32题 Node 服务'}; $user=[Security.Principal.WindowsPrincipal]::new([Security.Principal.WindowsIdentity]::GetCurrent());if(!$user.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw '请右键本文件，以管理员身份运行'};Write-Host '仅允许本地子网访问当前电脑专用网络上的 TCP 8632，程序及地址如下'; Write-Host $p.Path $ip; if((Read-Host '输入 YES 添加本题防火墙规则，其他输入取消') -ceq 'YES'){New-NetFirewallRule -Name $id -DisplayName $id -Profile Private -InterfaceAlias $addr.InterfaceAlias -Program $p.Path -LocalAddress $ip -Protocol TCP -LocalPort 8632 -RemoteAddress LocalSubnet -Direction Inbound -Action Allow | Out-Null;Write-Host '请重新扫码。使用后再次运行本文件，输入 REMOVE 移除规则。'}"
pause
