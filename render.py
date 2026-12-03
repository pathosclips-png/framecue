#!/usr/bin/env python3
"""Deterministic PathosClips Three.js renderer (Selenium + SwiftShader, reads film.json)."""
import argparse, base64, json, os, threading, time
from concurrent.futures import ThreadPoolExecutor
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service


def parse_frames(spec: str, step: int = 1):
    out = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-", 1)
            out.extend(range(int(a), int(b) + 1, step))
        else:
            out.append(int(part))
    return sorted(set(out))


def load_sources(web_dir: str, film_path: str):
    def rd(rel):
        with open(os.path.join(web_dir, rel), "r", encoding="utf-8") as fp:
            return fp.read()
    with open(film_path, "r", encoding="utf-8") as fp:
        film = json.load(fp)
    return {
        "film": film,
        "three": rd("lib/three.module.js"),
        "painted": rd("materials/painted.js"),
        "stickman": rd("characters/stickman.js"),
        "sets": rd("sets/sets.js"),
        "main": rd("main.js"),
    }


def make_driver():
    opts = Options()
    opts.binary_location = "/usr/bin/chromium"
    opts.add_argument("--headless=new")
    opts.add_argument("--window-size=720,1280")
    opts.add_argument("--force-device-scale-factor=1")
    opts.add_argument("--use-angle=swiftshader")
    opts.add_argument("--enable-unsafe-swiftshader")
    opts.add_argument("--ignore-gpu-blocklist")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu-sandbox")
    opts.add_argument("--mute-audio")
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    svc = Service("/usr/bin/chromedriver")
    driver = webdriver.Chrome(service=svc, options=opts)
    return driver


BOOT_JS = """
const srcs = arguments[0];
window.FILM = srcs.film;
document.head.innerHTML = '<style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style>';
document.body.innerHTML = '<canvas id="c" width="720" height="1280"></canvas>';
window.err = null;
window.addEventListener('error', e => { window.err = String(e.message || e); console.error('ERR', e.message); });
window.addEventListener('unhandledrejection', e => { window.err = String(e.reason || e); console.error('REJ', e.reason); });

const mkBlob = (code) => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
const uThree = mkBlob(srcs.three);
const uPainted = mkBlob(srcs.painted.replace(/from\\s+["']\\.\\.\\/lib\\/three\\.module\\.js["']/g, `from "${uThree}"`));
const uStickman = mkBlob(srcs.stickman.replace(/from\\s+["']\\.\\.\\/lib\\/three\\.module\\.js["']/g, `from "${uThree}"`));
const uSets = mkBlob(
  srcs.sets
    .replace(/from\\s+["']\\.\\.\\/lib\\/three\\.module\\.js["']/g, `from "${uThree}"`)
    .replace(/from\\s+["']\\.\\.\\/materials\\/painted\\.js["']/g, `from "${uPainted}"`)
);
const uMain = mkBlob(
  srcs.main
    .replace(/from\\s+["']\\.\\/lib\\/three\\.module\\.js["']/g, `from "${uThree}"`)
    .replace(/from\\s+["']\\.\\/sets\\/sets\\.js["']/g, `from "${uSets}"`)
    .replace(/from\\s+["']\\.\\/characters\\/stickman\\.js["']/g, `from "${uStickman}"`)
);
const s = document.createElement('script');
s.type = 'module';
s.src = uMain;
document.body.appendChild(s);
"""


def worker_fn(worker_id, jobs, srcs, out_dir, resume, lock, counter, total, t0):
    driver = make_driver()
    try:
        driver.get("about:blank")
        driver.execute_script(BOOT_JS, srcs)
        deadline = time.time() + 60
        while time.time() < deadline:
            st = driver.execute_script("return [window.ready === true, window.err];")
            if st[1]:
                raise RuntimeError(f"Worker {worker_id} JS error: {st[1]} | logs: {driver.get_log('browser')}")
            if st[0]:
                break
            time.sleep(0.2)
        else:
            raise RuntimeError(f"Worker {worker_id} timeout | logs: {driver.get_log('browser')}")

        for seq_idx, f in jobs:
            out_path = os.path.join(out_dir, f"f_{seq_idx:05d}.jpg")
            if resume and os.path.exists(out_path) and os.path.getsize(out_path) > 1000:
                with lock:
                    counter[0] += 1
                continue
            b64 = driver.execute_script(
                "window.renderFrame(arguments[0]);"
                "return document.getElementById('c').toDataURL('image/jpeg', 0.95).split(',')[1];",
                f,
            )
            raw = base64.b64decode(b64)
            tmp = out_path + ".tmp"
            with open(tmp, "wb") as fp:
                fp.write(raw)
            os.replace(tmp, out_path)
            with lock:
                counter[0] += 1
                n = counter[0]
                if n % 50 == 0 or n == total or n <= 4:
                    dt = time.time() - t0
                    rate = n / max(dt, 0.001)
                    eta = (total - n) / max(rate, 0.001)
                    print(f"[{n}/{total}] seq={seq_idx:05d} (f={f}) ({dt:.1f}s, {rate:.2f} fps, ETA {eta:.0f}s)", flush=True)
    finally:
        driver.quit()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--frames", required=True)
    ap.add_argument("--step", type=int, default=1)
    ap.add_argument("--seq", action="store_true")
    ap.add_argument("--out", default="frames")
    ap.add_argument("--web", default="web")
    ap.add_argument("--film", default="film.json")
    ap.add_argument("--workers", type=int, default=1)
    ap.add_argument("--resume", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    frames = parse_frames(args.frames, args.step)
    jobs = [(i if args.seq else f, f) for i, f in enumerate(frames)]
    if args.resume:
        pending = [
            (si, f) for (si, f) in jobs
            if not (os.path.exists(os.path.join(args.out, f"f_{si:05d}.jpg"))
                    and os.path.getsize(os.path.join(args.out, f"f_{si:05d}.jpg")) > 1000)
        ]
    else:
        pending = jobs

    print(f"Rendering {len(pending)}/{len(jobs)} frames into {args.out}...", flush=True)
    if not pending:
        return

    srcs = load_sources(os.path.abspath(args.web), os.path.abspath(args.film))
    t0 = time.time()
    lock = threading.Lock()
    counter = [0]
    total = len(pending)
    n_workers = min(args.workers, len(pending))
    shards = [pending[i::n_workers] for i in range(n_workers)]

    with ThreadPoolExecutor(max_workers=n_workers) as ex:
        futs = [ex.submit(worker_fn, i, shards[i], srcs, args.out, args.resume, lock, counter, total, t0) for i in range(n_workers)]
        for fut in futs:
            fut.result()

    dt = time.time() - t0
    print(f"Done: {total} frames in {dt:.1f}s ({total/max(dt,0.001):.2f} fps)", flush=True)


if __name__ == "__main__":
    main()
