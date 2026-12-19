import * as T from '../js/vendor/three.module.min.js';
import {buildBody} from '../js/exercises/squat/body.js';
import {defaultScore,sample} from '../js/exercises/squat/motion.js';

export function avatar(el){
  const scene=new T.Scene(), camera=new T.OrthographicCamera();
  const renderer=new T.WebGLRenderer({antialias:true});
  el.append(renderer.domElement);
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  scene.background=new T.Color(0xf2f0e9);
  scene.add(new T.HemisphereLight(0xfffdfa,0xe0e6dc,2.15));
  const sun=new T.DirectionalLight(0xfff7df,2);
  sun.position.set(2,5,3);scene.add(sun);
  const floor=new T.Mesh(new T.CircleGeometry(.89,80),new T.MeshBasicMaterial({color:0xd8e6de}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  const group=new T.Group();scene.add(group);
  const body=buildBody(group);
  let yaw=0;
  function render(){
    camera.position.set(5*Math.sin(yaw),1.55,5*Math.cos(yaw));camera.lookAt(0,1,0);
    renderer.render(scene,camera);
  }
  new ResizeObserver(()=>{
    const w=el.clientWidth,h=el.clientHeight,half=Math.max(1.19,1.08*h/w);
    Object.assign(camera,{left:-half*w/h,right:half*w/h,bottom:-half,top:half});
    camera.updateProjectionMatrix();renderer.setSize(w,h);render();
  }).observe(el);
  const buttons=document.querySelectorAll('[data-a]');
  for(const b of buttons)b.onclick=()=>{
    yaw=Number(b.dataset.a)*Math.PI/180;
    for(const x of buttons)x.classList.toggle('active',b===x);
    render();
  };
  el.onpointerdown=e=>el.setPointerCapture(e.pointerId);
  el.onpointermove=e=>{
    if(!el.hasPointerCapture(e.pointerId))return;
    yaw+=e.movementX*.012*(document.body.classList.contains('flip')?1:-1);
    buttons.forEach(b=>b.classList.remove('active'));render();
  };
  const rest=sample(defaultScore(),0);
  const marker=new T.Mesh(new T.SphereGeometry(.09,24,16),
    new T.MeshBasicMaterial({color:0xffbf44,transparent:true,opacity:.66,depthTest:false}));
  marker.renderOrder=10;
  scene.add(marker);
  return (frame,focus)=>{
    marker.visible=!!(frame&&focus);
    if(marker.visible){
      const {side,joint}=focus;
      const point=side?frame.joints[side][joint]:frame.joints.root;
      marker.position.copy(point);
      if(focus.ids.length===4)marker.position.lerp(frame.joints.left.shoulder.clone().lerp(frame.joints.right.shoulder,.5),.5);
    }
    group.visible=frame!==null;
    if(group.visible)body.pose(frame||rest);
    render();
  };
}
