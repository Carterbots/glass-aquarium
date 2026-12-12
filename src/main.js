(() => {
    const C = SCENE_CONFIG, M = AquariumModels, byId = id => document.getElementById(id), stage = byId('stage'), canvas = byId('scene'), notice = byId('notice');
    const entries = C.species.map(spec => {
        const card = document.createElement('div'), icon = document.createElement('canvas'), label = document.createElement('div'), name = document.createElement('strong'), latin = document.createElement('small');
        card.className = 'specimen';
        icon.width = 146;
        icon.height = 84;
        icon.setAttribute('aria-hidden', 'true');
        name.textContent = spec.name;
        latin.textContent = spec.latin;
        label.append(name, latin);
        card.append(icon, label);
        byId('catalog').append(card);
        return icon;
    });
    function unavailable(message) { notice.textContent = message; notice.hidden = false; document.querySelectorAll('aside button,aside input').forEach(el => el.disabled = true); }
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!gl) {
        unavailable('静态预览 · 互动需要 WebGL 2，请开启浏览器硬件加速。');
        stage.classList.add('preview');
        document.querySelector('.live').textContent = 'STILL';
        byId('fullscreen').hidden = true;
        drawStaticPreview(canvas, entries);
        return;
    }
    const T = THREE, renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    const clock = { value: 0 }, current = { value: .5 }, brightness = { value: 1 }, state = { clock, current, brightness, lights: [], emitters: [] };
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(C.camera.fov, 16 / 9, .1, 80), controls = new T.OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = .09;
    controls.rotateSpeed = .65;
    controls.minPolarAngle = .24;
    controls.maxPolarAngle = Math.PI * .49;
    controls.minDistance = C.camera.near;
    controls.maxDistance = C.camera.far;
    controls.autoRotateSpeed = .65;
    function reset() { controls.autoRotate = false; byId('rotate-btn').setAttribute('aria-pressed', 'false'); controls.enableDamping = false; controls.update(); camera.position.fromArray(C.camera.position); controls.target.fromArray(C.camera.target); controls.update(); controls.enableDamping = true; }
    reset();
    M.aquarium(scene, state);
    const portraitScene = new T.Scene(), portraitCamera = new T.OrthographicCamera(-.82, .82, .472, -.472, .1, 12);
    portraitCamera.position.set(.02, .1, 5);
    portraitCamera.lookAt(0, 0, 0);
    portraitScene.add(new T.HemisphereLight(C.lighting.sky, C.lighting.ground, C.lighting.ambient));
    const portLight = new T.DirectionalLight(C.lighting.keyColor, C.lighting.key);
    portLight.position.fromArray(C.lighting.keyPosition);
    portraitScene.add(portLight);
    renderer.setSize(146, 84, false);
    C.species.forEach((spec, index) => { const model = M.fish(spec); model.root.rotation.set(.02, -.15, .04); model.root.position.x = .09; portraitScene.add(model.root); renderer.render(portraitScene, portraitCamera); entries[index].getContext('2d').drawImage(canvas, 0, 0); portraitScene.remove(model.root); });
    // 两端共用同一套模型与配置；适配屏幕只修改渲染分辨率，不删减鱼和布景。
    function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, stage.clientWidth < 640 ? 1.35 : 1.65)); renderer.setSize(stage.clientWidth, stage.clientHeight, false); camera.aspect = 16 / 9; camera.updateProjectionMatrix(); }
    new ResizeObserver(resize).observe(stage);
    resize();
    const rng = M.random(C.seed + 8), school = M.school(scene), path = new T.Vector3(), direction = new T.Vector3(), dummy = new T.Object3D();
    const wallMin = new T.Vector3(-C.tank.w / 2 + .75, .72, -C.tank.d / 2 + .51), wallMax = new T.Vector3(C.tank.w / 2 - .75, C.tank.water - .26, C.tank.d / 2 - .51);
    const fx = C.effects, aerator = M.aerator(scene), bubbles = aerator.bubbles;
    const food = [], crumbs = M.foodBatch(scene);
    let speed = 1, lightOn = true, feedTimer;
    function toggle(id, callback) { const button = byId(id); button.onclick = () => { const enabled = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', String(enabled)); callback(enabled); }; }
    toggle('rotate-btn', enabled => controls.autoRotate = enabled);
    toggle('light', enabled => { lightOn = enabled; });
    toggle('bubbles', enabled => bubbles.visible = enabled);
    function slider(id, callback) { const el = byId(id), update = () => { const value = Number(el.value); el.style.setProperty('--fill', `${(value - el.min) / (el.max - el.min) * 100}%`); byId(`${id}-value`).value = callback(value); }; el.oninput = update; update(); }
    slider('speed', value => { speed = value; return `${value.toFixed(1)}×`; });
    slider('flow', value => { current.value = value / 100; return `${value}%`; });
    byId('feed-btn').onclick = () => {
        const center = (rng() - .5) * 4;
        for (let index = 0; index < fx.foodCount; index++) {
            if (food.length === fx.maxFood)
                food.shift();
            food.push({ pos: new T.Vector3(center + (rng() - .5) * 1.4, C.tank.water - .08 - rng() * .12, (rng() - .5) * 1.7), seed: rng() * 6.28, age: 0 });
        }
        byId('feed-btn').querySelector('span').textContent = '已撒下鱼食';
        clearTimeout(feedTimer);
        feedTimer = setTimeout(() => byId('feed-btn').querySelector('span').textContent = '投喂鱼群', 1300);
    };
    byId('reset-btn').onclick = reset;
    const full = byId('fullscreen'), theater = byId('theater');
    if (!theater.requestFullscreen)
        full.hidden = true;
    else
        full.onclick = async () => { try {
            if (document.fullscreenElement)
                await document.exitFullscreen();
            else
                await theater.requestFullscreen();
        }
        catch {
            full.title = '此浏览器不允许全屏';
        } };
    let last = 0, stopped = false;
    function animate(now) {
        if (stopped)
            return;
        const dt = Math.min(.065, (now - last) / 1000 || 0);
        last = now;
        clock.value += dt * (.26 + current.value * 1.48);
        const time = clock.value;
        brightness.value = T.MathUtils.damp(brightness.value, lightOn ? 1 : C.lighting.night, 6, dt);
        state.lights.forEach(([light, intensity]) => light.intensity = intensity * brightness.value);
        state.emitters.forEach(([glow, baseColor]) => glow.color.copy(baseColor).multiplyScalar(lightOn ? 1 : .08));
        for (let index = food.length - 1; index >= 0; index--) {
            const particle = food[index];
            particle.age += dt;
            particle.pos.y -= dt * .13;
            particle.pos.x += Math.sin(time + particle.seed) * dt * .11 * current.value;
            if (particle.pos.y < C.bed.depth + .03)
                food.splice(index, 1);
        }
        for (const fish of school) {
            fish.phase += dt * fish.rate * speed;
            M.route(fish, fish.phase, path);
            let closest = -1, minDist = Infinity;
            for (let index = 0; index < food.length; index++) {
                const distance = fish.root.position.distanceToSquared(food[index].pos);
                if (distance < minDist) {
                    minDist = distance;
                    closest = index;
                }
            }
            const seeking = closest !== -1;
            if (seeking) {
                path.copy(food[closest].pos);
                path.y = Math.min(path.y, C.tank.water - .26);
                if (minDist < .13)
                    food.splice(closest, 1);
            }
            direction.subVectors(path, fish.root.position);
            const distance = direction.length();
            if (distance > .001) {
                direction.multiplyScalar(Math.min(distance * (seeking ? 2 : 3.8), (seeking ? 1.8 : 1.52) * speed) / distance);
                fish.velocity.lerp(direction, 1 - Math.exp(-dt * 5));
                fish.root.position.addScaledVector(fish.velocity, dt);
            }
            fish.root.position.clamp(wallMin, wallMax);
            if (fish.velocity.lengthSq() > .003) {
                const desired = Math.atan2(-fish.velocity.z, fish.velocity.x), diff = desired - fish.root.rotation.y;
                fish.root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * C.swim.turn));
                fish.root.rotation.z = T.MathUtils.damp(fish.root.rotation.z, T.MathUtils.clamp(fish.velocity.y * .32, -.35, .35), 4, dt);
            }
            fish.tail.rotation.y = Math.sin(fish.phase * 38 + fish.seed) * .46;
            fish.fins.forEach((wing, index) => wing.rotation.y = (index ? 1 : -1) * (.45 + .25 * Math.sin(fish.phase * 31 + fish.seed)));
        }
        aerator.update(dt, current.value);
        crumbs.count = food.length;
        food.forEach((particle, index) => { dummy.position.copy(particle.pos); dummy.scale.setScalar(1); dummy.updateMatrix(); crumbs.setMatrixAt(index, dummy.matrix); });
        crumbs.instanceMatrix.needsUpdate = true;
        controls.update(dt);
        renderer.render(scene, camera);
        requestAnimationFrame(animate);
    }
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); stopped = true; unavailable('图形上下文已中断，请刷新页面重新进入水族箱。'); });
    requestAnimationFrame(animate);
})();
