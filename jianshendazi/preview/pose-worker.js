// Classic worker: this MediaPipe version loads the WASM helper with importScripts.
let model;
async function init(requested){
  const base=new URL('../js/vendor/pose/',location.href).href;
  const {FilesetResolver,PoseLandmarker}=await import(base+'vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks(base.slice(0,-1));
  const gpu=typeof OffscreenCanvas==='function' && new OffscreenCanvas(1,1).getContext('webgl2');
  const ext=gpu && gpu.getExtension('WEBGL_debug_renderer_info');
  const software=ext && /swiftshader|llvmpipe/i.test(gpu.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const delegates=gpu&&!software?['GPU','CPU']:['CPU'];
  const models=requested==='heavy'?['heavy','full']:['full'];
  let error;
  for(const name of models)for(const delegate of delegates){
    try {
      model=await PoseLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:base+name+'.task',delegate},runningMode:'VIDEO',numPoses:1
      });
      postMessage({ready:true,name,delegate});
      return;
    }catch(e){error=e;}
  }
  throw error;
}
onmessage=async ({data})=>{
  const {frame,requested,t}=data;
  try {
    if(!frame)return await init(requested);
    const start=performance.now();
    const result=model.detectForVideo(frame,t);
    postMessage({points:result.landmarks[0],world:result.worldLandmarks[0],ms:performance.now()-start});
  } catch(e) { postMessage({error:String(e)}); }
  finally { frame?.close(); }
};
