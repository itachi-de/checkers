import {useState,useEffect,useMemo,useCallback,useRef} from 'react';
import {io} from 'socket.io-client';
import {newBoard,moves,apply,bestMove,moveQuality} from './engine.js';
const iqOf=x=>Math.round(70+90*Math.max(0,Math.min(1,(x.s/x.n-.5)/.5)));
const API=import.meta.env.VITE_API||'http://localhost:4000';
const COACHES=[
 {id:'boomstra',name:'Roel Boomstra',c:'Niderlandiya'},{id:'schwarzman',name:'Alexander Schwarzman',c:'Rossiya'},
 {id:'georgiev',name:'Alexander Georgiev',c:'Rossiya'},{id:'valneris',name:'Guntis Valneris',c:'Latviya'},
 {id:'chizhov',name:'Alexei Chizhov',c:'Rossiya'},{id:'shaibakov',name:'Ainur Shaibakov',c:'Rossiya'},
 {id:'groenendijk',name:'Jan Groenendijk',c:'Niderlandiya'},{id:'baliakin',name:'Alexander Baliakin',c:'Belarus'},
 {id:'ndjofang',name:'Jean Marc Ndjofang',c:'Kamerun'}];
const BOTS=[{n:1,name:'1-bot: Oson',d:0},{n:2,name:"2-bot: O'rta",d:2},{n:3,name:'3-bot: Qiyin',d:4},{n:4,name:'4-bot: Ekspert',d:6}];
const level=r=>r<1000?'Boshlang\'ich':r<1200?'Havaskor':r<1400?'Kuchli':r<1600?'Ekspert':'Usta';
const api=async(p,m='GET',body,t)=>{try{const r=await fetch(API+p,{method:m,headers:{'Content-Type':'application/json',...(t?{Authorization:'Bearer '+t}:{})},body:body?JSON.stringify(body):undefined});
 return r.status===401&&t?{error:'401'}:await r.json()}catch{return{error:"Serverga ulanib bo'lmadi. Server ishlayaptimi? (server papkasida: npm start)"}}};
const shrink=f=>new Promise(res=>{const r=new FileReader();r.onload=()=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=c.height=128;c.getContext('2d').drawImage(i,0,0,128,128);res(c.toDataURL('image/jpeg',.8))};i.src=r.result};r.readAsDataURL(f)});
const botImg=n=>{const c=['#7fa650','#4aa3df','#e0b050','#e5534b'][n-1];
 const svg=`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='12' fill='${c}'/>${n<4?"<path d='M32 6v8' stroke='#14200a' stroke-width='3'/><circle cx='32' cy='6' r='4' fill='#14200a'/>":"<path d='M20 15l3-10 9 6 9-6 3 10z' fill='#fff3b0' stroke='#14200a' stroke-width='2'/>"}<rect x='12' y='15' width='40' height='33' rx='9' fill='#f3efe6'/><circle cx='24' cy='30' r='${3+n}' fill='#14200a'/><circle cx='40' cy='30' r='${3+n}' fill='#14200a'/><rect x='22' y='41' width='20' height='4' rx='2' fill='#14200a'/>${n>2?"<path d='M10 27H6v12h4M54 27h4v12h-4' stroke='#14200a' stroke-width='3' fill='none'/>":''}</svg>`;
 return 'data:image/svg+xml,'+encodeURIComponent(svg)};
const CoachImg=({c,s=48})=>{const [bad,setBad]=useState(false);
 return bad?<div className="av ph" style={{width:s,height:s}}>{c.name.split(' ').map(w=>w[0]).join('')}</div>
 :<img className="av" style={{width:s,height:s}} src={'/coaches/'+c.id+'.jpg'} onError={()=>setBad(true)}/>};
