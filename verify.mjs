import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';
const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const html = await read('index.html');
const hash = text => createHash('sha256').update(text).digest('base64');
for (const tag of ['style', 'script']) {
    const text = html.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))[1];
    assert.ok(html.includes(`${tag}-src 'sha256-${hash(text)}'`));
}
assert.ok(html.includes("connect-src 'none'"));
class Element {
    constructor() { this.attrs = new Map(); this.children = []; this.style = { setProperty() { } }; this.classList = { add() { } }; }
    getContext(type) {
        if (type === 'webgl2')
            return this.webgl;
        return {
            createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
            putImageData: image => { this.image = image; }, getImageData: () => this.image,
            createRadialGradient: () => ({ addColorStop() { } }), fillRect() { }, drawImage() { },
        };
    }
    setAttribute(key, value) { this.attrs.set(key, String(value)); }
    getAttribute(key) { return this.attrs.get(key); }
    append(...children) { this.children.push(...children); }
    querySelector() { return this.label ??= new Element(); }
    addEventListener() { }
}
const elements = new Map();
const get = id => { if (!elements.has(id))
    elements.set(id, new Element()); return elements.get(id); };
const document = { createElement: () => new Element(), getElementById: get, querySelector: get, querySelectorAll: () => [] };
let nextFrame, captured, orbit;
const env = vm.createContext({ console, document, devicePixelRatio: 1, setTimeout: () => 0, clearTimeout() { },
    ResizeObserver: class {
        observe() { }
    }, requestAnimationFrame: callback => { nextFrame = callback; } });
const run = text => vm.runInContext(text, env);
for (const file of ['vendor/three.min.js', 'src/config.js', 'src/models.js', 'src/preview.js'])
    run(await read(file));
const original = env.THREE;
const main = await read('src/main.js');
run(main);
assert.match(get('notice').textContent, /WebGL 2/);
const poster = get('scene').image;
assert.ok(poster.data.filter((_, idx) => idx % 4 === 3 && poster.data[idx] > 110).length > poster.width * poster.height * .22);
if (process.argv.includes('--preview')) {
    await mkdir(new URL('.verify/', import.meta.url), { recursive: true });
    const rgb = Buffer.alloc(poster.width * poster.height * 3);
    for (let idx = 0; idx < rgb.length; idx++) {
        const source = Math.floor(idx / 3) * 4, opacity = poster.data[source + 3] / 255;
        rgb[idx] = poster.data[source + idx % 3] * opacity + [17, 36, 49][idx % 3] * (1 - opacity);
    }
    await writeFile(new URL('.verify/preview.ppm', import.meta.url), Buffer.concat([Buffer.from(`P6\n${poster.width} ${poster.height}\n255\n`), rgb]));
}
elements.clear();
get('scene').webgl = {};
get('stage').clientWidth = 960;
get('stage').clientHeight = 540;
Object.assign(get('speed'), { min: .3, max: 2, value: 1 });
Object.assign(get('flow'), { min: 0, max: 100, value: 50 });
get('light').setAttribute('aria-pressed', true);
get('bubbles').setAttribute('aria-pressed', true);
env.THREE = { ...original, WebGLRenderer: class {
        setClearColor() { }
        setSize() { }
        setPixelRatio() { }
        render(world) { captured = world; }
    },
    OrbitControls: class {
        constructor() { orbit = this; this.target = new original.Vector3(); }
        update() { }
    } };
run(main);
let now = 100;
function tick(frames) { for (let index = 0; index < frames; index++) {
    now += 1000 / 60;
    nextFrame(now);
} }
tick(2);
const school = captured.children.filter(part => part.isGroup && part.children[0]?.material?.map);
assert.equal(school.length, 12);
const twins = captured.children.filter(part => part.isGroup && Math.abs(part.scale.x) === 1 && Math.abs(part.position.x) === 4.04);
assert.equal(twins.length, 2);
assert.equal(twins[0].children.length, twins[1].children.length);
assert.equal(twins[0].scale.x, -twins[1].scale.x);
const start = school[0].position.clone();
tick(30);
assert.ok(start.distanceTo(school[0].position) > .001);
const pellets = captured.children.at(-1), bubbles = captured.children.at(-2);
get('feed-btn').onclick();
tick(1);
assert.equal(pellets.count, 12);
tick(900);
assert.ok(pellets.count < 12, '鱼食应在沉底前被吃掉');
get('bubbles').onclick();
assert.equal(bubbles.visible, false);
get('rotate-btn').onclick();
assert.equal(orbit.autoRotate, true);
get('reset-btn').onclick();
assert.equal(orbit.autoRotate, false);
get('light').onclick();
tick(120);
assert.ok(captured.children.find(part => part.isDirectionalLight).intensity < 1);
get('speed').value = 1.8;
get('speed').oninput();
assert.equal(get('speed-value').value, '1.8×');
get('flow').value = 80;
get('flow').oninput();
assert.equal(get('flow-value').value, '80%');
for (const fish of school) {
    assert.ok(Math.abs(fish.position.x) < 5 && fish.position.y > 0 && fish.position.y < 4.42 && Math.abs(fish.position.z) < 1.95);
}
console.log('通过：CSP 哈希、静态预览、共享模型、镜像装配、游动、喂食、灯光、气泡、旋转、重置与滑杆逻辑（不含浏览器 GPU 实测）。');
