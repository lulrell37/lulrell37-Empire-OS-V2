import esbuild from '../office-lookdev/node_modules/esbuild/lib/main.js';
await esbuild.build({entryPoints:{'entry-bundle':'entry.js','office-bundle':'office-entry.js','people-bundle':'people-entry.js'},bundle:true,format:'esm',outdir:'.',nodePaths:['../office-lookdev/node_modules'],alias:{three:'../office-lookdev/node_modules/three'},logLevel:'error'});
