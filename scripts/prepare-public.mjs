import {mkdir,copyFile,cp,readFile,writeFile} from 'node:fs/promises';
const out='output/public-site';
await mkdir(out,{recursive:true});
for(const name of ['styles.css','crystal.css'])await copyFile(name,`${out}/${name}`);
await cp('assets',`${out}/assets`,{recursive:true});
await copyFile('dist/app.js',`${out}/app.js`);
await writeFile(`${out}/index.html`,(await readFile('index.html','utf8')).replace('src="dist/app.js"','src="app.js"'));
console.log(out);
