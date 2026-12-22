const web=!!process.env.VITE_PACK
export default {base:web?'./':'/',server:{host:'127.0.0.1',port:5188},preview:{host:'127.0.0.1',port:5188},build:{target:'esnext',chunkSizeWarningLimit:2000,outDir:web?'deploy':'dist',copyPublicDir:!web}}
