import {createPlaygroundServer} from './server.mjs';
import {createQwenProvider} from './intake/qwen.js';

const key=process.env.DASHSCOPE_API_KEY?.trim();
const workspace=process.env.DASHSCOPE_WORKSPACE_ID?.trim();
if(workspace&&!/^[a-zA-Z0-9-]+$/.test(workspace))throw new Error('Invalid DashScope workspace ID');
const asrModel=process.env.DASHSCOPE_ASR_MODEL?.trim()||'paraformer-realtime-v2';
if(!['paraformer-realtime-v2','qwen3-asr-flash-realtime'].includes(asrModel))throw new Error('Unsupported DashScope ASR model');
const port=Number(process.env.PORT||8128);
const textModel=process.env.DASHSCOPE_TEXT_MODEL?.trim()||'qwen3.7-flash';
const visionModel=process.env.DASHSCOPE_VISION_MODEL?.trim()||'qwen3.8-flash';
const provider=key?createQwenProvider({key,workspace,asrModel,textModel,visionModel}):undefined;
createPlaygroundServer({provider}).listen(port,'127.0.0.1',()=>console.log('Playground API on '+port));
