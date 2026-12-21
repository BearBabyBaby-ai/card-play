import subprocess,time,sys,os
from playwright.sync_api import sync_playwright
R='/home/claude/card-play'; O='/home/claude/shots'; os.makedirs(O,exist_ok=True)
sv=subprocess.Popen([sys.executable,'-m','http.server','8123','-d',R],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
err=[]
def turn(g):  # 照畫面操作：出牌、攻擊、結束
    g.wait_for_function("()=>{const b=__cp.current();return !b||b.over||(!b.busy&&b.S.turn===b.me)}",timeout=60000)
    if g.evaluate("()=>{const b=__cp.current();return !b||b.over}"): return False
    a=g.query_selector('.row.me .unit.go'); h=g.query_selector('.hand .card.go')
    if a: a.click(); g.query_selector('.tg').click()
    elif h:
        h.click(); g.query_selector('.slot.on').click(); t=g.query_selector('.card.tg')
        if t: t.click()
    else: g.click('.end')
    return True
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    for nm,vw,vh,m in [('pc',1600,900,False),('ph',390,780,True),('land',800,370,True)]:
        c=b.new_context(viewport={'width':vw,'height':vh},is_mobile=m,has_touch=m); g=c.new_page()
        g.on('pageerror',lambda e:err.append(nm+str(e))); g.on('console',lambda x:x.type=='error' and err.append(nm+x.text)); g.on('requestfailed',lambda r:err.append(nm+r.url)); 
        g.goto('http://localhost:8123/'); g.wait_for_timeout(700); g.screenshot(path=f'{O}/{nm}_home.png')
        g.click('[data-m=teach]'); g.wait_for_timeout(1300); g.screenshot(path=f'{O}/{nm}_teach.png')
        n=0
        while turn(g):
            n+=1
            if n==9: g.wait_for_function("()=>{const b=__cp.current();return b.over||(!b.busy&&b.S.turn===b.me)}",timeout=60000); g.evaluate("()=>document.querySelector('.hand .card')?.click()"); g.wait_for_timeout(250); g.screenshot(path=f'{O}/{nm}_mid.png'); g.evaluate("()=>{const c=document.querySelector('.hand .card.sel');c&&c.click()}")
            if n>300: err.append(nm+'打太久'); break
        g.wait_for_timeout(1500); g.screenshot(path=f'{O}/{nm}_res.png'); print(nm,'教學步數',n,g.inner_text('.res h2'))
        over=g.evaluate("document.documentElement.scrollWidth-innerWidth"); 
        g.reload(); g.wait_for_timeout(300)
        for k in ['stage','free','net','daily','decks','book','rule']:
            g.click(f'[data-m={k}]'); g.wait_for_timeout(350); g.screenshot(path=f'{O}/{nm}_{k}.png')
            ov=g.evaluate("document.documentElement.scrollWidth-innerWidth"); 
            if ov>0: err.append(f'{nm} {k} 橫向超出 {ov}')
            if k=='book': g.click('.grid .card:nth-child(2)'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/{nm}_det.png'); g.go_back(); g.wait_for_timeout(150); assert not g.query_selector('#modal.on')
            if k=='decks': g.click('[data-e]'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/{nm}_edit.png'); g.go_back(); g.wait_for_timeout(200); assert g.query_selector('[data-n]')
            if k=='stage': g.click('.st.now'); g.wait_for_timeout(300); g.screenshot(path=f'{O}/{nm}_ready.png'); g.go_back(); g.wait_for_timeout(200)
            g.go_back(); g.wait_for_timeout(200); assert g.query_selector('.home'),k
        g.click('[data-m=free]'); g.click('[data-go]'); g.wait_for_timeout(1300); g.go_back(); g.wait_for_timeout(200); assert g.query_selector('.ask'); g.click('[data-n]'); assert g.query_selector('.battle')
        c.close()
    b.close()
sv.kill(); print('錯誤',err)
