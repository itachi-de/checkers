// Rus shashkasi: majburiy urish, orqaga urish, uchuvchi damka
const D=[[1,1],[1,-1],[-1,1],[-1,-1]],ins=(r,c)=>r>=0&&r<8&&c>=0&&c<8,col=p=>p.toLowerCase();
export const opp=t=>t==='w'?'b':'w';
export const newBoard=()=>{const b=Array.from({length:8},()=>Array(8).fill(null));
 for(let r=0;r<8;r++)for(let c=0;c<8;c++)if((r+c)%2){if(r<3)b[r][c]='b';else if(r>4)b[r][c]='w'}return b};
function caps(b,r,c,me,path,got,out){const king=b[r][c]===b[r][c].toUpperCase();let found=false;
 for(const[dr,dc]of D){let y=r+dr,x=c+dc;if(king)while(ins(y,x)&&!b[y][x]){y+=dr;x+=dc}
  if(!ins(y,x))continue;const t=b[y][x];if(!t||t==='x'||col(t)===me)continue;
  let ly=y+dr,lx=x+dc;const lands=[];
  while(ins(ly,lx)&&!b[ly][lx]){lands.push([ly,lx]);if(!king)break;ly+=dr;lx+=dc}
  for(const[a,e]of lands){found=true;const nb=b.map(q=>q.slice());nb[a][e]=nb[r][c];nb[r][c]=null;nb[y][x]='x';
   if(!king&&((me==='w'&&a===0)||(me==='b'&&a===7)))nb[a][e]=me.toUpperCase();
   caps(nb,a,e,me,[...path,[a,e]],[...got,[y,x]],out)}}
 if(!found&&got.length)out.push({path,caps:got})}
export function moves(b,me){const out=[];
 for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(b[r][c]&&col(b[r][c])===me)caps(b,r,c,me,[[r,c]],[],out);
 if(out.length)return out;
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=b[r][c];if(!p||col(p)!==me)continue;const king=p!==p.toLowerCase();
  for(const[dr,dc]of D){if(!king&&dr!==(me==='w'?-1:1))continue;let y=r+dr,x=c+dc;
   while(ins(y,x)&&!b[y][x]){out.push({path:[[r,c],[y,x]],caps:[]});if(!king)break;y+=dr;x+=dc}}}
 return out}
export function apply(b,m){const nb=b.map(q=>q.slice()),[fr,fc]=m.path[0],[tr,tc]=m.path[m.path.length-1];
 let p=nb[fr][fc];nb[fr][fc]=null;m.caps.forEach(([y,x])=>nb[y][x]=null);
 if((p==='w'&&tr===0)||(p==='b'&&tr===7))p=p.toUpperCase();nb[tr][tc]=p;return nb}
const ev=(b,me)=>{let s=0;for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=b[r][c];if(!p)continue;
 const v=p<'a'?300:100+(col(p)==='w'?7-r:r)*5;s+=col(p)===me?v:-v}return s};
function search(b,t,d,al,be,me){const ms=moves(b,t);if(!ms.length)return t===me?-1e5-d:1e5+d;if(!d)return ev(b,me);
 if(t===me){let v=-Infinity;for(const m of ms){v=Math.max(v,search(apply(b,m),opp(t),d-1,al,be,me));al=Math.max(al,v);if(al>=be)break}return v}
 let v=Infinity;for(const m of ms){v=Math.min(v,search(apply(b,m),opp(t),d-1,al,be,me));be=Math.min(be,v);if(al>=be)break}return v}
export function bestMove(b,me,depth){const ms=moves(b,me);if(!ms.length)return null;
 if(!depth)return ms[Math.floor(Math.random()*ms.length)];
 let best=null,bv=-Infinity;for(const m of ms){const v=search(apply(b,m),opp(me),depth-1,-Infinity,Infinity,me)+Math.random();if(v>bv){bv=v;best=m}}return best}

// Yurish sifati: 1 = eng yaxshi yurish, 0 ga yaqin = katta xato. Majburiy yurishda null.
export function moveQuality(b,me,m,depth=3){const ms=moves(b,me);if(ms.length<2)return null;
 const key=x=>x.path.map(p=>p.join()).join('>');let best=-Infinity,pv=null;
 for(const x of ms){const v=search(apply(b,x),opp(me),depth-1,-Infinity,Infinity,me);if(v>best)best=v;if(key(x)===key(m))pv=v}
 return pv===null?.5:Math.exp(-Math.min(400,best-pv)/45)}
