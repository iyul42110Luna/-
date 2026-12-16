import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
export default defineConfig({base:'./',plugins:[viteSingleFile()],build:{outDir:'../asset-review',emptyOutDir:false,chunkSizeWarningLimit:1400}})
