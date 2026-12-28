import { rolldown } from 'rolldown';
const build = await rolldown({input:'src/main.js'});
await build.write({ file:'alpine.js', format:'iife', minify:true, comments:{legal:true} });
await build.close();
