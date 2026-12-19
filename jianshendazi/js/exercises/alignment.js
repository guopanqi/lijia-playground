// Side view coordinates, y points up. Works in scene metres or image pixels.
// Signed perpendicular distance from the shoulder–ankle axis, positive above.
export function hipAlignment(shoulder,hip,ankle){
  const dx=shoulder.x-ankle.x,dy=shoulder.y-ankle.y;
  const span=Math.hypot(dx,dy);
  if(Math.abs(dx)<1e-8)return null;
  const offset=Math.sign(dx)*(dx*(hip.y-ankle.y)-dy*(hip.x-ankle.x))/span;
  return {offset,ratio:offset/span};
}

// Project both rigid segments onto the reference axis.
export function alignedSpan(lower,upper,offset){
  return Math.sqrt(lower**2-offset**2)+Math.sqrt(upper**2-offset**2);
}
