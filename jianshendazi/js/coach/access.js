// Pages is static. Local development keeps the loopback grant route.
const pages=location.origin==='https://guopanqi.github.io';
const storageKey='jsdz.voice.device.v1';
let device='';
if(pages){
  const fragment=new URLSearchParams(location.hash.slice(1));
  if(fragment.has('voice')){
    const value=fragment.get('voice');
    history.replaceState(null,'',location.pathname+location.search);
    if(/^[0-9a-f]{64}$/.test(value)){
      device=value;
      try{localStorage.setItem(storageKey,value);}catch{}
    }
  }
  try{device ||= localStorage.getItem(storageKey);}catch{}
}
export const voiceAvailable=()=>!pages||!!device;
export function requestGrant(signal){
  if(!pages)return fetch('/api/moss/grant',{method:'POST',signal});
  if(!device)throw Error('扫描私人二维码可开启语音教练');
  return fetch('https://playground-api.guopanqi.dynv6.net/api/moss/grant',{
    method:'POST',signal,redirect:'error',referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+device}
  });
}
