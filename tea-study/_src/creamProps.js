import {pencil} from './pencil.js'

function paint(c,d,fill,ink='#a47759',w=2){
 c.fillStyle=fill;c.fill(new Path2D(d))
 pencil(c,d,w,ink)
}

export const creamRim='M55 5 Q340 3 618 5 C665 5 658 18 695 17 Q723 16 730 39 L737 62 Q742 82 717 83 C681 81 676 95 638 95 Q341 98 33 95 Q1 95 7 73 L25 23 Q30 5 55 5Z'
export function creamTray(c){
 const rim=creamRim
 c.save();c.translate(0,8)
 paint(c,rim,'#dfaa81','#b77e5d',2.2)
 c.restore()
 paint(c,rim,'#f5cb9e','#ad7655',2.6)
 paint(c,'M59 16 Q326 14 609 16 Q632 16 639 32 L655 68 Q662 84 634 84 L43 84 Q19 84 26 67 L41 27 Q44 16 59 16Z','#fff6df','#ce9770',1.8)
 pencil(c,'M35 21 Q43 9 71 11 L257 10 M374 10 L612 11 Q640 9 658 23',2.6,'#fff1c7')
 pencil(c,'M60 90 Q290 92 450 89 M526 90 Q638 94 661 85 M678 30 Q702 22 713 29 M696 73 Q719 72 725 66',1.3,'#ce9169')
 // A little painted sprig on the thumb rest.
 paint(c,'M694 56 Q672 56 674 39 Q692 37 694 56Z','#abc38d','#889567',1.6)
 paint(c,'M694 53 Q693 34 714 33 Q716 49 694 53Z','#cad89d','#889567',1.6)
 pencil(c,'M692 66 Q694 52 707 40 M694 57 L681 45',1.5,'#90845b')
}

export function creamJar(c,image,j,x,y,angle,lift,scale){
 const sx=image.naturalWidth/1672,sy=image.naturalHeight/941
 const [tx,ty]=j.tin
 c.save();c.translate(x,y);c.scale(scale,scale)
 c.save();c.rotate(angle)
 const body='M-49 8 Q-49 0 -39 0 Q0 -3 39 0 Q49 0 49 9 L49 81 Q49 90 40 90 Q0 93 -40 90 Q-49 90 -49 81Z'
 c.save();c.clip(new Path2D(body))
 c.drawImage(image,(tx-44)*sx,(ty-12)*sy,88*sx,79*sy,-50,-2,100,96)
 c.fillStyle='#fff9e21f';c.fillRect(-50,-2,100,96)
 c.restore()
 pencil(c,body,2.1,'#996c53')
 pencil(c,'M-43 10 L-43 47 M-43 53 L-43 62',2.8,'#fff9dcaa')
 paint(c,'M-44 0 C-44 -13 44 -13 44 0 C44 14 -44 14 -44 0Z','#f6cf85')
 c.fillStyle='#865d4a';c.beginPath();c.ellipse(0,0,39,6,0,0,Math.PI*2);c.fill()
 c.restore()
 c.translate(83*lift,-52*lift);c.rotate(.28*lift)
 paint(c,'M-43 1 L-42 -13 Q-42 -22 -30 -23 Q0 -26 30 -23 Q42 -22 42 -13 L43 1 Q0 8 -43 1Z','#f6cf86')
 pencil(c,'M-37 -13 Q-36 -19 -26 -19 L18 -20 M-31 -13 L-31 -5 M-25 -14 L-25 -7',2.7,'#fff6cc')
 pencil(c,'M-40 -3 Q0 1 40 -3',1.7,'#d59b60')
 c.restore()
}
