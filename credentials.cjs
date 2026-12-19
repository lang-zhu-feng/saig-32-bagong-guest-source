'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const file=path.join(process.env.LOCALAPPDATA||'','SAIG32','deepseek.dpapi');
function transform(data,protect){
 if(process.platform!=='win32'||!process.env.LOCALAPPDATA)throw Error('Windows storage unavailable');
 const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
 const action=protect?'Protect':'Unprotect';
 const script="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;$b=[Convert]::FromBase64String([Console]::In.ReadToEnd());"+
  "$v=[Security.Cryptography.ProtectedData]::"+action+"($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser);[Console]::Write([Convert]::ToBase64String($v))";
 const r=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:10000,encoding:'utf8',input:data.toString('base64')});
 if(r.status!==0||!r.stdout.trim())throw Error('Windows storage unavailable');
 return Buffer.from(r.stdout.trim(),'base64');
}
function read(){
 if(process.platform!=='win32'||!process.env.LOCALAPPDATA||!fs.existsSync(file))return '';
 return transform(fs.readFileSync(file),false).toString('utf8');
}
function save(key){
 const enc=transform(Buffer.from(key,'utf8'),true);
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file+'.next',enc,{mode:0o600});
 fs.renameSync(file+'.next',file);
}
function forget(){
 if(process.platform==='win32'&&process.env.LOCALAPPDATA)fs.rmSync(file,{force:true});
}
module.exports={read,save,forget};
