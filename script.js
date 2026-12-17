/* Mushroom Quest — all artwork is drawn with Canvas; no external game assets needed. */
$(function(){
  const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
  const W=960,H=540,keys={left:false,right:false,jump:false};
  let state='welcome',score=0,lives=3,timeLeft=90,level=1,camera=0,last=0,acc=0,raf=0;
  let player,platforms,coins,enemies,powerups,particles,goal,worldWidth,invulnerable=0;
  let audioCtx=null,musicTimer=null,musicOn=true,musicStep=0;
  const $screens=$('#welcomeScreen,#instructionsScreen,#pauseScreen,#gameOverScreen,#victoryScreen');
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const rect=(x,y,w,h)=>({x,y,w,h});
  function sound(freq=440,duration=.09,type='sine',volume=.045){
    if(!musicOn)return;
    try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch(e){}
  }
  function startMusic(){
    if(!musicOn||musicTimer)return;
    const notes=[523,659,784,659,587,698,880,698,523,659,784,988,880,784,659,587];
    musicTimer=setInterval(()=>{if(state!=='playing'||!musicOn)return;const f=notes[musicStep++%notes.length];sound(f,.16,'triangle',.012)},230);
  }
  function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}}
  function jingle(kind){({jump:()=>sound(390,.11,'square'),coin:()=>{sound(740,.08);setTimeout(()=>sound(990,.1),70)},stomp:()=>sound(170,.16,'triangle'),power:()=>{sound(500,.12);setTimeout(()=>sound(700,.12),90);setTimeout(()=>sound(900,.18),180)},hurt:()=>sound(110,.3,'sawtooth'),win:()=>[523,659,784,1046].forEach((f,i)=>setTimeout(()=>sound(f,.22),i*130)),over:()=>[392,330,262,196].forEach((f,i)=>setTimeout(()=>sound(f,.25),i*180))}[kind]||(()=>{}))();}
  function show(id){$screens.addClass('hidden');$(id).removeClass('hidden')}
  function hud(){$('#score').text(String(score).padStart(4,'0'));$('#lives').text(lives);$('#timer').text(Math.ceil(timeLeft));$('#world').text('1-'+level)}
  function resetLevel(){
    worldWidth=level===1?2600:3300;camera=0;invulnerable=0;
    player={x:65,y:390,w:34,h:48,vx:0,vy:0,onGround:false,jumps:0,face:1,walk:0,power:0};
    platforms=[rect(0,485,610,80),rect(690,485,520,80),rect(1290,485,590,80),rect(1970,485,700,80)];
    const add=(x,y,w,h)=>platforms.push(rect(x,y,w,h));
    if(level===1){add(270,390,150,18);add(490,325,130,18);add(780,390,150,18);add(1000,340,150,18);add(1390,390,160,18);add(1630,325,140,18);add(2070,385,160,18);add(2310,320,160,18)}
    else{add(220,400,120,18);add(410,345,130,18);add(650,285,140,18);add(900,390,120,18);add(1120,325,140,18);add(1430,390,130,18);add(1640,300,150,18);add(1920,380,120,18);add(2180,310,150,18);add(2500,370,140,18)}
    coins=[];for(let x=180;x<worldWidth-220;x+=level===1?105:85){let y=level===1?390-(Math.sin(x*.018)+1)*40:350-(Math.sin(x*.021)+1)*48;coins.push({x,y,r:10,t:Math.random()*6,got:false})}
    enemies=[];for(let x=440;x<worldWidth-280;x+=level===1?390:290)enemies.push({x,y:451,w:34,h:32,vx:level===1?1.05:1.5,alive:true,min:x-95,max:x+95});
    powerups=[{x:level===1?1080:1540,y:300,r:15,got:false}];
    particles=[];goal={x:worldWidth-125,y:295};timeLeft=level===1?90:105;hud();
  }
  function start(){score=0;lives=3;level=1;resetLevel();state='playing';show(null);last=performance.now();cancelAnimationFrame(raf);startMusic();raf=requestAnimationFrame(loop)}
  function pause(){if(state!=='playing')return;state='paused';stopMusic();show('#pauseScreen')}
  function resume(){if(state!=='paused')return;state='playing';show(null);last=performance.now();startMusic();raf=requestAnimationFrame(loop)}
  function loseLife(){if(invulnerable>0)return;lives--;invulnerable=110;player.vx=-player.face*4;player.vy=-7;jingle('hurt');hud();if(lives<=0){state='over';$('#finalScore').text(score);show('#gameOverScreen');jingle('over')}}
  function overlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
  function spawnBits(x,y,color,n=8){for(let i=0;i<n;i++)particles.push({x,y,vx:(Math.random()-.5)*5,vy:-Math.random()*4-1,life:35,color})}
  function update(dt){
    const p=player,step=dt/16.667;
    if(invulnerable>0)invulnerable-=step;if(p.power>0)p.power-=step;
    p.vx=(keys.left?-1:0)+(keys.right?1:0);if(p.vx){p.vx*=keys.run?5.1:3.5;p.face=Math.sign(p.vx);p.walk+=step*.18}
    else p.vx*=.75;
    p.x+=p.vx*step;p.x=clamp(p.x,0,worldWidth-p.w);
    p.vy+=.52*step;p.vy=Math.min(p.vy,13);p.y+=p.vy*step;p.onGround=false;
    for(const pl of platforms){if(overlap(p,pl)){if(p.vy>=0&&p.y+p.h-p.vy*step<=pl.y+8){p.y=pl.y-p.h;p.vy=0;p.onGround=true;p.jumps=0}else if(p.vy<0&&p.y-p.vy*step>=pl.y+pl.h-5){p.y=pl.y+pl.h;p.vy=1}}}
    if(p.y>H+80){loseLife();p.x=Math.max(40,p.x-120);p.y=330;p.vy=0}
    for(const c of coins){c.t+=.08*step;if(!c.got&&overlap(p,{x:c.x-c.r,y:c.y-c.r,w:c.r*2,h:c.r*2})){c.got=true;score+=10;spawnBits(c.x,c.y,'#ffd34f',5);jingle('coin');hud()}}
    for(const e of enemies){if(!e.alive)continue;e.x+=e.vx*step;if(e.x<e.min||e.x+e.w>e.max)e.vx*=-1;
      if(overlap(p,e)){if(p.vy>1&&p.y+p.h-e.y<22){e.alive=false;p.vy=-8;score+=100;spawnBits(e.x+16,e.y,'#f47765',12);jingle('stomp');hud()}else if(invulnerable<=0)loseLife()}
    }
    for(const power of powerups){if(!power.got&&overlap(p,{x:power.x-15,y:power.y-15,w:30,h:30})){power.got=true;p.power=550;score+=50;spawnBits(power.x,power.y,'#fff078',16);jingle('power');hud()}}
    particles.forEach(a=>{a.x+=a.vx*step;a.y+=a.vy*step;a.vy+=.15*step;a.life-=step});particles=particles.filter(a=>a.life>0);
    camera=clamp(p.x-W*.38,0,worldWidth-W);
    if(p.x>goal.x-5){if(level===1){state='victory';$('#victoryScore').text(score);show('#victoryScreen')}else{state='victory';$('#victoryScore').text(score);show('#victoryScreen')}jingle('win')}
  }
  function rounded(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function drawCloud(x,y,s=1){ctx.fillStyle='#ffffffd9';ctx.beginPath();ctx.arc(x,y,22*s,0,Math.PI*2);ctx.arc(x+23*s,y-10*s,27*s,0,Math.PI*2);ctx.arc(x+52*s,y,20*s,0,Math.PI*2);ctx.fill()}
  function draw(){
    ctx.clearRect(0,0,W,H);
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#71c9f0');sky.addColorStop(1,'#c5eff5');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.save();ctx.translate(-camera*.22,0);
    for(let i=0;i<9;i++){let x=i*390-80;ctx.fillStyle='#8ecb9a';ctx.beginPath();ctx.moveTo(x,485);ctx.lineTo(x+160,230+(i%3)*28);ctx.lineTo(x+330,485);ctx.fill();ctx.fillStyle='#b7dfb0';ctx.beginPath();ctx.moveTo(x+160,230+(i%3)*28);ctx.lineTo(x+210,330);ctx.lineTo(x+120,300);ctx.fill()}
    for(let i=0;i<12;i++)drawCloud(i*300+80,70+(i%3)*48,.8+(i%2)*.3);
    ctx.restore();
    ctx.save();ctx.translate(-camera,0);
    // distant trees and shrubs
    for(let x=90;x<worldWidth;x+=310){ctx.fillStyle='#9b653f';ctx.fillRect(x+25,405,18,80);ctx.fillStyle='#42ae78';ctx.beginPath();ctx.arc(x+34,390,42,0,7);ctx.fill();ctx.fillStyle='#69c987';ctx.beginPath();ctx.arc(x+10,370,22,0,7);ctx.fill()}
    // ground and platforms
    for(const pl of platforms){ctx.fillStyle='#a86a43';ctx.fillRect(pl.x,pl.y,pl.w,pl.h);ctx.fillStyle='#57bd68';ctx.fillRect(pl.x,pl.y,pl.w,10);ctx.fillStyle='#d18b57';for(let x=pl.x+10;x<pl.x+pl.w;x+=38){ctx.fillRect(x,pl.y+22,24,4);ctx.fillRect(x+12,pl.y+42,4,4)}}
    // decorative brick blocks
    for(let x=300;x<worldWidth-200;x+=510){ctx.fillStyle='#d77d45';ctx.fillRect(x,260,44,40);ctx.strokeStyle='#9e543c';ctx.lineWidth=3;ctx.strokeRect(x,260,44,40);ctx.beginPath();ctx.moveTo(x,280);ctx.lineTo(x+44,280);ctx.moveTo(x+22,260);ctx.lineTo(x+22,280);ctx.stroke()}
    // pipes
    for(let x=560;x<worldWidth-300;x+=690){ctx.fillStyle='#1d9c68';ctx.fillRect(x,405,58,80);ctx.fillStyle='#37c987';ctx.fillRect(x+7,413,10,68);ctx.fillStyle='#168456';ctx.fillRect(x-7,395,72,18);ctx.fillStyle='#75e2a0';ctx.fillRect(x-2,397,10,12)}
    // coins
    for(const c of coins)if(!c.got){ctx.save();ctx.translate(c.x,c.y+Math.sin(c.t)*3);ctx.scale(.65+Math.abs(Math.sin(c.t))*.35,1);ctx.fillStyle='#ffcb3d';ctx.beginPath();ctx.ellipse(0,0,c.r,c.r*1.25,0,0,7);ctx.fill();ctx.strokeStyle='#fff19a';ctx.lineWidth=3;ctx.stroke();ctx.restore()}
    // power-up star
    for(const q of powerups)if(!q.got){ctx.save();ctx.translate(q.x,q.y+Math.sin(performance.now()/180)*5);ctx.rotate(performance.now()/500);ctx.fillStyle='#ffed68';ctx.beginPath();for(let i=0;i<10;i++){let r=i%2?7:17,a=i*Math.PI/5-Math.PI/2;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r)}ctx.closePath();ctx.fill();ctx.restore()}
    // enemies
    for(const e of enemies)if(e.alive){rounded(e.x,e.y+7,e.w,e.h-7,12,'#9b5948');ctx.fillStyle='#d98162';ctx.beginPath();ctx.arc(e.x+17,e.y+13,15,Math.PI,0);ctx.fill();ctx.fillStyle='white';ctx.fillRect(e.x+8,e.y+16,7,8);ctx.fillRect(e.x+21,e.y+16,7,8);ctx.fillStyle='#26324a';ctx.fillRect(e.x+11,e.y+19,3,4);ctx.fillRect(e.x+24,e.y+19,3,4);ctx.fillStyle='#633c39';ctx.fillRect(e.x+5,e.y+30,9,4);ctx.fillRect(e.x+22,e.y+30,9,4)}
    // goal flag
    ctx.fillStyle='#f8f3d9';ctx.fillRect(goal.x+20,goal.y,7,190);ctx.fillStyle='#ff6b5f';ctx.beginPath();ctx.moveTo(goal.x+27,goal.y+5);ctx.lineTo(goal.x+90,goal.y+28);ctx.lineTo(goal.x+27,goal.y+52);ctx.fill();ctx.fillStyle='#f5ca58';ctx.beginPath();ctx.arc(goal.x+23,goal.y,8,0,7);ctx.fill();
    // player shadow and character
    const p=player;ctx.fillStyle='#35536a44';ctx.beginPath();ctx.ellipse(p.x+17,486,20,5,0,0,7);ctx.fill();
    if(invulnerable<=0||Math.floor(invulnerable/7)%2===0){
      // legs
      ctx.fillStyle='#4b65a9';ctx.fillRect(p.x+6,p.y+31,10,16);ctx.fillRect(p.x+20,p.y+31,10,16);
      ctx.fillStyle='#633d38';ctx.fillRect(p.x+3,p.y+43,14,6);ctx.fillRect(p.x+19,p.y+43,14,6);
      // body
      rounded(p.x+4,p.y+19,27,22,6,p.power>0?'#f5c943':'#e95f57');
      ctx.fillStyle='#f4c8a0';ctx.beginPath();ctx.arc(p.x+17,p.y+14,14,0,7);ctx.fill();
      // cap
      ctx.fillStyle='#e84f4d';ctx.beginPath();ctx.arc(p.x+17,p.y+10,15,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(p.x+3,p.y+8,29,6);
      ctx.fillStyle='#fff0db';ctx.beginPath();ctx.arc(p.x+17,p.y+5,4,0,7);ctx.fill();
      ctx.fillStyle='#27334a';ctx.fillRect(p.x+(p.face>0?22:8),p.y+13,3,5);
      ctx.fillStyle='#fff';ctx.fillRect(p.x+12,p.y+25,5,5);ctx.fillRect(p.x+22,p.y+25,5,5);
    }
    for(const a of particles){ctx.globalAlpha=clamp(a.life/35,0,1);ctx.fillStyle=a.color;ctx.fillRect(a.x,a.y,5,5);ctx.globalAlpha=1}
    ctx.restore();
    // world progress bar
    ctx.fillStyle='#ffffff77';ctx.fillRect(18,16,170,7);ctx.fillStyle='#ffce58';ctx.fillRect(18,16,170*player.x/worldWidth,7);
    ctx.fillStyle='#fff';ctx.font='900 11px Nunito';ctx.fillText('ADVENTURE PROGRESS',18,11);
  }
  function loop(now){if(state!=='playing')return;let dt=Math.min(40,now-last||16.67);last=now;acc+=dt;if(acc>=1000){timeLeft-=1;acc-=1000;hud();if(timeLeft<=0){loseLife();timeLeft=30}}
    update(dt);draw();if(state==='playing')raf=requestAnimationFrame(loop)}
  function jump(){if(state!=='playing')return;if(player.onGround||player.jumps<2){player.vy=player.jumps===0?-11.8:-9.5;player.onGround=false;player.jumps++;jingle('jump')}}
  function keyDown(e){const k=e.key.toLowerCase();if(['arrowleft','arrowright','arrowup',' ','a','d','escape'].includes(k))e.preventDefault();if(k==='arrowleft'||k==='a')keys.left=true;if(k==='arrowright'||k==='d')keys.right=true;if(k==='shift')keys.run=true;if((k===' '||k==='arrowup'||k==='w')&&!e.repeat)jump();if(k==='escape'){state==='playing'?pause():state==='paused'?resume():null}}
  function keyUp(e){const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')keys.left=false;if(k==='arrowright'||k==='d')keys.right=false;if(k==='shift')keys.run=false}
  $(document).on('keydown',keyDown).on('keyup',keyUp).on('visibilitychange',()=>{if(document.hidden&&state==='playing')pause()});
  function holdButton(id,key){const el=$(id);el.on('pointerdown',e=>{e.preventDefault();keys[key]=true;el[0].setPointerCapture?.(e.originalEvent.pointerId)}).on('pointerup pointercancel lostpointercapture',()=>keys[key]=false)}
  holdButton('#leftBtn','left');holdButton('#rightBtn','right');$('#jumpBtn').on('pointerdown',e=>{e.preventDefault();jump()});
  $('#startBtn,#retryBtn').on('click',start);$('#instructionsBtn').on('click',()=>show('#instructionsScreen'));$('#backBtn').on('click',()=>show('#welcomeScreen'));
  $('#resumeBtn').on('click',resume);$('#pauseRestartBtn').on('click',start);$('#victoryRestartBtn').on('click',start);
  $('#nextBtn').on('click',()=>{level=2;resetLevel();state='playing';show(null);last=performance.now();startMusic();raf=requestAnimationFrame(loop)});
  $('#soundToggle').on('click',function(){musicOn=!musicOn;$(this).text(musicOn?'♫':'♪');$(this).toggleClass('muted',!musicOn);if(musicOn&&state==='playing')startMusic();else stopMusic()});
  // Draw a preview behind the welcome panel.
  resetLevel();draw();
});