const Hero=()=>{const P=[[0,1,'b'],[0,3,'b'],[1,2,'b'],[1,4,'b'],[2,1,'b'],[3,4,'b'],[4,3,'w'],[4,5,'w'],[5,2,'w'],[5,4,'w'],[6,3,'W'],[7,0,'w']];
 return <svg viewBox="0 0 360 360" className="hero-img"><defs><radialGradient id="gw" cx=".35" cy=".3"><stop offset="0" stopColor="#ff7a6e"/><stop offset="1" stopColor="#a51d1d"/></radialGradient><radialGradient id="gb" cx=".35" cy=".3"><stop offset="0" stopColor="#5a4a44"/><stop offset="1" stopColor="#150f0e"/></radialGradient></defs>
 <g transform="rotate(-5 180 180)"><rect x="6" y="6" width="348" height="348" rx="14" fill="#4a2f1c"/>
 {[...Array(64).keys()].map(i=>{const r=i>>3,c=i&7;return <rect key={i} x={20+c*40} y={20+r*40} width="40" height="40" fill={(r+c)%2?'#a56d44':'#efdcb5'}/>})}
 {P.map(([r,c,t],i)=><g key={i}><circle cx={40+c*40} cy={44+r*40} r="15" fill="#000" opacity=".35"/><circle cx={40+c*40} cy={40+r*40} r="15" fill={t.toLowerCase()==='w'?'url(#gw)':'url(#gb)'}/><circle cx={40+c*40} cy={40+r*40} r="9" fill="none" stroke={t.toLowerCase()==='w'?'#7d1212':'#4a3b36'} strokeWidth="2"/>{t==='W'&&<text x={40+c*40} y={47+r*40} textAnchor="middle" fontSize="20" fill="#e0b050">♛</text>}</g>)}</g></svg>};
const Confetti=()=><div className="confetti">{[...Array(80)].map((_,i)=><i key={i} style={{left:(i*13.7)%100+'%',width:8+(i%3)*4,height:12+(i%4)*4,borderRadius:i%3===0?'50%':'2px',animationDuration:2+(i%5)*.45+'s',animationDelay:(i%10)*.1+'s',background:['#ff3b4f','#ffb800','#16c172','#3b82f6','#a855f7','#ff7ac6'][i%6]}}/>)}</div>;
const Av=({u,s=40})=>{const fr=u?.equip?.frame?' fr-'+u.equip.frame:'';return u?.avatar?<img className={'av'+fr} style={{width:s,height:s}} src={u.avatar}/>:<div className={'av ph'+fr} style={{width:s,height:s}}>{(u?.username||'?')[0]}</div>};

function Auth({onToken}){
 const [reg,setReg]=useState(false),[email,setEmail]=useState(''),[pw,setPw]=useState(''),[err,setErr]=useState('');
 const go=async()=>{const r=await api(reg?'/api/register':'/api/login','POST',{email,password:pw});r.token?onToken(r.token):setErr(r.error)};
 return <div className="landing"><div className="pitch"><Hero/><h1>Shashkani dunyo ustalaridan o'rganing</h1><ul><li>9 ta mashhur shashkachidan o'z ustozingizni tanlang</li><li>4 darajali botlar bilan mashq qiling</li><li>Onlayn raqiblar bilan o'ynab, reytingda ko'tariling</li></ul></div><div className="card auth"><h2>Checkers</h2><input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/>
  <input placeholder="Parol" type="password" value={pw} onChange={e=>setPw(e.target.value)}/>{err&&<p className="err">{err}</p>}
  <button className="big" onClick={go}>{reg?"Ro'yxatdan o'tish":'Kirish'}</button>
  <a onClick={()=>setReg(!reg)}>{reg?'Akkaunt bor? Kirish':"Akkaunt yo'qmi? Ro'yxatdan o'ting"}</a></div></div>}

function Setup({user,token,onDone}){
 const [name,setName]=useState(user.username),[coach,setCoach]=useState(user.coach),[av,setAv]=useState(user.avatar),[err,setErr]=useState('');
 const save=async()=>{if(!coach)return setErr('Ustoz tanlang');const r=await api('/api/profile','PUT',{username:name,coach,avatar:av},token);r.error?setErr(r.error):onDone(r)};
 return <div className="card"><h2>Profil</h2><div className="row"><Av u={{avatar:av,username:name}} s={72}/>
  <input type="file" accept="image/*" onChange={async e=>e.target.files[0]&&setAv(await shrink(e.target.files[0]))}/></div>
  <input placeholder="Username" value={name} onChange={e=>setName(e.target.value)}/>
  <h3>Ustozingizni tanlang</h3><div className="grid">{COACHES.map(c=><div key={c.id} className={'coach '+(coach===c.id?'on':'')} onClick={()=>setCoach(c.id)}><CoachImg c={c}/><span><b>{c.name}</b><br/><small>{c.c}</small></span></div>)}</div>
  {err&&<p className="err">{err}</p>}<button className="big" onClick={save}>Saqlash</button></div>}

