// Loads the real game engine in Node with a stand-in page and renderer. No browser and no GPU, so the
// combat rules can be tested and simulated at a few hundred times real speed. Nothing here can check
// how the game looks, sounds or performs.
import { createServer } from 'vite';

/** Accepts any property read, write or call, and counts as 0 in arithmetic. */
function blank() {
  const target = function () {};
  const own = new Map();
  const proxy = new Proxy(target, {
    get: (_, key) => own.has(key) ? own.get(key) : key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator || key === 'then' ? undefined : proxy,
    set: (_, key, value) => (own.set(key, value), true),
    apply: () => proxy,
    construct: () => proxy,
  });
  return proxy;
}

function fakeCanvas() {
  const context = new Proxy(blank(), {
    get: (target, key) => key === 'getImageData' || key === 'createImageData'
      ? (...args) => { const [w, h] = args.slice(-2); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
      : key === 'measureText' ? text => ({ width: String(text).length * 10 }) : target[key],
  });
  return Object.assign(fakeElement(), { width: 300, height: 150, getContext: () => context });
}

function fakeElement() {
  const element = {
    style: {}, dataset: {}, hidden: false, clientWidth: 440, clientHeight: 956, textContent: '', children: [], parentElement: null,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    append() {}, appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {}, removeEventListener() {},
    querySelector: () => element, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 440, height: 956 }),
  };
  return element;
}

function installPage() {
  const store = new Map();
  const page = {
    localStorage: {
      getItem: key => store.get(key) ?? null, setItem: (key, value) => { store.set(key, String(value)); },
      removeItem: key => { store.delete(key); }, clear: () => store.clear(),
    },
    document: {
      hidden: false, body: fakeElement(), activeElement: null,
      createElement: tag => tag === 'canvas' ? fakeCanvas() : fakeElement(),
      createElementNS: fakeElement, getElementById: fakeElement, querySelector: fakeElement, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {},
    },
    location: { search: '?gfx=mobile', pathname: '/', href: 'http://localhost/' },
    matchMedia: query => ({ matches: query.includes('reduced-motion'), addEventListener() {} }),
    requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {}, removeEventListener() {}, devicePixelRatio: 3, screen: { width: 440, height: 956 },
    Image: class { addEventListener() {} decode() { return Promise.resolve(); } },
  };
  for (const [key, value] of Object.entries(page)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true, writable: true });
}

/** `load` imports a game module, `engine` is a live BridgeGameEngine on its title screen. */
export async function createHeadlessEngine(root) {
  // A file URL's pathname reads /C:/... on Windows, which Vite cannot find
  root = root.replace(/^\/(?=[A-Za-z]:)/, '');
  installPage();
  globalThis.HeadlessRenderer = class {
    // Anything not listed here is accepted and ignored
    constructor() { return new Proxy(this, { get: (target, key) => key in target ? target[key] : blank() }); }
    domElement = fakeCanvas();
    shadowMap = {};
    info = { render: { calls: 0, triangles: 0 } };
    getSize(size) { return size.set(440, 956); }
    getPixelRatio() { return 1; }
    getContext() { return blank(); }
    setSize() {} setPixelRatio() {} initTexture() {} compile() {} render() {} dispose() {}
  };
  const server = await createServer({
    root, configFile: false, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, ws: false, watch: null },
    plugins: [{
      name: 'headless-renderer', enforce: 'pre',
      transform: (code, id) => id.endsWith('/src/game/perf.ts') ? code.replaceAll('new THREE.WebGLRenderer(', 'new globalThis.HeadlessRenderer(') : undefined,
    }],
  });
  const load = path => server.ssrLoadModule(path);
  const { BridgeGameEngine } = await load('/src/game/engine.ts');
  const { resetSave } = await load('/src/game/storage.ts');
  const { sound } = await load('/src/game/audio.ts');
  sound.setMuted(true);
  const container = fakeElement();
  container.parentElement = fakeElement();
  const hud = { last: null };
  const save = resetSave();
  const engine = new BridgeGameEngine(container, save, snap => { hud.last = snap; }, () => {});
  return { engine, save, hud, load, close: () => server.close() };
}
