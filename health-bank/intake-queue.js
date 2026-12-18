export function createIntakeQueue() {
  let tail=Promise.resolve(),generation=0;
  return {
    enqueue(task,apply){
      const version=generation;
      const work=tail.then(async()=>{
        if(version!==generation)return;
        const result=await task();
        if(version===generation)apply(result);
      });
      tail=work.catch(()=>{});
      return work;
    },
    drain(){return tail;},
    reset(){generation++;tail=Promise.resolve();}
  };
}