function Board({b,me,sel,dests,hint,mv,last,ghosts=[],shake,click}){
 const rows=[...Array(8).keys()],R=me==='b'?[...rows].reverse():rows,f=me==='b'?-1:1;
 return <div className={'board'+(shake?' shake':'')}>{R.map(r=>R.map(c=>{const p=b[r][c],L=last&&last.to[0]===r&&last.to[1]===c,k=(a)=>a&&a.some(([y,x])=>y===r&&x===c);
  return <div key={r+'-'+c} onClick={()=>click(r,c)} className={'sq '+((r+c)%2?'d':'l')+(sel&&sel[0]===r&&sel[1]===c?' sel':'')+(k(dests)?' dest':'')+(k(hint)?' hint':'')+(k(mv)?' mv':'')}>
   {ghosts.filter(g=>g.r===r&&g.c===c).map(g=><div key={g.id} className={'pc ghost '+g.p.toLowerCase()}/>)}{c===R[0]&&<i className="rk">{8-r}</i>}{r===R[7]&&<i className="fl">{'abcdefgh'[c]}</i>}{p&&<div className={'pc '+p.toLowerCase()+(p<'a'?' king':'')+(L?' slide':'')} style={L?{'--dx':(last.from[1]-c)*125*f+'%','--dy':(last.from[0]-r)*125*f+'%'}:undefined}/>}</div>}))}</div>}

