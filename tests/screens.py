# 各種手機、平板尺寸：檢查對戰畫面不超出、不重疊，其他頁面不橫向超出
import subprocess,sys,time,os
from playwright.sync_api import sync_playwright
O='/home/claude/shots'; os.makedirs(O,exist_ok=True); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S={'手機360x560':(360,560),'手機360x640':(360,640),'手機375x667':(375,667),'手機390x664':(390,664),'手機393x851':(393,851),'手機430x932':(430,932),'手機橫667x375':(667,375),'手機橫740x360':(740,360),'手機橫932x430':(932,430),'平板768x1024':(768,1024),'平板820x1180':(820,1180),'平板1024x1366':(1024,1366),'平板橫1024x768':(1024,768),'平板橫1180x820':(1180,820),'平板橫1366x1024':(1366,1024),'平板800x1280':(800,1280),'平板橫1280x800':(1280,800),'平板橫960x600':(960,600)}
JS='''()=>{const V=[innerWidth,innerHeight],q=s=>[...document.querySelectorAll(s)],bad=[],R=e=>e.getBoundingClientRect();
for(const s of ['.lead','.row','.end','.sub .b','.nrg','.row .card','.slot','.tip.on'])for(const e of q(s)){const r=R(e);if(r.left<-1||r.top<-1||r.right>V[0]+1||r.bottom>V[1]+1)bad.push('超出 '+s+' '+[r.left,r.top,r.right,r.bottom].map(Math.round))}
for(const e of q('.hand .card')){const r=R(e);if(r.bottom>V[1]+1)bad.push('手牌超出下方 '+Math.round(r.bottom-V[1]));if(!document.querySelector('.tall')&&(r.left<-1||r.right>V[0]+1))bad.push('手牌超出左右')}
const B=['.lead.foe','.row.foe','.row.me','.lead.me','.end','.nrg','.hand .card:first-child','.panel'].concat(document.querySelector('.flat')?[]:['.tip.on']).map(s=>[s,document.querySelector(s)]).filter(x=>x[1]).map(x=>[x[0],R(x[1])]);
for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i][1],b=B[j][1];if(B[j][0]==='.panel'&&['.end','.nrg'].includes(B[i][0]))continue;if(a.left<b.right-3&&b.left<a.right-3&&a.top<b.bottom-3&&b.top<a.bottom-3)bad.push('重疊 '+B[i][0]+' '+B[j][0])}
return bad}'''
sv=subprocess.Popen([sys.executable,'-m','http.server','8125','--bind','127.0.0.1','-d',R],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1); err=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for nm,(w,h) in S.items():
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True); g=c.new_page(); g.on('pageerror',lambda e:err.append(nm+str(e))); g.goto('http://127.0.0.1:8125/')
        for k in ['stage','free','net','daily','decks','book','rule']:
            g.tap(f'[data-m={k}]'); g.wait_for_timeout(120); o=g.evaluate('document.documentElement.scrollWidth-innerWidth')
            if o>0: err.append(f'{nm} {k} 橫向超出{o}')
            if w in(768,1024): g.wait_for_timeout(250); g.screenshot(path=f'{O}/{nm}_{k}.png')
            g.tap('[data-home]')
        g.tap('[data-m=free]'); g.tap('[data-go]'); g.wait_for_function("()=>__cp.current()&&!__cp.current().busy&&__cp.current().S.turn===__cp.current().me",timeout=30000)
        # 放滿場面再檢查
        g.evaluate("""()=>{const b=__cp.current(),S=b.S;let n=900;for(const p of [0,1]){S.P[p].lead.sh=2;const ids=p?[24,10,31,50,52]:[51,34,35,40];S.P[p].board=[0,1,2,3,4].map(i=>ids[i]?{uid:n++,id:ids[i],lv:p?3:1,p,atk:3,hp:4,max:5,sh:p?1:0,tn:ids[i]===24,dg:false,fz:i===2&&p,po:0,rev:false,did:0,times:1,ready:true}:null)}const H=S.P[b.me].hand;while(H.length<10)H.push({...H[0],k:n++});S.P[b.me].e=9;S.P[b.me].maxE=9;dispatchEvent(new Event('resize'));document.querySelector('.hand .card').click()}"""); g.wait_for_timeout(350)
        for x in g.evaluate(JS): err.append(nm+' '+x)
        g.screenshot(path=f'{O}/{nm}.png'); c.close()
    b.close()
sv.kill(); print('尺寸',len(S)); print('\n'.join(err) or '全部正常')
