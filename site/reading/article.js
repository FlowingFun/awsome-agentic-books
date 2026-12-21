const $ = (q, el=document) => el.querySelector(q)
const all = (q, el=document) => [...el.querySelectorAll(q)]
const nav = $('nav'), article = $('article')
const icon = path => '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>'
const back = icon('M20 12H4m7-7-7 7 7 7')
const list = icon('M4 6h16M4 12h16M4 18h12')
function make(tag, cls, html=''){
 const el=document.createElement(tag)
 el.className=cls
 el.innerHTML=html
 return el
}
function action(parent,label,handler,cls=''){
 const btn=make('button',cls,label)
 parent.append(btn)
 btn.onclick=()=>handler(btn)
 return btn
}
$('a',nav).innerHTML=back+$('a',nav).textContent
if(article) reader()
function reader(){
 const en=document.documentElement.lang==='en'
 const contents=en?'Contents':'本文目录'
 const special=$('#toc',article)
 const title=$('h1'), meta=$('small',article)
 const original=$('a',meta)
 const bar=make('div','tools')
 const language=$('.language',nav)
 if(language)bar.append(language)
 nav.replaceChildren($('a',nav),bar)
 const headings=all('article h2,article h3')
 const outline=make('div','outline','<strong>'+contents+'</strong>')
 outline.id="toc"
 const menu=action(bar,list,btn=>{
  btn.setAttribute('aria-expanded',outline.classList.toggle('visible'))
 },'menu')
 menu.setAttribute('aria-label',contents)
 if(!headings.length)menu.hidden=true
 const entries=[title,...headings].map((h,i)=>{
  h.id ||= 'section-'+i
  const a=make('a',h.localName)
  a.textContent=i?h.textContent:en?'Introduction':'文章开头'
  a.href='#'+h.id
  outline.append(a)
  return a
 })
 document.addEventListener('click',e=>{
  if(!menu.contains(e.target)){outline.classList.remove('visible');menu.setAttribute('aria-expanded','false')}
 })
 document.addEventListener('keydown',e=>{if(e.key==='Escape')outline.classList.remove('visible')})
 const sizes=['18px','20px','16px']
 let size=0
 try{size=Number(localStorage.readerSize)||0}catch{}
 function resize(){article.style.fontSize=sizes[size]}
 resize()
 action(bar,'A<span>A</span>',()=>{
  size=(size+1)%3
  resize()
  try{localStorage.readerSize=size}catch{}
 },'font').title=en?'Change text size':'循环切换正文字号'
 if(original){
  original.innerHTML=original.textContent+' '+icon('M6 18 18 6M7 6h11v11')
  original.className='source'
  original.target='_blank'
  original.rel='noreferrer'
  bar.append(original)
  meta.textContent=meta.textContent.trim().replace(/\s*\/$/,'')
 }
 const progress=make('div','progress')
 nav.append(progress)
 if(special){
  special.remove()
  cover(meta,title)
  examples()
 }else{
  const head=make('header','intro')
  article.before(head)
  head.append(meta,title)
 }
 if(headings.length)article.before(outline)
 const sections=[document.body,...headings]
 let active
 function sync(){
  const y=window.scrollY
  progress.style.width=100*y/Math.max(1,document.documentElement.scrollHeight-innerHeight)+'%'
  const current=entries[sections.findLastIndex((h,i)=>!i||h.getBoundingClientRect().top<120)]
  if(current!==active){
   active?.removeAttribute('aria-current')
   active=current
   active.setAttribute('aria-current','location')
   outline.scrollTop=Math.max(0,active.offsetTop-outline.clientHeight*.5)
  }
 }
 addEventListener('scroll',sync,{passive:true})
 new ResizeObserver(sync).observe(article)
 sync()
 action(article,en?'↑ Back to top':'↑　返回顶部',()=>window.scrollTo(0,0),'top')
}
function cover(meta,title){
 const sky=make('header','sky','<div class="stage"><div class="output"></div></div>')
 article.before(sky)
 const sub=title.nextElementSibling, author=sub.nextElementSibling
 title.innerHTML="我们如何在 ChatGPT 中<br>构建 Intelligent UI"
 $('.output').append(meta,title,sub,author)
}
function examples(){
 const box=$('.box')
 const tabs=make('div','tabs')
 box.prepend(tabs)
 const labels=['星轨','改稿','节奏','配方','时区','跑步']
 const panels=all('h4',box).map((h,i)=>{
  const panel=make('section','sample')
  h.before(panel)
  panel.append(h)
  while(panel.nextSibling&&!panel.nextSibling.matches?.('h4,.caps'))panel.append(panel.nextSibling)
  panel.hidden=i!==0
  action(tabs,labels[i],btn=>{
   panels.forEach((v,j)=>{v.hidden=i!==j;tabs.children[j].setAttribute('aria-pressed',i===j)})
  }).setAttribute('aria-pressed',i===0)
  return panel
 })
 const canvas=make('canvas','stars')
 canvas.width=1360;canvas.height=500
 canvas.setAttribute('aria-label','星轨示意图')
 panels[0].append(canvas)
 const ctx=canvas.getContext('2d')
 for(let i=1;i<1450;i++){
  const a=i*2.39996,r=Math.sqrt(i)*23
  ctx.beginPath()
  ctx.arc(680,300,r,a,a+.06545)
  ctx.lineWidth=i%9===0?2.7:1.4
  ctx.strokeStyle=i%7===0?'#ffdeb4':'#d8ebff'
  ctx.globalAlpha=.24+i%13/20
  ctx.stroke()
 }
 let beat=0
 action(panels[2],'下一拍',()=>{
  beat=(beat+1)%6
  $('p',panels[2]).textContent='共 6 拍，当前第 '+(beat+1)+' 拍，'+['双手同时拍下','停顿','右手拍下','左手拍下','右手拍下','停顿'][beat]+'。'
 })
 const sale=all('.box')[3], amount=$('h4',sale).nextSibling
 let n=10
 amount.textContent='已筹到 20 美元　'
 const row=make('div','sale')
 amount.after(row)
 action(row,'卖出一块饼干',()=>amount.textContent='已筹到 '+(++n*2)+' 美元　')
 action(row,'重置',()=>{n=10;amount.textContent='已筹到 20 美元　'})
}
