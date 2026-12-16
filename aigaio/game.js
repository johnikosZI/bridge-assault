import { createAudio } from './audio.js'
import { categories, englishRules } from './language.js'
import puzzles from './puzzles.json'
import landscape from './scenery.svg?raw'

document.body.insertAdjacentHTML('afterbegin', landscape)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
}

const $ = id => document.getElementById(id)
const alphabet = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'
const vowel = l => 'ΑΕΗΙΟΥΩ'.includes(l)
const clean = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
const money = n => prefs.english ? '€'+n.toLocaleString('en') : n.toLocaleString('el-GR')+' €'
const pick = array => array[Math.floor(Math.random()*array.length)]
const puzzlesList = Object.entries(puzzles).flatMap(([category,list])=>list.map(answer=>({category,answer})))
const symbols = [
 'M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4ZM4 16q0-4 4-4h12M9 8h6M9 16h6',
 'M12 2l3 7 7 .5-5.4 5 1.6 7L12 18l-6.2 3.5 1.6-7-5.4-5 7-.5Z',
 'M2 18h20M4 15a8 8 0 0 1 16 0ZM12 4v3M10 4h4',
 'M12 22Q3 13 4 10a8 8 0 1 1 16 0Q20 15 12 22ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 'M2 8l10-6 10 6ZM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20',
 'M5 4h14q3 0 3 3v8q0 3-3 3H9l-6 4v-5Q2 16 2 14V7q0-3 3-3ZM7 11h.1m4.9 0h.1m4.9 0h.1'
]
const wedges = [300,150,500,'ΠΑΣΟ',200,400,250,700,100,350,'ΜΗΔΕΝ',600,200,450,1000,250]
const paints = ['#098988','#ec5747','#ffc442','#633f89','#1689c5','#ed6548','#058979','#ffbc35','#1263a1','#d43759','#152d4b','#14858a','#ffa936','#266cc3','#e33e41','#209b83']
function drawWheel(){
 let segments='',lights=''
 wedges.forEach((n,i)=>{
   const angle=i*360/16, x=171*Math.sin(Math.PI/16), y=-171*Math.cos(Math.PI/16)
   const label=typeof n==='number'?money(n):n==='ΠΑΣΟ'?tr(n,'PASS'):tr(n,'ZERO')
   const fg=[2,7,12].includes(i)?'#593513':'#fff'
   segments+='<g transform="rotate('+angle+')"><path d="M0 0L-'+x+' '+y+'A171 171 0 0 1 '+x+' '+y+'Z" stroke="#fff3c0" stroke-width="1.9" fill="'+paints[i]+'"/><text transform="translate(0 -116) rotate(90)" text-anchor="middle" dominant-baseline="central" fill="'+fg+'">'+label+'</text></g>'
 })
 for(let j=0;j<32;j++) lights+='<circle transform="rotate('+11.25*j+')" cy="-182" r="4.8" stroke="#efaa4a" fill="#fff5be"/>'
 $('disc').innerHTML=segments
 $('lights').innerHTML=lights
}
function scenery(){
 let seed=42
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 let glints='',homes='',flowers=''
 for(let i=0;i<480;i++){
   const y=rand()**1.5
   glints+='<path d="M'+Math.floor(rand()*1440)+' '+Math.floor(341+y*558)+'h'+Math.floor(4+rand()*65)+'" stroke="'+(i%3?'white':'#005892')+'" stroke-linecap="round" stroke-width="'+(1+y*3)+'" opacity="'+(.08+rand()*.34)+'"/>'
 }
 for(let i=0;i<65;i++){
   const x=rand()*190, y=315+x*.48+rand()*44
   homes+='<use href="#house" transform="translate('+(i%2?125+x:1358-x)+' '+y+') scale('+(rand()*.4+.16)+')"/>'
 }
 for(let j=0;j<23;j++){
   const right=j%2, x=rand()*75+(j/23)**2*200
   flowers+='<use href="#sprig" transform="translate('+(right?1440-x:x)+' '+(510+j*20+rand()*73)+') scale('+(right?-1:1)+' 1) rotate('+(rand()*90-20)+')"/>'
 }
 $('glints').innerHTML=glints
 $('homes').innerHTML=homes
 $('flowers').innerHTML=flowers
}
scenery()
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
function load(key){try{return JSON.parse(localStorage.getItem('aigaio1.'+key))}catch{return null}}
function store(key,value){try{localStorage.setItem('aigaio1.'+key,JSON.stringify(value))}catch{}}
const prefs={sound:true,easy:true,history:[],english:false,music:35,effects:75,voice:true,...load('prefs')}
const audio=createAudio(prefs)
const tr=(el,en)=>prefs.english?en:el
function language(){
 document.documentElement.lang=tr('el','en')
 document.title=tr('Λέξεις στο Αιγαίο','Aegean Words')
 document.querySelector('h1').lastChild.textContent=document.title
 $('language').textContent=tr('EN','ΕΛ')
 $('language').lang=tr('en','el')
 $('language').title=tr('English','Ελληνικά')
 $('language').setAttribute('aria-label',$('language').title)
 for(const [id,label] of Object.entries({
  sound:tr('Ήχος','Sound'), help:tr('Οδηγίες','Instructions'), settings:tr('Ρυθμίσεις','Settings'),
  close:tr('Κλείσιμο','Close'), tiles:tr('Πίνακας λέξεων','Word board'), wheel:tr('Γύρισε τον τροχό','Spin the wheel')
 })) $(id).setAttribute('aria-label',label)
 $('player').querySelector('b').textContent=tr('Εσύ','You')
 $('cpu').querySelector('b').textContent=tr('Αθηνά','Athena')
 $('spin').lastChild.textContent=tr('Γύρισε','Spin')
 $('solve').textContent=tr('Λύσε το','Solve')
 $('cancel').textContent=tr('Πίσω','Back')
 $('erase').textContent=tr('Σβήσε','Erase')
 $('check').textContent=tr('Έλεγχος','Check')
 drawWheel()
}
let game=load('game'), timer, motion, degree=0, draft=[], cursor=0, phaseBefore='', lastHit=''
function save(){
 if(game.phase==='edit')store('game',{...game,phase:phaseBefore})
 else store('game',game)
 store('prefs',prefs)
}
function later(fn,ms){
 clearTimeout(timer)
 function run(){
  if($('modal').open||document.hidden){timer=setTimeout(run,350);return}
  fn()
 }
 timer=setTimeout(run,ms)
}
function newRound(round=1,total=[0,0],categories=[]){
 clearTimeout(timer)
 if(motion)motion.cancel()
 degree=0
 $('disc').setAttribute('transform','rotate(0)')
 let remaining=puzzlesList.filter(p=>!categories.includes(p.category)&&!prefs.history.includes(p.answer))
 if(!remaining.length){
  prefs.history=prefs.history.slice(-8)
  remaining=puzzlesList.filter(p=>!categories.includes(p.category)&&!prefs.history.includes(p.answer))
 }
 const puzzle=pick(remaining)
 prefs.history.push(puzzle.answer)
 game={...puzzle,round,total,categories:[...categories,puzzle.category],turn:0,bank:[0,0],used:'',phase:'ready',amount:0,notice:'',position:0}
 render()
}
const answer=()=>clean(game.answer)
const remainingLetters=()=>[...new Set(answer().replaceAll(' ',''))].filter(l=>!game.used.includes(l))
const canSpin=()=>remainingLetters().some(l=>!vowel(l))
const hasVowels=()=>remainingLetters().some(vowel)
const cost=()=>canSpin()?100:0
const canBuy=()=>hasVowels()&&game.bank[game.turn]>=cost()
const ours=()=>game.turn===0
function planRows(s,cols){
 const rows=[[]]
 let idx=0
 for(const word of s.split(' ')){
  if(rows.at(-1).length && rows.at(-1).length+1+word.length>cols)rows.push([])
  const row=rows.at(-1)
  if(row.length)row.push(null)
  for(const l of word)row.push(idx++)
  idx++
 }
 return rows
}
function layout(s){
 let cols=Math.max(12,...s.split(' ').map(w=>w.length))
 while(planRows(s,cols).length>3&&cols<16)cols++
 let rows=planRows(s,cols)
 if(rows.length===1)rows.unshift([])
 while(rows.length<3)rows.push([])
 return {cols,rows}
}
function displayTiles(){
 const s=answer(),{cols,rows}=layout(s),editing=game.phase==='edit'
 const tiles=$('tiles'); tiles.dataset.rows=rows.length
 tiles.style.setProperty('--cols',cols)
 let html='',delay=0
 for(const row of rows){
  const start=Math.floor((cols-row.length)/2)
  for(let col=0;col<cols;col++){
   const index=row[col-start]
   if(index==null){html+='<div class="tile empty" aria-hidden="true"></div>';continue}
   const l=s[index], known=game.used.includes(l)||game.phase==='over'
   const letter=known?l:editing?draft[index]||'':''
   const flash=known&&lastHit===l
   const classes=flash?' found':editing&&!known?(cursor===index?' cursor':letter?' written':''):''
   html+='<div class="tile'+classes+'" data-index="'+index+'" style="animation-delay:'+(flash?delay++*.1:0)+'s">'+letter+'</div>'
  }
 }
 tiles.innerHTML=html
 lastHit=''
}
function promptText(){
 const value=money(game.amount)
 const name=ours()?'':tr('Αθηνά · ','Athena · ')
 const {kind,letter,count,prize}=game.notice||{}
 switch(game.phase){
  case 'spin':return ours()?tr('Ο τροχός γυρίζει…','Spinning…'):tr('Η Αθηνά γυρίζει τον τροχό…','Athena is spinning…')
  case 'choose':return value+' · '+(ours()?tr('Διάλεξε σύμφωνο','Pick a consonant'):tr('Η Αθηνά διαλέγει σύμφωνο…','Athena is picking a consonant…'))
  case 'vowel':return ours()?tr('Διάλεξε φωνήεν'+(cost()?' για 100 €':' δωρεάν'),cost()?'Pick a vowel for €100':'Pick a free vowel'):tr('Η Αθηνά διαλέγει φωνήεν…','Athena is picking a vowel…')
  case 'edit':return tr('Συμπλήρωσε τα κενά με τα γράμματα.','Fill the blanks with Greek letters.')
  case 'over':return ours()?tr('Μπράβο! Βρήκες τη λύση!','Well done! You solved it!'):tr('Η Αθηνά βρήκε τη λύση!','Athena solved it!')
  case 'think':return tr('Η Αθηνά προσπαθεί να λύσει τον γρίφο…','Athena is trying to solve it…')
  case 'pass':{
   const lost=ours()?tr('Χάνεις τη σειρά σου.','You lose a turn.'):tr('Η Αθηνά χάνει τη σειρά της.','Athena loses a turn.')
   if(kind==='zero')return tr('Μηδέν στον γύρο! ','Round score reset! ')+lost
   if(kind==='pass')return tr('Πάσο! ','Pass! ')+lost
   if(kind==='wrong')return tr('Δεν είναι αυτή η λύση. Σειρά της Αθηνάς.','Incorrect solution. Athena’s turn.')
   if(kind==='miss')return name+tr('Δεν υπάρχει το '+letter+'.','No '+letter+' in this puzzle.')
   return tr(game.notice,lost)
  }
  case 'hit':
   if(!letter)return tr(game.notice,'Correct!')
   return name+tr('Το '+letter+' υπάρχει '+(count===1?'μία φορά':count+' φορές'),letter+' appears '+(count===1?'once':count+' times'))+'!'+(prize?' +'+money(prize):'')
  default:
   if(!ours())return tr('Σειρά της Αθηνάς…','Athena’s turn…')
   if(!canSpin())return tr('Μένουν μόνο φωνήεντα. Διάλεξε δωρεάν!','Only vowels left. Pick one for free!')
   return tr('Σειρά σου! Γύρισε τον τροχό.','Your turn! Spin the wheel.')
 }
}
function render(){
 const {round,phase,bank,category,used}=game
 $('round').innerHTML=tr('Γύρος ','Round ')+round+'/3'+[1,2,3].map(i=>'<i class="'+(i<round?'done':i===round?'now':'')+'"></i>').join('')
 $('category').textContent=tr(category,categories[category])
 $('symbol').innerHTML='<svg viewBox="0 0 24 24"><path d="'+symbols[Object.keys(puzzles).indexOf(category)]+'"/></svg>'
 displayTiles()
 $('player').classList.toggle('active',ours())
 $('cpu').classList.toggle('active',!ours())
 $('pMoney').textContent=money(bank[0])
 $('cMoney').textContent=money(bank[1])
 $('status').textContent=promptText()
 const ready=ours()&&phase==='ready',editing=phase==='edit',buying=ours()&&phase==='vowel'
 $('spin').disabled=$('wheel').disabled=!ready||!canSpin()
 $('buy').disabled=!buying&&(!ready||!canBuy())
 $('buy').innerHTML=buying?tr('Πίσω','Back'):tr('Φωνήεν','Vowel')+' <small>'+(cost()?money(cost()):tr('δωρεάν','free'))+'</small>'
 $('solve').disabled=!ready
 $('actions').hidden=editing
 $('editing').hidden=!editing
 $('check').disabled=!complete()
 $('erase').disabled=!draft.some(Boolean)
 for(const key of $('keyboard').children){
   const l=key.textContent
   const active=editing||ours()&&!used.includes(l)&&((phase==='choose'&&!vowel(l))||(buying&&vowel(l)))
   key.disabled=!active
   key.className=[vowel(l)?'vowel':'',!editing&&used.includes(l)?'used':'',active?'selectable':'',(buying||phase==='choose')&&!active?'muted':''].join(' ')
 }
 save()
}
function spin(){
 if(game.phase!=='ready'||!canSpin())return
 game.phase='spin'
 game.position=Math.floor(Math.random()*wedges.length)
 game.amount=wedges[game.position]
 render()
 const end=(360-game.position*22.5)%360, start=degree
 const distance=(end-start+360)%360+(ours()?4:3)*360
 const duration=reduced?220:ours()?2600:1550
 let previous=0,begin=performance.now(),frame
 function animate(now){
  const t=Math.min(1,(now-begin)/duration)
  const angle=start+distance*(1-(1-t)**3.3)
  $('disc').setAttribute('transform','rotate('+(reduced?end:angle)+')')
  const tick=Math.floor((angle+11.25)/22.5)
  if(!reduced&&tick!==previous){previous=tick;audio.cue('tick')}
  if(t<1)frame=requestAnimationFrame(animate)
  else{degree=end;motion=null;later(land,140)}
 }
 frame=requestAnimationFrame(animate)
 motion={cancel:()=>cancelAnimationFrame(frame)}
}
function land(){
 if(game.amount==='ΜΗΔΕΝ'){
   game.bank[game.turn]=0
   pass('zero')
 }else if(game.amount==='ΠΑΣΟ')pass('pass')
 else{
  audio.cue('land')
  game.phase='choose';render()
  if(!ours())later(computerLetter,1150)
 }
}
function pass(kind,letter){
 game.phase='pass';game.notice={kind,letter}
 audio.cue(kind==='zero'?'zero':'miss')
 if(ours()&&kind==='pass')audio.say('Πάσο!')
 render()
 later(switchPlayer,1750)
}
function switchPlayer(){
 game.turn=1-game.turn
 nextTurn()
}
function nextTurn(){
 game.phase='ready';game.notice=''
 render()
 if(!ours())later(computer,1100)
}
function guess(l){
 if(game.used.includes(l)||!alphabet.includes(l))return
 if(game.phase!==(vowel(l)?'vowel':'choose'))return
 if(vowel(l))game.bank[game.turn]-=cost()
 game.used+=l
 const count=answer().split(l).length-1
 if(!count)return pass('miss',l)
 lastHit=l
 const prize=vowel(l)?0:count*game.amount
 game.bank[game.turn]+=prize
 if(!remainingLetters().length)return finish()
 audio.cue('found')
 if(ours()&&count>1)audio.say('Μπράβο!')
 game.phase='hit';game.notice={kind:'hit',letter:l,count,prize}
 render()
 later(nextTurn,Math.max(1450,520+count*110))
}
function computer(){
 const hidden=answer().split('').filter(l=>l!==' '&&!game.used.includes(l)).length
 const fraction=hidden/answer().replaceAll(' ','').length
 if(fraction<(prefs.easy?.17:.34)&&Math.random()<(prefs.easy?.36:.72)){
   game.phase='think';render()
   later(finish,1400)
 }else if(canBuy()&&(!canSpin()||Math.random()<.31)){
   game.phase='vowel';render();later(computerLetter,1000)
 }else spin()
}
function computerLetter(){
 const pool=[...'ΑΕΟΙΤΝΣΡΚΠΗΜΛΥΔΓΧΩΘΦΒΖΞΨ'].filter(l=>vowel(l)===(game.phase==='vowel')&&!game.used.includes(l))
 guess(pick(pool.slice(0,prefs.easy?10:4)))
}
function edit(){
 phaseBefore=game.phase
 game.phase='edit';draft=[];cursor=blanks()[0]
 render()
}
function blanks(){
 return [...answer()].map((l,i)=>l!==' '&&!game.used.includes(l)?i:-1).filter(i=>i>=0)
}
function complete(){return game.phase==='edit'&&blanks().every(i=>draft[i])}
function typeLetter(l){
 if(game.phase!=='edit'||!alphabet.includes(l)||cursor==null)return
 draft[cursor]=l
 const free=blanks().filter(i=>!draft[i])
 cursor=free.find(i=>i>cursor)??free[0]
 render()
}
function erase(){
 const indices=blanks().filter(i=>draft[i])
 cursor=indices.filter(i=>cursor==null||i<=cursor).at(-1)??indices.at(-1)??blanks()[0]
 draft[cursor]='';render()
}
function cancel(){
 game.phase=phaseBefore||'ready';draft=[];render()
}
function check(){
 if(!complete())return
 if(blanks().every(i=>answer()[i]===draft[i]))finish()
 else pass('wrong')
 draft=[]
}
function finish(){
 if(game.phase==='over')return
 game.phase='over'
 game.bank[game.turn]+=500
 game.total=game.total.map((n,i)=>n+game.bank[i])
 render()
 if(ours()){
  audio.cue('win')
  audio.say('Μπράβο! Το βρήκες!')
  celebrate()
 }else audio.cue('round')
 later(result,850)
}
function celebrate(){
 if(reduced)return
 $('confetti').innerHTML=Array.from({length:70},()=>'<i style="left:'+Math.random()*100+'%;background:'+pick(paints)+';animation-delay:'+Math.random()*.8+'s"></i>').join('')
 setTimeout(()=>$('confetti').replaceChildren(),3100)
}
function dialog(title,html,locked=false){
 $('heading').textContent=title
 $('content').innerHTML=html
 $('close').hidden=locked
 if(!$('modal').open)$('modal').showModal()
}
function result(){
 const {total,round,answer}=game, last=round===3
 const title=last?(total[0]===total[1]?tr('Ισοπαλία!','A tie!'):total[0]>total[1]?tr('Νίκησες!','You won!'):tr('Νίκησε η Αθηνά!','Athena won!')):ours()?tr('Μπράβο!','Well done!'):tr('Η Αθηνά το βρήκε!','Athena solved it!')
 const bonus=ours()?tr('Κέρδισες 500 € για τη λύση.','You earned €500 for solving it.'):tr('Η Αθηνά κέρδισε 500 € για τη λύση.','Athena earned €500 for solving it.')
 dialog(title,'<p class="answer" lang="el">«'+answer+'»</p><p>'+bonus+'</p><b>'+(last?tr('Τελικό σκορ','Final score'):tr('Σύνολο μέχρι τώρα','Score so far'))+'</b><p>'+scoreLine(total)+'</p><button class="primary" id="next">'+(last?tr('Παίξε ξανά','Play again'):tr('Επόμενος γύρος','Next round'))+'</button>',true)
 $('next').onclick=()=>{
  $('modal').close()
  audio.cue('round')
  if(last)newRound()
  else newRound(round+1,total,game.categories)
 }
}
function help(){
 const rules=tr('<p>Παίζεις με την Αθηνά, την κουκουβάγια του υπολογιστή. Έχεις όσο χρόνο θέλεις!</p><p><b>Γύρισε</b> τον τροχό και διάλεξε σύμφωνο. Κερδίζεις το ποσό για κάθε φορά που εμφανίζεται. Αν το βρεις, ξαναπαίζεις.</p><p><b>Φωνήεν</b> αγοράζεις με 100 € πριν γυρίσεις τον τροχό. Όταν μείνουν μόνο φωνήεντα, είναι δωρεάν.</p><p><b>Λύσε το</b> πατώντας τα γράμματα που λείπουν με τη σειρά. Πάτησε ένα τετράγωνο για διόρθωση και μετά «Έλεγχος».</p><p>Με λάθος γράμμα, λάθος λύση ή <b>ΠΑΣΟ</b> χάνεις τη σειρά σου. Το <b>ΜΗΔΕΝ</b> μηδενίζει και το ποσό σου στον γύρο.</p><p>Και οι δύο κρατάτε τα ποσά σας. Η λύση δίνει 500 € επιπλέον. Κερδίζει όποιος έχει τα περισσότερα μετά από τρεις γύρους.</p>',englishRules)
 dialog(tr('Πώς παίζεις','How to play'),'<div class="rules">'+rules+'</div><button id="ok" class="primary">'+tr('Πάμε!','Let’s play!')+'</button>')
 $('ok').onclick=()=>$('modal').close()
}
function scoreLine(total){
 return tr('Εσύ','You')+' <b>'+money(total[0])+'</b> · '+tr('Αθηνά','Athena')+' <b>'+money(total[1])+'</b>'
}
function settings(){
 const level=(id,label)=>`<label class="audio-level">${label}
   <input id="${id}" type="range" min="0" max="100" step="5" value="${prefs[id]}">
   <output id="${id}-value">${prefs[id]}%</output></label>`
 dialog(tr('Ρυθμίσεις','Settings'),`
  <label>${tr('Δυσκολία','Difficulty')}<select id="level">
   <option value="easy">${tr('Εύκολη','Easy')}</option>
   <option value="normal">${tr('Κανονική','Normal')}</option>
  </select></label>
  ${level('music',tr('Μουσική','Music'))}
  ${level('effects',tr('Ηχητικά εφέ','Sound effects'))}
  <label class="voice"><input id="voice" type="checkbox" ${prefs.voice?'checked':''}>${tr('Ελληνική φωνή','Greek voice')}</label>
  <p class="muted-note" id="voice-note" hidden>${tr('Δεν βρέθηκε ελληνική φωνή στη συσκευή.','No Greek voice found on this device.')}</p>
  <button id="test-sound">${prefs.sound?tr('Δοκιμή ήχου','Test sound'):tr('Ενεργοποίηση και δοκιμή ήχου','Unmute and test sound')}</button>
  <p class="muted-note" id="sound-note" role="status" hidden></p>
  <p>${tr('Σύνολο προηγούμενων γύρων','Previous rounds')}</p>${scoreLine(game.total)}
  <button id="back" class="primary">${tr('Συνέχεια','Continue')}</button>
  <button id="restart">${tr('Νέο παιχνίδι','New game')}</button>`)
 $('test-sound').onclick=()=>{
  if(!prefs.sound){
   prefs.sound=true
   updateSound()
   save()
   $('test-sound').textContent=tr('Δοκιμή ήχου','Test sound')
  }
  audio.testSound()
  $('sound-note').hidden=false
  $('sound-note').textContent=tr('Θα ακούσεις τρεις νότες. Αν δεν τις ακούς, έλεγξε την ένταση πολυμέσων και το Bluetooth.','Listen for three notes. If you hear nothing, check media volume and Bluetooth.')
 }
 function showVoice(){
  if(!$('voice'))return
  $('voice').disabled=!audio.greekVoice()
  $('voice-note').hidden=!$('voice').disabled
 }
 showVoice()
 window.speechSynthesis?.addEventListener('voiceschanged',showVoice)
 $('modal').addEventListener('close',()=>window.speechSynthesis?.removeEventListener('voiceschanged',showVoice),{once:true})
 for(const key of ['music','effects']){
  $(key).oninput=()=>{
   prefs[key]=Number($(key).value)
   $(key+'-value').value=prefs[key]+'%'
   audio.sync()
   save()
  }
 }
 $('effects').onchange=()=>audio.cue('found')
 $('voice').onchange=()=>{
  prefs.voice=$('voice').checked
  audio.sync()
  if(prefs.voice)audio.say('Καλή τύχη!')
  save()
 }
 $('level').value=prefs.easy?'easy':'normal'
 $('level').onchange=()=>{prefs.easy=$('level').value==='easy';save()}
 $('back').onclick=()=>$('modal').close()
 $('restart').onclick=()=>{
  dialog(tr('Νέο παιχνίδι;','New game?'),`<p>${tr('Θα χαθεί το σκορ του τρέχοντος παιχνιδιού.','This will clear your current score.')}</p>
   <button id="resume" class="primary">${tr('Συνέχεια παιχνιδιού','Keep playing')}</button>
   <button id="confirm">${tr('Ξεκίνα από την αρχή','Start over')}</button>`)
  $('resume').onclick=()=>$('modal').close()
  $('confirm').onclick=()=>{$('modal').close();newRound()}
 }
}
function updateSound(){
 $('sound').setAttribute('aria-pressed',prefs.sound)
 $('waves').setAttribute('d',prefs.sound?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6')
}
$('modal').oncancel=e=>{if($('close').hidden)e.preventDefault()}
$('language').onclick=()=>{prefs.english=!prefs.english;language();render()}
$('help').onclick=help
$('settings').onclick=settings
$('sound').onclick=()=>{prefs.sound=!prefs.sound;updateSound();save();if(prefs.sound)audio.unlock();else audio.sync();audio.cue('buy')}
$('spin').onclick=$('wheel').onclick=()=>{if(ours())spin()}
$('solve').onclick=edit
$('buy').onclick=()=>{game.phase=game.phase==='vowel'?'ready':'vowel';if(game.phase==='vowel')audio.cue('buy');render()}
$('cancel').onclick=cancel
$('erase').onclick=erase
$('check').onclick=check
$('tiles').onclick=e=>{
 if(game.phase!=='edit')return
 const i=Number(e.target.dataset.index)
 if(blanks().includes(i)){cursor=i;render()}
}
for(const l of alphabet){
 const key=document.createElement('button')
 key.textContent=l
 key.onclick=()=>{if(game.phase==='edit')typeLetter(l);else if(ours())guess(l)}
 $('keyboard').append(key)
}
document.addEventListener('keydown',e=>{
 if($('modal').open||e.ctrlKey||e.metaKey||e.altKey||!ours())return
 if(e.key==='Escape'&&game.phase==='edit')cancel()
 if(e.key==='Backspace'&&game.phase==='edit'){e.preventDefault();erase()}
 if(e.key.length!==1||e.repeat)return
 const l=clean(e.key)
 if(!alphabet.includes(l)||!l)return
 if(game.phase==='edit')typeLetter(l)
 else guess(l)
})
function restore(){
 if(!game)return newRound()
 degree=(360-game.position*22.5)%360
 $('disc').setAttribute('transform','rotate('+degree+')')
 render()
 switch(game.phase){
  case 'over':result();break
  case 'pass':later(switchPlayer,1400);break
  case 'hit':later(nextTurn,1200);break
  case 'think':later(finish,1300);break
  case 'spin':later(land,400);break
  case 'ready':if(!ours())later(computer,900);break
  case 'choose':case 'vowel':if(!ours())later(computerLetter,1000);break
 }
}
language()
updateSound()
restore()