function Game({g,user,coach,onExit}){
 const {mode,me,bot,opp,sock}=g;
 const [b,setB]=useState(newBoard()),[turn,setTurn]=useState('w'),[sel,setSel]=useState(null),[hint,setHint]=useState(null),[res,setRes]=useState(null);
 const ms=moves(b,turn);const [show,setShow]=useState(true),[last,setLast]=useState(null),[ghosts,setGhosts]=useState([]),[gain,setGain]=useState(0),[iq,setIq]=useState({w:{s:1.5,n:2},b:{s:1.5,n:2}});const R=useRef({});R.current={b,turn};
 const cnt=c=>b.flat().filter(p=>p&&p.toLowerCase()===c).length,other=me==='w'?'b':'w';
 const top=mode==='bot'?{username:bot.name,avatar:botImg(bot.n)}:mode==='local'?{username:"Qizil o'yinchi"}:opp;
 const mv=show&&!res&&(mode==='local'||turn===me)?ms.map(m=>m.path[0]):[];
 const play=useCallback(m=>{const{b:bb,turn:tt}=R.current;const gs=m.caps.map(([y,x])=>({r:y,c:x,p:bb[y][x],id:Math.random()}));if(gs.length){setGhosts(gs);setTimeout(()=>setGhosts([]),700)}const q=moveQuality(bb,tt,m);if(q!==null)setIq(x=>({...x,[tt]:{s:x[tt].s+q,n:x[tt].n+1}}));setLast({from:m.path[0],to:m.path[m.path.length-1]});setB(x=>apply(x,m));setTurn(t=>t==='w'?'b':'w');setSel(null);setHint(null)},[]);
 useEffect(()=>{if(mode!=='online')return;sock.on('move',play);sock.on('over',setRes);sock.on('coins',setGain);return()=>{sock.off('move',play);sock.off('over',setRes);sock.off('coins',setGain)}},[]);
 useEffect(()=>{if(!res&&!ms.length)setRes(turn===me?'loss':'win')},[b,turn]);
 useEffect(()=>{if(!res)return;if(mode!=='local'&&iq[me].n>=5)api('/api/iq','POST',{iq:iqOf(iq[me])},localStorage.t);if(mode==='bot')api('/api/result','POST',{win:res==='win',level:bot.n},localStorage.t).then(r=>r.gain&&setGain(r.gain));
  else if(res==='loss')sock.emit('end')},[res]);
 useEffect(()=>{if(mode!=='bot'||res||turn===me||!ms.length)return;
  const t=setTimeout(()=>{const m=bestMove(b,turn,bot.d);m&&play(m)},400);return()=>clearTimeout(t)},[b,turn,res]);
 const click=(r,c)=>{if(res||(mode!=='local'&&turn!==me))return;const p=b[r][c];
  if(p&&p.toLowerCase()===turn&&ms.some(m=>m.path[0][0]===r&&m.path[0][1]===c))return setSel([r,c]);
  if(sel){const m=ms.find(m=>m.path[0][0]===sel[0]&&m.path[0][1]===sel[1]&&m.path.at(-1)[0]===r&&m.path.at(-1)[1]===c);
   if(m){play(m);mode==='online'&&sock.emit('move',m)}}};
 const dests=sel&&ms.filter(m=>m.path[0][0]===sel[0]&&m.path[0][1]===sel[1]).map(m=>m.path.at(-1));
 const tip=()=>{const m=bestMove(b,turn,4);m&&setHint([m.path[0],m.path.at(-1)])};
 return <div className="game"><div><div className={'pbar'+(turn!==me&&!res?' act':'')}><Av u={top}/><b>{top.username}</b><span className="iq" title="Yurishlar sifati bo'yicha IQ">🧠 IQ <b key={iqOf(iq[other])} className="pop">{iqOf(iq[other])}</b></span><span className="cap"><i className={'dot '+me}/>{12-cnt(me)}</span></div>
  <Board b={b} me={me} sel={sel} dests={dests} hint={hint} mv={mv} last={last} ghosts={ghosts} shake={ghosts.length>0} click={click}/>
  <div className={'pbar'+(turn===me&&!res?' act':'')}><Av u={user}/><b>{user.username}</b><span className="iq" title="Yurishlar sifati bo'yicha IQ">🧠 IQ <b key={iqOf(iq[me])} className="pop">{iqOf(iq[me])}</b></span><span className="cap"><i className={'dot '+other}/>{12-cnt(other)}</span><span>{mode==='local'?(turn==='w'?'Qora yuradi':'Qizil yuradi'):turn===me?'Sizning yurishingiz':'Raqib yurishi'}</span></div></div>
  <div className="card side">{res&&(mode==='local'||res==='win')&&<Confetti/>}{res&&<div className="banner"><span>{mode==='local'?(turn==='w'?'Qizil yutdi!':'Qora yutdi!'):res==='win'?"🏆 G'alaba!":"Mag'lubiyat"}</span></div>}{res&&<h2 className="pop">{mode==='local'?(turn==='w'?'Qizil yutdi!':'Qora yutdi!'):res==='win'?'🏆 Siz yutdingiz!':'Siz yutqazdingiz'}</h2>}
   {gain>0&&<div className="gain pop">+{gain} 🪙 coin!</div>}<div className="row"><CoachImg c={coach} s={44}/><div><small>Sizning ustozingiz</small><br/><b>{coach?.name}</b></div></div><label className="chk"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/>Yurishlarni ko'rsatish</label><small>Majburiy urish: yoqilgan</small><button onClick={tip} disabled={(mode!=='local'&&turn!==me)||!!res}>💡 Ustoz maslahati</button>
   <button onClick={()=>res?onExit():(mode==='online'?setRes('loss'):onExit())}>{res?'Chiqish':(mode==='online'?'Taslim bo\'lish':'Chiqish')}</button></div></div>}


