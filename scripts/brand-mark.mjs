// Derive both in-app marks from the launcher source during install so they
// stay aligned even when the Android icon changes.
import png from 'pngjs';
import fs from 'node:fs';
const source = new URL('../'+JSON.parse(fs.readFileSync(new URL('../app.json',import.meta.url))).expo.android.icon,import.meta.url);
const {PNG}=png;
const img=PNG.sync.read(fs.readFileSync(source));
let transparent=0, solid=0;
for(let i=0;i<img.data.length;i+=4){
  const white=Math.min(img.data[i],img.data[i+1],img.data[i+2]);
  if(white>222) img.data[i+3]=Math.round(img.data[i+3]*Math.max(0,(250-white)/28));
  if(!img.data[i+3]) transparent++;
  if(img.data[i+3]===255) solid++;
}
if(!transparent || !solid) throw Error('Invalid launcher mark');
fs.writeFileSync(new URL('../assets/launcher-mark.generated.png',import.meta.url),PNG.sync.write(img));
