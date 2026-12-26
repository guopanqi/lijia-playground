// Offline only. From _src, with cwebp installed:
// npm install --no-save --package-lock=false @gltf-transform/core@4.5.1 @gltf-transform/functions@4.5.1
// node compress.mjs && npm run build
import {execFileSync} from 'node:child_process'
import {NodeIO} from '@gltf-transform/core'
import {dedup,prune} from '@gltf-transform/functions'

for(const name of ['cabinet','cream-cabinet','cream-cup','garden','window-cup']){
 execFileSync('cwebp',['-quiet','-q','88','-m','6','-sharp_yuv','public/'+name+'.png','-o','public/'+name+'.webp'])
}
// Imported meshes use projected or procedural shading. Keep all named nodes.
const io=new NodeIO()
for(const name of ['room','cabinet']){
 const doc=await io.read('public/'+name+'.glb')
 for(const mesh of doc.getRoot().listMeshes())for(const p of mesh.listPrimitives())p.setAttribute('TEXCOORD_0',null)
 await doc.transform(prune({keepLeaves:true,keepSolidTextures:true}),dedup({propertyTypes:['Accessor']}))
 await io.write('public/'+name+'.min.glb',doc)
}
