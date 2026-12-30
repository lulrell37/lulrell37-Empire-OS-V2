#!/usr/bin/env python3
"""The tools in real apps, Google Messages and Chrome, on an emulator that has passed test-on-emulator.py.

  node tools/ai-forward.mjs &                                      (the live AI, for the AI part)
  python3 -I tools/real-apps.py emulator-5554 <screenshot folder>
"""
import html, os, runpy, subprocess, sys, tempfile

SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test-on-emulator.py')
sys.argv = [SCRIPT, sys.argv[1], 'none', sys.argv[2]]
T = runpy.run_path(SCRIPT)
globals().update({k: v for k, v in T.items() if not k.startswith('__')})
PAGE = tempfile.mkdtemp()
with open(PAGE + '/index.html', 'w') as f: f.write('''<!doctype html><meta name=viewport content="width=device-width"><textarea id=t style="width:95%;height:200px;font-size:20px" aria-label=note autofocus></textarea><p id=p>empty</p><script>t.oninput=()=>p.textContent='TEXT='+t.value+'|';</script>''')
def tools_in(name, read):
    t=lambda: html.unescape(read(ui()))
    press('Emoji',2); press('Emoji 😀'); press('Emoji'); time.sleep(.5); check(name+': emoji', '😀' in t(), t())
    burst('hey'); tap(LEFT,LEFT,LEFT); tap(ABC); burst('ok '); time.sleep(.5); check(name+': arrows then typing', 'ok hey' in t(), t()); shot(name+'-typed')
    tap(SYM); hold(RIGHT,1500); tap(ABC)
    press('Translate',2); until(lambda: has('Type here') or has('Download')); 
    if has('Download'): press('Download'); until(lambda: has('Type here'),120)
    burst('dog'); time.sleep(3); check(name+': translate', 'perro' in t().lower(), t()); shot(name+'-translate'); press('Close translate')
    press('Handwriting',2); until(lambda: has('Writing area') or has('Download'))
    if has('Download'): press('Download'); until(lambda: has('Writing area'),120)
    x,y=views()['Writing area']; sh(handwrite('HI',x-300,y-110,160,200)); time.sleep(3); check(name+': handwriting', t().endswith('HI'), t()); press('ABC')
    press('AI writing tools',1.5); print('   ai panel:', [v for v in views()][:14]); shot(name+'-ai')
    if has('Spelling and grammar'):
        was=t(); press('Casual',1); ok=until(lambda: has('Replace'),60); shot(name+'-ai-answer'); press('Replace',2); check(name+': AI (his live server) replaces it', ok and t()!=was and t()!='', (was,t()))
    else: press('ABC')
    press('Clipboard',1.5); shot(name+'-clipboard'); press('ABC')
    press('Keyboard style'); press('Floating keyboard',2); shot(name+'-floating'); tap('q'); check(name+': floating types', t().endswith('q'), t()); press('Keyboard style'); press('Split keyboard',1.5); tap('p'); check(name+': split types', t().endswith('qp'), t()); shot(name+'-split'); press('Keyboard style'); press('Standard keyboard',1.5)
web=subprocess.Popen(['python3','-I','-m','http.server','8077','--bind','127.0.0.1','--directory',PAGE],stderr=subprocess.DEVNULL)
adb('reverse','tcp:8077','tcp:8077'); adb('reverse','tcp:8099','tcp:8099')
try:
    sh('pm grant com.google.android.apps.messaging android.permission.POST_NOTIFICATIONS')
    sh('am start -a android.intent.action.SENDTO -d sms:5551234'); time.sleep(8); shot('messages-open')
    for b in ('^(Got it|OK|Use Messages without an account|Skip|No thanks|Not now)$',)*3: click(b,3)
    if not keys():
        p=find('^(Text message|SMS message|Message)'); print(p); p and sh('input tap %d %d'%p); time.sleep(3)
    shot('messages'); check('Messages: keyboard shows', bool(keys()))
    def m(x):
        n=[n for n in re.findall(r'<node [^>]*>',x) if 'EditText' in n and 'messaging' in n]
        return re.search(r' text="([^"]*)"',n[-1]).group(1) if n else ''
    if keys(): tools_in('Messages', m)
    sh('am start -a android.intent.action.VIEW -d http://127.0.0.1:8077/ com.android.chrome'); time.sleep(10); shot('chrome-open')
    for b in ('^(Use without an account|Accept .*|No thanks|Got it|More|Skip|Not now)$',)*4: click(b,3)
    p=find('^empty$'); print(p); p and sh('input tap %d %d'%(p[0]+100,p[1]-200)); time.sleep(3); shot('chrome')
    check('Chrome: keyboard shows', bool(keys()))
    def c(x):
        r=re.search(r'TEXT=([^|"]*)\|',x); return r.group(1).rstrip() if r else ''
    if keys(): tools_in('Chrome', c)
finally: web.terminate()
print(T['check'].__globals__['passed'], 'passed', T['fails'])
