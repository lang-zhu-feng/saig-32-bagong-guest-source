const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const html=read('index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
 .replace('src="house.svg"','src="data:image/svg+xml;base64,'+fs.readFileSync('house.svg').toString('base64')+'"')
 .replace(/<script src="(.*?)"><\/script>/g,(_,file)=>'<script>'+read(file)+'</script>');
const offline=html.replace(/<script id="connect-service">[\s\S]*?<\/script>/,'');
fs.writeFileSync('SAIG32-纯离线.html',offline);
const demo=html;
if(fs.existsSync('SAIG32-双击演示.html'))fs.writeFileSync('SAIG32-双击演示.html',demo);
fs.writeFileSync('住客助手.html',demo);
// The outer contest launcher also opens ../index.html. Only sync that known entry.
const path=require('node:path');
if(path.basename(path.resolve('..'))==='32-巴公房子中英文住客助手'&&
   path.basename(process.cwd())==='崂山问答改编版'&&fs.existsSync('../knowledge.json')){
 fs.writeFileSync('../index.html',demo);
}
