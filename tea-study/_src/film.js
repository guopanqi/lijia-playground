// Short diegetic foley. Unlock from the selection gesture, schedule on the cut.
let audio
export function unlock(){
 if(!window.AudioContext)return
 audio??=new AudioContext()
 audio.resume().catch(()=>{})
}
export function foley(){
 if(!audio)return
 const a=audio,t=a.currentTime
 function strike(delay,f,end,duration,level){
  const o=a.createOscillator(),g=a.createGain(),at=t+delay
  o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(end,at+duration)
  g.gain.setValueAtTime(.00001,at);g.gain.linearRampToValueAtTime(level*.54,at+.003)
  g.gain.exponentialRampToValueAtTime(.00001,at+duration)
  o.connect(g).connect(a.destination);o.start(at);o.stop(at+duration)
 }
 strike(.12,224,99,.19,.15)
 for(const f of [1290,2587,3820])strike(.125,f,f,.54,.026)
 strike(.19,1960,1960,.32,.015)
 const b=a.createBuffer(1,4*a.sampleRate,a.sampleRate)
 const data=b.getChannelData(0)
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 const water=a.createBufferSource(),filter=a.createBiquadFilter(),gain=a.createGain()
 water.buffer=b;filter.type='bandpass';filter.frequency.setValueAtTime(740,t+.65)
 filter.frequency.linearRampToValueAtTime(1900,t+3.6);filter.Q.value=.68
 for(const [dt,v] of [[.64,0],[.98,.039],[2.4,.034],[3.34,.026],[3.78,0]])gain.gain.linearRampToValueAtTime(v,t+dt)
 water.connect(filter).connect(gain).connect(a.destination);water.start(t+.61);water.stop(t+3.8)
 for(let i=0;i<95;i++){
  const f=375+i*5+Math.random()*490
  strike(.71+i*.031,f,1.38*f,.06,.009+Math.random()*.016)
 }
 strike(3.88,820,1400,.12,.024)
}
