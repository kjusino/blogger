// ── Python in the browser (Pyodide + NumPy) ─────────────────────────────────
//
// Code cards run real Python with NumPy, in a Web Worker so a slow loop can't
// freeze the page. Pyodide (~10 MB) is fetched the first time a code card is
// run, then cached by the browser. PyTorch itself can't run in a browser, so
// code cards use NumPy; PyTorch's API is practised with shape/predict cards.

const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/';

const WORKER_SRC = `
importScripts('${PYODIDE}pyodide.js');
let ready = null;
async function boot() {
  const py = await loadPyodide({ indexURL: '${PYODIDE}' });
  await py.loadPackage('numpy');
  try { py.runPython('import numpy'); }
  catch (e) { throw new Error("Couldn't download NumPy. Check your connection and run again."); }
  return py;
}
self.onmessage = async (e) => {
  const { id, code } = e.data;
  try {
    ready = ready || boot();
    let py;
    try { py = await ready; } catch (err) { ready = null; throw err; }
    let out = '';
    py.setStdout({ batched: (s) => { out += s + '\\n'; } });
    py.setStderr({ batched: (s) => { out += s + '\\n'; } });
    // A fresh namespace per run, so one card's variables don't leak into the next.
    const ns = py.globals.get('dict')();
    await py.runPythonAsync(code, { globals: ns });
    ns.destroy();
    self.postMessage({ id, ok: true, out });
  } catch (err) {
    self.postMessage({ id, ok: false, out: String(err && err.message ? err.message : err) });
  }
};
`;

export interface RunResult {
    ok: boolean;
    output: string;
}

let worker: Worker | null = null;
let seq = 0;

const getWorker = () => {
    if (!worker) {
        const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
        worker = new Worker(url);
    }
    return worker;
};

// Python tracebacks are long: keep the error line, and the line of your code
// it came from when there is one.
const tidy = (s: string) => {
    const lines = s.trim().split('\n');
    let i = lines.length - 1;
    while (i > 0 && !/^[A-Za-z_.]*(Error|Exception|Interrupt)\b/.test(lines[i])) i -= 1;
    if (!/^[A-Za-z_.]*(Error|Exception|Interrupt)\b/.test(lines[i])) return lines.slice(-3).join('\n');
    const where = lines.slice(0, i).reverse().find((l) => l.includes('File "<exec>"'));
    const at = where ? where.trim().replace(/File "<exec>", /, '').replace(/, in .*$/, '') : '';
    return [at && `At ${at}:`, ...lines.slice(i)].filter(Boolean).join('\n');
};

// Runs `code` and resolves when it finishes, errors, or times out (a first
// run also downloads Pyodide, so it gets longer).
export const runPython = (code: string, timeoutMs = 60000): Promise<RunResult> =>
    new Promise((resolve) => {
        const w = getWorker();
        const id = ++seq;
        const timer = window.setTimeout(() => {
            w.terminate();
            worker = null;
            resolve({ ok: false, output: 'Timed out. Is there an infinite loop?' });
        }, timeoutMs);
        const onMsg = (e: MessageEvent) => {
            if (e.data.id !== id) return;
            window.clearTimeout(timer);
            w.removeEventListener('message', onMsg);
            resolve({ ok: e.data.ok, output: e.data.ok ? e.data.out : tidy(e.data.out) });
        };
        w.addEventListener('message', onMsg);
        w.postMessage({ id, code });
    });

// Start downloading Pyodide early (e.g. when a session with code cards opens).
export const warmPython = () => {
    runPython('pass').catch(() => undefined);
};
