import {Buffer} from 'node:buffer';

export async function intakeInput(req,photo=false){
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>(photo?1_500_000:32768))throw new Error('Request too large');
    chunks.push(chunk);
  }
  const {text,drafts,at,image,focusedDraftId}=JSON.parse(Buffer.concat(chunks).toString());
  if(typeof text!=='string'||!text.trim()||text.length>1600||!Array.isArray(drafts)||
    drafts.length>8||typeof at!=='string'||!Number.isFinite(+new Date(at)))throw new Error('Invalid input');
  if(photo&&(typeof image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)))throw new Error('Invalid image');
  const focused=!photo&&typeof focusedDraftId==='string'&&drafts.some(draft=>draft?.id===focusedDraftId);
  return {text,drafts,at,timeZone:'Asia/Singapore',...(photo?{image}:focused?{focusedDraftId}:{})};
}
