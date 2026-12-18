"""Run a command without letting it take this 8 GB machine (and the session) down.
guard.py [--floor MB] [--log FILE] -- cmd...   Kills the command's whole process group when the machine's free memory drops
under the floor (default 1300 MB), and says so. Prints peak memory and the lowest free memory seen. Exit 97 = killed for memory."""
import os, signal, subprocess, sys, time
a = sys.argv[1:]; i = a.index('--'); o, cmd = a[:i], a[i + 1:]
floor = int(o[o.index('--floor') + 1]) if '--floor' in o else 1300
log = o[o.index('--log') + 1] if '--log' in o else None
def avail():
    for l in open('/proc/meminfo'):
        if l.startswith('MemAvailable'): return int(l.split()[1]) // 1024
def group_rss(pg):
    t = 0
    for p in os.listdir('/proc'):
        if p.isdigit():
            try:
                if os.getpgid(int(p)) == pg: t += int(open(f'/proc/{p}/statm').read().split()[1]) * 4096
            except (OSError, ValueError, IndexError): pass
    return t // 1048576
def first():                                  # if memory does run out, the kernel takes this command, never the session
    try: open('/proc/self/oom_score_adj', 'w').write('1000')
    except OSError: pass
if avail() < floor + 300: sys.exit(f'GUARD: only {avail()} MB free, not starting')
os.environ['GUARDED'] = '1'                  # blender.sh guards itself: not twice
p = subprocess.Popen(cmd, start_new_session=True, preexec_fn=first, stdin=subprocess.DEVNULL)
def stop(*_):
    try: os.killpg(p.pid, signal.SIGKILL)
    except OSError: pass
for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP): signal.signal(s, lambda *_: (stop(), sys.exit(130)))
low, peak, t0, killed = avail(), 0, time.time(), False
while p.poll() is None:
    f = avail(); low = min(low, f); peak = max(peak, group_rss(p.pid))
    if f < floor: killed = True; stop()
    time.sleep(.25)
stop()
msg = f'GUARD: {"KILLED for memory, " if killed else ""}exit {p.returncode}, {time.time() - t0:.0f} s, peak {peak} MB, lowest free {low} MB'
print(msg, flush=True)
if log: open(log, 'a').write(f'{time.strftime("%H:%M:%S")} {" ".join(cmd)[-120:]} :: {msg}\n')
sys.exit(97 if killed else (p.returncode if p.returncode >= 0 else 1))
