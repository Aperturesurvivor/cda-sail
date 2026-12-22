// Picks the quality profile before anything else loads. LITE = phones, tablets and GPUs without desktop texture formats.
const Q=new URLSearchParams(location.search),c=document.createElement('canvas').getContext('webgl2'),has=n=>!!c?.getExtension(n)
export const BC=has('WEBGL_compressed_texture_s3tc')&&has('WEBGL_compressed_texture_s3tc_srgb')&&has('EXT_texture_compression_bptc'),ETC=has('WEBGL_compressed_texture_etc')
export const FLIN=has('OES_texture_float_linear')&&Q.get('flin')!=='0',FBUF=has('EXT_color_buffer_float')
export const TOUCH=matchMedia('(pointer:coarse)').matches||Q.get('touch')==='1'
export const LITE=Q.has('lite')?Q.get('lite')!=='0':TOUCH||!BC||!FLIN
export const OK=!!c&&FBUF&&(LITE?ETC:BC)
// BASE lets the web build run from a subfolder such as /cda-sail/. ROOT adds the phone data folder.
export const BASE=import.meta.env.BASE_URL.replace(/\/$/,'')
export const ROOT=BASE+(LITE?'/m':'')
export const REV=Q.get('rev')!=='0'
c?.getExtension('WEBGL_lose_context')?.loseContext()
