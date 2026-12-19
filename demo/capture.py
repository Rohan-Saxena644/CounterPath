"""Capture the built standalone workbench with a disposable Firefox profile per view."""
from pathlib import Path
import concurrent.futures, json, os, shutil, subprocess, sys, tempfile, time

ROOT = Path(__file__).resolve().parent
README = '--readme' in sys.argv
OUT = ROOT / ('screenshots' if README else 'assets/local')
OUT.mkdir(exist_ok=True,parents=True)
UI = (ROOT.parent / 'static/counterpath-ui/preview/Counterpath.html').read_text()
FIREFOX = shutil.which('firefox')
SHOTS = """trace-0 trace-1 trace-2 trace-3 overview studio
context-start context-links context-confirm context-result context-review context-below
repair-block repair-stuck repair-good repair-preview repair-apply repair-table
race-input race-2 race-3 race-4 race-alternate race-fix race-lab hire-input hire-early hire-stuck hire-guard hire-fix hire-finish
library-saved library-compare evidence-json evidence-bench""".split()

def capture(name):
    if name not in SHOTS:
        raise ValueError(name)
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)
        profile = d / 'profile'
        profile.mkdir()
        (profile / 'user.js').write_text('user_pref("browser.dom.window.dump.enabled", true);\n')
        (d/'hold.js').write_text('void 0;')
        (d/'frame.html').write_text(UI.replace('</body>', '<script>'+ (ROOT/'drive.js').read_text() +'</script></body>'))
        target = d/'capture.png'
        args = [FIREFOX,'--headless','--no-remote','--profile',str(profile),'--window-size','1440,1000' if README else '1440,1550',
                '--screenshot',str(target),(d/'frame.html').as_uri()+'#'+name]
        env = dict(os.environ,HOME=tmp,XDG_RUNTIME_DIR=tmp,MOZ_CRASHREPORTER_DISABLE='1',MOZ_HEADLESS='1')
        log = d/'capture.log'
        with log.open('wb') as output:
            with subprocess.Popen(args,stdout=output,stderr=output,env=env) as proc:
                for _ in range(300):
                    if proc.poll() is not None: break
                    if target.exists() and target.read_bytes().endswith(b'IEND\xaeB`\x82'):
                        break
                    time.sleep(.05)
                if proc.poll() is None:
                    proc.terminate()
                    try: proc.wait(2)
                    except subprocess.TimeoutExpired: proc.kill()
        lines = log.read_text(errors='replace').splitlines()
        frames = [json.loads(line[6:]) for line in lines if line.startswith('FRAME ')]
        if not frames or not target.exists() or frames[0]['shot'] != name:
            raise RuntimeError(name+' '+str([s[:200] for s in lines if 'FAILED' in s or 'frame.html' in s][:5]))
        for line in lines:
            if line.startswith('ARTIFACT '):
                (OUT/'counterpath.json').write_text(json.loads(line[9:]))
        shutil.copy(target,OUT/(name+'.png'))
        if not README: (OUT/(name+'.json')).write_text(json.dumps(frames[0],indent=2))
        print('Captured', name,flush=True)

if __name__ == '__main__':
    names=["trace-2","repair-good"] if README else (sys.argv[1:] or SHOTS)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        results=[pool.submit(capture,name) for name in names]
        errors=[f.exception() for f in results if f.exception()]
        if errors: raise SystemExit(str(errors))
