class LedgerPcm extends AudioWorkletProcessor {
  constructor(){
    super();
    this.frame=new Int16Array(1600);
    this.offset=0;
    this.phase=0;
    this.sum=0;
    this.count=0;
    this.stopped=false;
    this.port.onmessage=()=>{
      this.stopped=true;
      this.flush();
      this.port.postMessage('flushed');
    };
  }
  flush(){
    if(!this.offset)return;
    const audio=this.frame.slice(0,this.offset).buffer;
    this.port.postMessage(audio,[audio]);
    this.offset=0;
  }
  process(inputs){
    const samples=inputs[0]?.[0];
    if(this.stopped||!samples)return !this.stopped;
    for(const sample of samples){
      this.sum+=sample;
      this.count++;
      this.phase+=16000;
      if(this.phase<sampleRate)continue;
      this.phase-=sampleRate;
      const level=Math.max(-1,Math.min(1,this.sum/this.count));
      this.frame[this.offset++]=Math.round(level*(level<0?32768:32767));
      if(this.offset===this.frame.length)this.flush();
      this.sum=0;
      this.count=0;
    }
    return true;
  }
}
registerProcessor('ledger-pcm',LedgerPcm);
