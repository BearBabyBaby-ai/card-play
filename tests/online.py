# 兩個獨立瀏覽器用房號連線對打。參數：網址、連線服務設定（空白＝正式服務）
import sys,random
from playwright.sync_api import sync_playwright
U=sys.argv[1]; OPT=sys.argv[2] if len(sys.argv)>2 else 'undefined'
err=[]
def step(g):
    st=g.evaluate("()=>{const b=__cp.current();return !b?'none':b.over?'over':(!b.busy&&b.S.turn===b.me)?'me':'wait'}")
    if st!='me': return st
    a=g.query_selector('.row.me .unit.go'); h=g.query_selector('.hand .card.go')
    if a: a.click(); random.choice(g.query_selector_all('.tg')).click()
    elif h:
        h.click(); g.query_selector('.slot.on').click(); t=g.query_selector('.card.tg')
        if t: t.click()
    else: g.click('.end')
    return 'me'
def play(A,B):
    for i in range(3000):
        x,y=step(A),step(B)
        if x=='over' and y=='over': break
        A.wait_for_timeout(120)
    a,b=[g.evaluate("()=>__cp.current().S.win===__cp.current().me") for g in (A,B)]
    A.wait_for_timeout(1300); return a,b
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); G=[]
    for i in range(2):
        c=b.new_context(viewport={'width':1280,'height':800} if i else {'width':390,'height':780}); g=c.new_page(); g.add_init_script('window.__peer='+OPT); g.on('pageerror',lambda e:err.append(str(e))); g.goto(U); g.click('[data-m=net]'); G.append(g)
    A,B=G; B.click('.dk:nth-child(4)'); A.click('[data-h]'); A.wait_for_selector('.room',timeout=20000); n=A.inner_text('.room'); print('房號',n)
    B.fill('.jn input',n); B.click('[data-j]'); A.wait_for_selector('.battle',timeout=20000); B.wait_for_selector('.battle')
    r=play(A,B); print('第一場',r); assert r[0]!=r[1]
    for g in G: g.query_selector('[data-re]').click(); g.wait_for_timeout(300)
    A.wait_for_function("()=>__cp.current()&&!__cp.current().over",timeout=8000); B.wait_for_function("()=>__cp.current()&&!__cp.current().over")
    A.wait_for_timeout(2500); print('再打一場已開始'); step(A); step(B); A.wait_for_timeout(1500)
    A.close(); B.wait_for_selector('.res',timeout=30000); print('對手離線',B.inner_text('.res p')); print('錯誤',err); b.close()