const PUZ=[{fen:'6k1/5ppp/8/8/8/8/5PPP/3R2K1',sol:'d1d8'},{fen:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR',sol:'h5f7'},
 {fen:'6rk/6pp/8/6N1/8/8/8/6K1',sol:'g5f7'},{fen:'7k/8/6K1/8/8/8/8/5Q2',sol:'f1f8'},{fen:'r5k1/5ppp/8/8/8/8/5PPP/R3R1K1',sol:'a1a8'}];
const GL={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'},parse=f=>f.split('/').map(r=>[...r].flatMap(ch=>/\d/.test(ch)?Array(+ch).fill(null):[ch]));
function Chess({token,setUser}){
 const [i,setI]=useState(0),[bd,setBd]=useState(()=>parse(PUZ[0].fen)),[sel,setSel]=useState(null),[st,setSt]=useState(''),[done,setDone]=useState([]),[gain,setGain]=useState(0);
 const load=n=>{setI(n);setBd(parse(PUZ[n].fen));setSel(null);setSt('');setGain(0)};
 const click=(r,c)=>{if(st==='ok')return;const p=bd[r][c];
  if(p&&p===p.toUpperCase()){setSel([r,c]);return}if(!sel)return;
  const u='abcdefgh'[sel[1]]+(8-sel[0])+'abcdefgh'[c]+(8-r);
  if(u===PUZ[i].sol){const nb=bd.map(x=>x.slice());nb[r][c]=nb[sel[0]][sel[1]];nb[sel[0]][sel[1]]=null;setBd(nb);setSt('ok');setDone(d=>d.includes(i)?d:[...d,i]);api('/api/puzzle','POST',{id:String(i)},token).then(r=>{if(r.coins!==undefined)setUser(r);r.gain&&setGain(r.gain)})}
  else{setSt('bad');setTimeout(()=>setSt(''),600)}setSel(null)};
 return <div className="card chess"><h2>♞ Shaxmat masalasi</h2><small>Oq yuradi. 1 yurishda mat qiling.</small>
  <div className={'cb '+st}>{bd.map((row,r)=>row.map((p,c)=><div key={r+'-'+c} onClick={()=>click(r,c)} className={'cs '+((r+c)%2?'d':'l')+(sel&&sel[0]===r&&sel[1]===c?' sel':'')}>{p&&<span className={'cp '+(p===p.toUpperCase()?'w':'k')}>{GL[p.toLowerCase()]}</span>}</div>))}</div>
  <div className="row"><div className="badge">{i+1}</div><div style={{flex:1}}><b>{st==='ok'?"✓ To'g'ri! Mat!"+(gain?' +'+gain+' 🪙':''):st==='bad'?"Noto'g'ri, yana urining":"O'ynang, yechish uchun"}</b><div className="prog"><i style={{width:done.length/PUZ.length*100+'%'}}/></div><small>{done.length}/{PUZ.length} yechildi</small></div></div>
  <div className="row"><button disabled={i===0} onClick={()=>load(i-1)}>←</button><button className="big" style={{flex:1}} onClick={()=>load((i+1)%PUZ.length)}>{st==='ok'?'Keyingi masala':'Boshqa masala'}</button></div></div>}

function Friends({token,sock}){
 const [d,setD]=useState({friends:[],incoming:[]}),[name,setName]=useState(''),[msg,setMsg]=useState('');
 const load=useCallback(()=>api('/api/friends','GET',null,token).then(r=>!r.error&&setD(r)),[token]);
 useEffect(()=>{load();const t=setInterval(load,4000);return()=>clearInterval(t)},[load]);
 const act=async(p,body)=>{const r=await api(p,'POST',body,token);setMsg(r.error||r.msg||'');load()};
 return <div className="card"><h2>👥 Do'stlar</h2>
  <div className="row"><input style={{flex:1}} placeholder="Do'stingiz username'i" value={name} onChange={e=>setName(e.target.value)}/><button className="big" style={{padding:'10px 18px',fontSize:15}} onClick={async()=>{await act('/api/friends/add',{username:name});setName('')}}>Qo'shish</button></div>
  {msg&&<small className="pop">{msg}</small>}
  {d.incoming.length>0&&<><h3>So'rovlar</h3>{d.incoming.map(u=><div className="row frow" key={u.id}><Av u={u} s={36}/><b>{u.username}</b><button className="big" style={{padding:'8px 14px',fontSize:14}} onClick={()=>act('/api/friends/accept',{id:u.id})}>Qabul</button><button onClick={()=>act('/api/friends/remove',{id:u.id})}>Rad</button></div>)}</>}
  <h3>Do'stlarim ({d.friends.length})</h3>{d.friends.length===0&&<small>Hali do'st yo'q. Username orqali qo'shing.</small>}
  {d.friends.map(u=><div className="row frow" key={u.id}><span className={'od '+(u.online?'on':'')}/><Av u={u} s={36}/><b>{u.username}</b><small>{u.rating}</small>
   <button disabled={!u.online} onClick={()=>{sock.emit('challenge',u.id);setMsg(u.username+' ga taklif yuborildi')}}>{u.online?'⚔️ Chaqirish':'Offlayn'}</button><button onClick={()=>act('/api/friends/remove',{id:u.id})}>✕</button></div>)}</div>}

const Bg=()=><div className="bg">{[...Array(14)].map((_,i)=><i key={i} className={i%2?'r':'k'} style={{left:(i*7.3)%100+'%',width:30+(i*13)%50,height:30+(i*13)%50,animationDuration:12+(i*3)%14+'s',animationDelay:-(i*2)+'s'}}/>)}</div>;

const SLOTS={board:'🏁 Doskalar',pieces:'⚫ Donalar',frame:'🖼 Ramkalar'};
const Prev=({x})=>x.slot==='board'?<div className="mini" data-board={x.key}>{[...Array(16)].map((_,i)=><i key={i} className={((i>>2)+i)%2?'d':'l'}/>)}</div>
 :x.slot==='pieces'?<div className="pp" data-pieces={x.key}><div className="pc w"/><div className="pc b"/></div>
 :<div className="pp"><Av u={{username:'A',equip:{frame:x.key}}} s={52}/></div>;
function Shop({token,user,setUser}){
 const [items,setItems]=useState([]),[tab,setTab]=useState('board'),[msg,setMsg]=useState('');
 useEffect(()=>{api('/api/shop','GET',null,token).then(r=>r.items&&setItems(r.items))},[token]);
 const call=async(p,b)=>{const r=await api(p,'POST',b,token);r.error?setMsg(r.error):(setUser(r),setMsg(''))};
 const eq=user.equip||{},own=user.owned||[];
 return <div className="card shop"><div className="row"><h2 style={{flex:1}}>🛒 Market</h2><div key={user.coins} className="coinpill pop">🪙 {user.coins||0}</div></div>
  <div className="tabs">{Object.entries(SLOTS).map(([k,v])=><button key={k} className={tab===k?'big':''} onClick={()=>setTab(k)}>{v}</button>)}</div>
  {msg&&<small className="err">{msg}</small>}
  <div className="shopgrid">{items.filter(x=>x.slot===tab).map(x=>{const has=own.includes(x.id),on=eq[x.slot]===x.key;
   return <div className={'item'+(on?' on':'')} key={x.id}><Prev x={x}/><b>{x.name}</b>
    {has?<button className={on?'':'big'} onClick={()=>call('/api/shop/equip',{slot:x.slot,key:on?null:x.key})}>{on?'Yechish':'Tanlash'}</button>
    :<button className="big" disabled={(user.coins||0)<x.price} onClick={()=>call('/api/shop/buy',{id:x.id})}>🪙 {x.price}</button>}</div>})}</div>
  <small>Coin olish: botni yutsangiz (5 dan 25 gacha), onlayn g'alaba (30), har bir yangi shaxmat masalasi (5).</small></div>}

function Main(){
 const [token,setToken]=useState(localStorage.t||''),[user,setUser]=useState(null),[view,setView]=useState('home'),[game,setGame]=useState(null),[lb,setLb]=useState([]),[wait,setWait]=useState(false),[down,setDown]=useState(''),[inv,setInv]=useState(null);
 const logout=()=>{localStorage.removeItem('t');setToken('');setUser(null)};
 const refresh=useCallback(()=>token&&api('/api/me','GET',null,token).then(u=>u.error==='401'?logout():u.error?setDown(u.error):(setDown(''),setUser(u))),[token]);
 useEffect(()=>{refresh()},[token]);
 useEffect(()=>{view==='top'&&api('/api/leaderboard').then(setLb)},[view]);
 const sock=useMemo(()=>token?io(API,{auth:{token}}):null,[token]);
 useEffect(()=>()=>{sock&&sock.disconnect()},[sock]);
 useEffect(()=>{const e=user?.equip||{},r=document.documentElement;r.dataset.board=e.board||'';r.dataset.pieces=e.pieces||''},[user]);
 useEffect(()=>{if(!sock)return;const f=d=>{setInv(null);setWait(false);setGame({mode:'online',me:d.color,opp:d.opp,sock})};const ci=u=>setInv({u,kind:'in'}),cn=u=>setInv({u,kind:'no'});sock.on('start',f);sock.on('challenged',ci);sock.on('declined',cn);return()=>{sock.off('start',f);sock.off('challenged',ci);sock.off('declined',cn)}},[sock]);
 if(!token)return <Auth onToken={t=>{localStorage.t=t;setToken(t)}}/>;
 if(!user)return <div className="card"><p>{down||'Yuklanmoqda...'}</p>{down&&<><button onClick={refresh}>Qayta urinish</button><button onClick={logout}>Chiqish</button></>}</div>;
 if(!user.username||!user.coach)return <Setup user={user} token={token} onDone={setUser}/>;
 const coach=COACHES.find(c=>c.id===user.coach);
 if(game)return <Game g={game} user={user} coach={coach} onExit={()=>{setGame(null);refresh()}}/>;
 return <div className="app"><div key={user.coins} className="coinpill fixed pop" onClick={()=>setView('shop')}>🪙 {user.coins||0}</div>{inv&&<div className="invite"><Av u={inv.u}/><span><b>{inv.u.username}</b>{inv.kind==='in'?" sizni o'yinga chaqirdi":" taklifni rad etdi"}</span>{inv.kind==='in'?<><button className="big" style={{padding:'8px 16px',fontSize:14}} onClick={()=>{sock.emit('accept',inv.u.id);setInv(null)}}>Qabul</button><button onClick={()=>{sock.emit('decline',inv.u.id);setInv(null)}}>Rad</button></>:<button onClick={()=>setInv(null)}>OK</button>}</div>}<nav><b>♟ Checkers</b><a onClick={()=>setView('home')}>O'ynash</a><a onClick={()=>setView('top')}>Reyting</a><a onClick={()=>setView('chess')}>Shaxmat</a><a onClick={()=>setView('friends')}>Do'stlar</a><a onClick={()=>setView('shop')}>🛒 Market</a><a onClick={()=>setView('profile')}>Profil</a><a onClick={logout}>Chiqish</a></nav>
  {view==='profile'&&<Setup user={user} token={token} onDone={u=>{setUser(u);setView('home')}}/>}
  {view==='chess'&&<Chess token={token} setUser={setUser}/>}{view==='shop'&&<Shop token={token} user={user} setUser={setUser}/>}{view==='friends'&&<Friends token={token} sock={sock}/>}{view==='top'&&<div className="card"><h2>Reyting jadvali</h2>{lb.map((u,i)=><div className="row lb" key={u.id}><span>{i+1}</span><Av u={u} s={32}/><b>{u.username}</b><span>{level(u.rating)}</span><span>{u.rating}</span><small>🧠 {u.iq||'—'}</small><small>{u.wins}G / {u.losses}M</small></div>)}</div>}
  {view==='home'&&<div className="home"><div className="card hero"><Av u={user} s={76}/><div className="who"><h2>{user.username}</h2><small>{level(user.rating)} · Ustoz: {coach.name}</small></div><div className="rate"><b>{user.rating}</b><small>{user.wins} g'alaba · {user.losses} mag'lubiyat</small><small>🧠 O'rtacha IQ: {user.iq||'—'}</small><small>🪙 {user.coins||0} coin</small></div></div>
   <div className="card"><h3>Onlayn o'yin</h3><button className="big" disabled={wait} onClick={()=>{setWait(true);sock.emit('find')}}>{wait?'Raqib qidirilmoqda...':'Raqib topish'}</button>{wait&&<button onClick={()=>{sock.emit('cancel');setWait(false)}}>Bekor qilish</button>}</div>
   <div className="card"><h3>Ikki o'yinchi</h3><button onClick={()=>setGame({mode:'local',me:'w'})}>Do'st bilan bitta qurilmada</button></div>
   <div className="card"><h3>Botlarga qarshi</h3><div className="bots">{BOTS.map(x=><div className="bot" key={x.n} onClick={()=>setGame({mode:'bot',me:'w',bot:x})}><img className="av" width="52" height="52" src={botImg(x.n)}/><span className="bars">{[1,2,3,4].map(k=><i key={k} className={k<=x.n?'on':''}/>)}</span><b>{x.name}</b></div>)}</div></div></div>}</div>}

export default function App(){const [t,setT]=useState(localStorage.theme||'day');
 useEffect(()=>{document.documentElement.dataset.theme=t;localStorage.theme=t},[t]);
 return <><button className="theme" onClick={()=>setT(t==='day'?'night':'day')}>{t==='day'?'🌙 Tun':'☀️ Tong'}</button><Bg/><Main/></>}
