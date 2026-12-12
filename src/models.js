const AquariumModels = (() => {
    const C = SCENE_CONFIG, T = THREE, V = (...coords) => new T.Vector3(...coords);
    const group = () => new T.Group();
    const mat = (color, opts = {}) => new T.MeshStandardMaterial({ color, roughness: .65, ...opts });
    const basic = (color, opts = {}) => new T.MeshBasicMaterial({ color, ...opts });
    function mesh(parent, geometry, material, position = [0, 0, 0]) {
        const part = new T.Mesh(geometry, material);
        part.position.set(...position);
        parent.add(part);
        return part;
    }
    const box = (parent, dims, material, pos) => mesh(parent, new T.BoxGeometry(...dims), material, pos);
    const ball = (parent, dims, material, pos) => {
        const part = mesh(parent, new T.SphereGeometry(1, 18, 12), material, pos);
        part.scale.set(...dims);
        return part;
    };
    function random(seed) { return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296); }
    function instances(parent, geometry, material, list) {
        const batch = new T.InstancedMesh(geometry, material, list.length), transform = new T.Object3D();
        list.forEach(({ pos, scale, rot = [0, 0, 0], color }, index) => {
            transform.position.set(...pos);
            transform.scale.set(...scale);
            transform.rotation.set(...rot);
            transform.updateMatrix();
            batch.setMatrixAt(index, transform.matrix);
            if (color !== undefined)
                batch.setColorAt(index, new T.Color(color));
        });
        parent.add(batch);
        return batch;
    }
    function fin(parent, points, material, pos, thickness = .028) {
        const shape = new T.Shape();
        shape.moveTo(...points[0]);
        points.slice(1).forEach(point => shape.lineTo(...point));
        shape.closePath();
        return mesh(parent, new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 1 }), material, pos);
    }
    const skins = new Map();
    const templates = new Map();
    function joinParts(parent, parts, material) {
        if (parts.length < 2)
            return;
        const pieces = parts.map(part => { part.updateMatrix(); const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone(); return geometry.applyMatrix4(part.matrix); });
        const geometry = T.BufferGeometryUtils.mergeGeometries(pieces);
        if (!geometry)
            return;
        parts.forEach(part => parent.remove(part));
        mesh(parent, geometry, material);
        pieces.forEach(piece => piece.dispose());
    }
    function skin(spec) {
        if (skins.has(spec))
            return skins.get(spec);
        const canvas = document.createElement('canvas');
        canvas.width = 384;
        canvas.height = 192;
        const ctx = canvas.getContext('2d'), image = ctx.createImageData(384, 192);
        for (let row = 0; row < 192; row++)
            for (let col = 0; col < 384; col++) {
                const theta = (row + .5) / 192 * Math.PI, phi = (col + .5) / 384 * 2 * Math.PI;
                const xx = -Math.cos(phi) * Math.sin(theta), yy = Math.cos(theta);
                let color = spec.body;
                if (spec.kind === 'tang') {
                    if (Math.abs(yy - (.30 + .19 * Math.cos(xx * 4))) < .17 && xx < .8 || ((xx + .43) ** 2 / .17 + (yy + .01) ** 2 / .18 < 1 && (xx + .34) ** 2 / .056 + (yy + .04) ** 2 / .055 > 1))
                        color = spec.mark;
                }
                else
                    for (const stripe of spec.stripes) {
                        const dist = Math.abs(xx - stripe - .085 * Math.cos(yy * 4 + stripe * 4));
                        if (dist < (spec.kind === 'angel' ? .048 : .137))
                            color = spec.outline;
                        if (dist < (spec.kind === 'angel' ? .036 : .095))
                            color = spec.mark;
                    }
                const idx = (row * 384 + col) * 4, shade = .92 + .08 * Math.cos(yy * 2) + .025 * Math.cos(yy * 65 + xx * 8) * Math.cos(xx * 55);
                for (let channel = 0; channel < 3; channel++)
                    image.data[idx + channel] = ((color >> (16 - channel * 8)) & 255) * shade;
                image.data[idx + 3] = 255;
            }
        ctx.putImageData(image, 0, 0);
        const tex = new T.CanvasTexture(canvas);
        tex.colorSpace = T.SRGBColorSpace;
        const material = mat(0xffffff, { map: tex, roughness: .5 });
        skins.set(spec, material);
        return material;
    }
    function fish(spec) {
        if (templates.has(spec)) {
            const root = templates.get(spec).clone();
            return { root, tail: root.getObjectByName('tail'), fins: [root.getObjectByName('fin-1'), root.getObjectByName('fin1')] };
        }
        const root = group(), [length, height, depth] = spec.size, finMat = mat(spec.fin), dark = mat(spec.outline);
        ball(root, spec.size, skin(spec));
        const tail = group();
        root.add(tail);
        tail.position.x = -length * .85;
        const shape = [[0, .035], [-spec.tail * .75, height * .79], [-spec.tail, height * .67], [-spec.tail * .93, -height * .62], [-spec.tail * .73, -height * .74], [0, -.034]];
        fin(tail, shape, dark, [0, 0, -.024], .048);
        const inner = fin(tail, shape, finMat, [.003, 0, -.032], .065);
        inner.scale.set(.9, .86, 1);
        fin(root, [[-length * .62, .01], [-length * .29, height * .62 * spec.finShape], [.07, height * .24], [length * .45, .0]], spec.kind === 'tang' ? dark : finMat, [0, height * .79, -.025]);
        fin(root, [[-.20, .0], [-.12, -height * .61 * spec.finShape], [.11, 0]], finMat, [0, -height * .77, -.02]);
        const fins = [];
        const eyeMat = mat(C.palette.eyeRim), pupilMat = basic(C.palette.eye), sparkMat = basic(0xffffff);
        for (const side of [-1, 1]) {
            ball(root, [.064, .064, .029], eyeMat, [length * .64, height * .24, side * depth * .76]);
            ball(root, [.044, .046, .025], pupilMat, [length * .66, height * .24, side * depth * .89]);
            ball(root, [.014, .014, .009], sparkMat, [length * .69, height * .31, side * depth * 1.02]);
            const wing = fin(root, [[.035, .02], [-.11, .035], [-.17, -.07], [-.10, -.12], [.02, -.04]], finMat, [.013, -.025, side * depth * .94]);
            wing.rotation.y = side * .48;
            fins.push(wing);
            wing.name = 'fin' + side;
            if (spec.kind === 'angel')
                fin(root, [[0, 0], [.037, -.015], [-.075, -.26]], finMat, [.08, -height * .78, side * .045], .012);
        }
        tail.name = 'tail';
        for (const material of [eyeMat, pupilMat, sparkMat, finMat])
            joinParts(root, root.children.filter(part => part.material === material && !part.name), material);
        templates.set(spec, root.clone());
        return { root, tail, fins };
    }
    function tube(parent, points, radius, material) {
        const path = new T.CatmullRomCurve3(points.map(point => V(...point)));
        return mesh(parent, new T.TubeGeometry(path, points.length * 3, radius, 7, false), material);
    }
    function fixture(parent, state, endLamp = false) {
        const { fixture: cfg, end, lighting } = C, metal = mat(C.tank.frame, { metalness: .38 }), glow = basic(endLamp ? end.lampColor : lighting.led);
        state.emitters.push([glow, glow.color.clone()]);
        if (endLamp) {
            box(parent, end.lampSize, metal, end.lamp);
            box(parent, end.lampSize.map((dim, index) => dim * (index === 1 ? .4 : .85)), glow, [end.lamp[0], end.lamp[1] - end.lampSize[1] * .6, end.lamp[2]]);
            return;
        }
        for (const side of [-1, 1])
            tube(parent, [[side * cfg.posts, C.tank.h, cfg.mountZ], [side * cfg.posts, cfg.height, cfg.mountZ * .96], [side * cfg.posts, cfg.height, 0]], cfg.railRadius, metal);
        box(parent, [cfg.width, cfg.caseHeight, cfg.depth], metal, [0, cfg.height, 0]);
        box(parent, [cfg.width * .98, cfg.caseHeight * .25, cfg.depth * .12], glow, [0, cfg.height - cfg.caseHeight * .47, cfg.depth * .5]);
        instances(parent, new T.BoxGeometry(...cfg.ledSize), glow, Array.from({ length: cfg.ledCount }, (_, index) => ({ pos: [(index / (cfg.ledCount - 1) - .5) * cfg.width * .96, cfg.height - cfg.caseHeight * .64, 0], scale: [1, 1, 1] })));
    }
    function tank(parent, state) {
        const { w, h, d, water, frame, trim, baseHeight, footHeight } = C.tank, metal = mat(frame, { metalness: .32 }), edge = basic(C.tank.glass, { transparent: true, opacity: .57 }), glass = mat(C.tank.glass, { transparent: true, opacity: C.tank.glassOpacity, side: T.DoubleSide, depthWrite: false, roughness: .13 });
        glass.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `float fresnel=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);diffuseColor.a+=.115*fresnel;outgoingLight+=vec3(.25,.68,.74)*fresnel;\n#include <opaque_fragment>`); };
        const wall = box(parent, [w, h, d], glass, [0, h / 2, 0]);
        wall.renderOrder = 6;
        wall.name = 'glass';
        box(parent, [w + .23, baseHeight, d + .23], mat(C.tank.base), [0, -baseHeight * .52, 0]);
        box(parent, [w + .09, .09, d + .09], mat(C.palette.baseLine), [0, -.052, 0]);
        box(parent, [w - .14, footHeight, d - .14], metal, [0, -baseHeight - footHeight * .36, 0]);
        for (const side of [-1, 1]) {
            for (const level of [.035, h]) {
                box(parent, [w + .07, trim, .07], metal, [0, level, side * d / 2]);
                box(parent, [.07, trim, d], metal, [side * w / 2, level, 0]);
                box(parent, [w, .017, .016], edge, [0, level + .035, side * d / 2]);
                box(parent, [.016, .017, d], edge, [side * w / 2, level + .035, 0]);
            }
            for (const face of [-1, 1])
                box(parent, [.027, h, .027], edge, [side * w / 2, h / 2, face * d / 2]);
        }
        const waterMat = new T.ShaderMaterial({ uniforms: { brightness: state.brightness, topColor: { value: new T.Color(C.tank.waterColor).convertLinearToSRGB() }, baseColor: { value: new T.Color(C.tank.deepColor).convertLinearToSRGB() }, alpha: { value: C.tank.waterOpacity } }, vertexShader: 'varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vPos;uniform float brightness,alpha;uniform vec3 topColor,baseColor;void main(){float lift=smoothstep(-${water / 2},${water / 2},vPos.y);float glow=1.-smoothstep(0.,6.,abs(vPos.x+1.));vec3 col=mix(baseColor,topColor,lift*.73+glow*.27);gl_FragColor=vec4(col*brightness,alpha);}`, transparent: true, side: T.BackSide, depthWrite: false });
        const volume = box(parent, [w - .04, water, d - .04], waterMat, [0, water / 2, 0]);
        volume.renderOrder = -3;
        volume.name = 'water';
        const surface = new T.ShaderMaterial({ uniforms: { clock: state.clock, brightness: state.brightness }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `varying vec2 coord;uniform float clock;void main(){coord=position.xy;vec3 p=position;p.z+=.013*sin(p.x*4.+clock*1.7)*cos(p.y*6.+clock);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, fragmentShader: `varying vec2 coord;uniform float clock,brightness;void main(){vec2 p=coord;float ripple=sin(p.y*17.+sin(p.x*3.+clock)*1.3+clock*1.4)+sin(p.x*8.+p.y*10.+clock*.7);float crest=smoothstep(1.42,1.96,ripple);gl_FragColor=vec4(mix(vec3(.11,.61,.66),vec3(.66,.99,.94),crest)*brightness,.18+crest*.42);}` });
        const top = mesh(parent, new T.PlaneGeometry(w - .08, d - .08, 50, 22), surface, [0, water, 0]);
        top.rotation.x = -Math.PI / 2;
        top.renderOrder = 4;
        top.name = 'surface';
        fixture(parent, state);
    }
    function bed(parent, state, rng) {
        const { bed: cfg, tank } = C, sand = mat(cfg.color);
        sand.onBeforeCompile = shader => {
            shader.uniforms.flowClock = state.clock;
            shader.vertexShader = 'varying vec3 grainPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngrainPos=position;');
            shader.fragmentShader = 'varying vec3 grainPos;uniform float flowClock;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=grainPos.xz;float grains=fract(sin(dot(floor(p*170.),vec2(23.31,57.74)))*4325.37);float ripple=sin(p.x*4.+sin(p.y*4.+flowClock*.6))+cos(p.y*5.+p.x+sin(p.x*3.+flowClock*.4));diffuseColor.rgb*=.79+.21*grains+.24*pow(1.-min(1.,abs(ripple)),6.);`);
        };
        box(parent, [tank.w - .08, cfg.depth, tank.d - .08], sand, [0, cfg.depth / 2, 0]);
        const scatter = (count, colors, low, spread) => Array.from({ length: count }, () => { const radius = low + rng() * spread; return { pos: [(rng() - .5) * (tank.w - .29), cfg.depth + (rng() - .3) * radius * .38, (rng() - .5) * (tank.d - .26)], scale: [radius * 1.4, radius * .64, radius], rot: [rng(), rng() * 6, rng()], color: colors[Math.floor(rng() * colors.length)] }; });
        instances(parent, new T.IcosahedronGeometry(1, 0), mat(0xffffff), scatter(cfg.grains, cfg.grainColors, ...cfg.grainRange));
        instances(parent, new T.DodecahedronGeometry(1), mat(0xffffff, { flatShading: true }), scatter(cfg.pebbles, cfg.pebbleColors, ...cfg.pebbleRange));
        for (let index = 0; index < cfg.shells; index++) {
            const shell = group();
            parent.add(shell);
            shell.position.set((rng() - .5) * 7, .29, .55 + rng() * 1.14);
            shell.rotation.y = rng() * 5;
            const shellMat = mat(cfg.shellColor);
            for (let rib = 0; rib < cfg.shellRibs; rib++) {
                const offset = rib - (cfg.shellRibs - 1) / 2, segment = ball(shell, [cfg.shellSize * .19, cfg.shellSize * .27, cfg.shellSize], shellMat, [offset * cfg.shellSize * .18, 0, 0]);
                segment.rotation.y = offset * .15;
            }
            joinParts(shell, [...shell.children], shellMat);
        }
    }
    function plants(parent, state, rng) {
        const { end } = C, verts = [], colors = [], flex = [], indices = [];
        for (const [px, pz, height] of end.plants)
            for (let blade = 0; blade < end.blades; blade++) {
                const angle = rng() * 6.28, length = height * (.57 + .45 * rng()), width = .06 + rng() * .085, lean = .29 + rng() * .44, phase = rng() * 6.28, color = new T.Color(end.greens[Math.floor(rng() * end.greens.length)]), start = verts.length / 3;
                for (let step = 0; step <= 10; step++) {
                    const frac = step / 10, offset = lean * frac ** 1.4 + .09 * Math.sin(frac * 7 + phase) * frac, rad = width * (.06 + .94 * Math.sin(Math.PI * frac) ** .65), xx = px + Math.cos(angle) * offset, zz = pz + Math.sin(angle) * offset;
                    for (let edge = -1; edge <= 1; edge++) {
                        verts.push(xx + edge * rad * Math.sin(angle), .23 + frac * length + (edge === 0 ? .025 : 0), zz - edge * rad * Math.cos(angle) + (edge === 0 ? .045 : 0));
                        const shade = (edge === 0 ? 1.17 : .79) * (.75 + .25 * frac);
                        colors.push(color.r * shade, color.g * shade, color.b * shade);
                        flex.push(frac * frac);
                    }
                    if (step < 10)
                        for (let edge = 0; edge < 2; edge++) {
                            const base = start + step * 3 + edge;
                            indices.push(base, base + 3, base + 1, base + 1, base + 3, base + 4);
                        }
                }
            }
        for (const [px, pz, height, lean] of end.stems) {
            const point = frac => [px + lean * frac + .12 * Math.sin(frac * 4) * frac, C.bed.depth + height * frac, pz + .1 * Math.sin(frac * 5)];
            const stem = mat(end.leaves[0]);
            tube(parent, [point(0), point(.35), point(.65), point(1)], .016, stem);
            for (let pair = 1; pair <= end.leafPairs; pair++)
                for (const side of [-1, 1]) {
                    const frac = pair / (end.leafPairs + 1), base = point(frac), angle = pair * 1.34 + (side > 0 ? 0 : Math.PI), length = end.leafSize * (.85 + .45 * Math.sin(Math.PI * frac)) * (height / 2.2) ** .56, color = new T.Color(end.leaves[pair % end.leaves.length]), first = verts.length / 3;
                    for (let step = 0; step <= 6; step++) {
                        const along = step / 6, bulge = Math.sin(along * Math.PI), rad = length * .25 * bulge;
                        for (let edge = -1; edge <= 1; edge++) {
                            verts.push(base[0] + Math.cos(angle) * along * length + Math.sin(angle) * edge * rad, base[1] + length * (.58 * along * along + .13 * bulge) + (edge === 0 ? .03 * bulge : 0), base[2] + Math.sin(angle) * along * length - Math.cos(angle) * edge * rad);
                            const shade = edge === 0 ? 1.28 : .89;
                            colors.push(color.r * shade, color.g * shade, color.b * shade);
                            flex.push(frac * along * .48);
                        }
                        if (step < 6)
                            for (let edge = 0; edge < 2; edge++) {
                                const at = first + step * 3 + edge;
                                indices.push(at, at + 3, at + 1, at + 1, at + 3, at + 4);
                            }
                    }
                }
        }
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
        geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('flex', new T.Float32BufferAttribute(flex, 1));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const material = mat(0xffffff, { side: T.DoubleSide, vertexColors: true });
        material.onBeforeCompile = shader => { shader.uniforms.flowClock = state.clock; shader.uniforms.current = state.current; shader.vertexShader = 'attribute float flex;uniform float flowClock,current;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x+=flex*current*.27*sin(flowClock*1.4+position.y*1.8+position.z);'); };
        mesh(parent, geometry, material);
    }
    function endAssembly(state) {
        const root = group(), cfg = C.end, rng = random(C.seed + 2);
        fixture(root, state, true);
        const pumpMat = mat(cfg.pumpColor);
        box(root, cfg.pumpSize, pumpMat, cfg.pump);
        tube(root, cfg.pipe, cfg.pipeRadius, pumpMat);
        for (const [index, rock] of cfg.stones.entries()) {
            const geo = new T.IcosahedronGeometry(1, 1), attr = geo.attributes.position;
            for (let vertex = 0; vertex < attr.count; vertex++) {
                const xx = attr.getX(vertex), yy = attr.getY(vertex), zz = attr.getZ(vertex), factor = .86 + .14 * Math.sin(xx * 5 + yy * 3) * Math.cos(zz * 6);
                attr.setXYZ(vertex, xx * factor + .14 * yy, yy * factor, zz * factor);
            }
            geo.computeVertexNormals();
            const part = mesh(root, geo, mat(cfg.rockColors[index % cfg.rockColors.length], { flatShading: true }), rock.slice(0, 3));
            part.scale.set(...rock.slice(3));
            part.rotation.y = rng() * 3;
        }
        const bark = mat(cfg.wood, { flatShading: true });
        for (const [index, twig] of cfg.twigs.entries())
            for (let step = 1; step < twig.length; step++) {
                const start = V(...twig[step - 1]), stop = V(...twig[step]), vec = stop.clone().sub(start), radius = cfg.woodRadius * (index === 0 ? 1 : .5) * (1 - (step - 1) / twig.length);
                const limb = mesh(root, new T.CylinderGeometry(radius * .66, radius, vec.length() + .06, 7), bark, start.clone().lerp(stop, .5).toArray());
                limb.quaternion.setFromUnitVectors(V(0, 1, 0), vec.normalize());
            }
        const coral = group();
        root.add(coral);
        coral.position.set(...cfg.coralAt);
        const flesh = mat(cfg.coral, { roughness: .84 });
        coral.scale.setScalar(cfg.coralSize / .67);
        for (let index = 0; index < cfg.coralBranches; index++) {
            const branch = index - (cfg.coralBranches - 1) / 2, xx = branch * .079, high = .4 + rng() * .28;
            const tips = [[0, 0, 0], [xx, .22, 0], [xx * 1.43, high * .78, .034 * Math.sin(branch)], [xx * 1.65, high, .02]];
            tube(coral, tips, .035, flesh);
            tube(coral, [[xx * 1.2, high * .61, 0], [xx * 1.4 + .07, high * .71, .025], [xx * 1.4 + .08, high * .85, .06]], .026, flesh);
        }
        joinParts(coral, [...coral.children], flesh);
        joinParts(root, root.children.filter(part => part.material === bark), bark);
        plants(root, state, rng);
        return root;
    }
    function shafts(parent, state) {
        const rng = random(C.seed + 3), count = C.effects.shafts;
        for (let index = 0; index < count; index++) {
            const material = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { clock: state.clock, brightness: state.brightness, phase: { value: rng() * 6 }, tint: { value: new T.Color(C.effects.shaftColor).convertLinearToSRGB() } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.x+=(uv.y-.5)*.9;p.x*=1.35-.6*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec2 vUv;uniform float clock,phase,brightness;uniform vec3 tint;void main(){float ray=pow(max(0.,sin(vUv.x*3.14159)),2.)*pow(vUv.y,.7)*(.75+.25*sin(clock*.6+phase));gl_FragColor=vec4(tint,ray*.115*brightness);}' });
            const shaft = mesh(parent, new T.PlaneGeometry(.49 + rng() * .6, C.tank.water - .3), material, [(index / (count - 1) - .5) * 8.3, C.tank.water * .5 + .11, -1.34 + rng() * .35]);
            shaft.renderOrder = -1;
            shaft.name = 'shaft';
        }
    }
    function aquarium(scene, state) {
        tank(scene, state);
        bed(scene, state, random(C.seed));
        for (const side of [-1, 1]) {
            const end = endAssembly(state);
            end.scale.x = side;
            end.position.x = side * C.end.offset;
            scene.add(end);
        }
        shafts(scene, state);
        const cfg = C.lighting;
        const ambient = new T.HemisphereLight(cfg.sky, cfg.ground, cfg.ambient);
        scene.add(ambient);
        for (const [color, intensity, pos] of [[cfg.keyColor, cfg.key, cfg.keyPosition], [cfg.rimColor, cfg.rim, cfg.rimPosition]]) {
            const light = new T.DirectionalLight(color, intensity);
            light.position.set(...pos);
            scene.add(light);
            state.lights.push([light, intensity]);
        }
        const grid = new T.GridHelper(42, 52, C.palette.grid, C.palette.grid);
        grid.position.y = -.51;
        grid.material.transparent = true;
        grid.material.opacity = .16;
        scene.add(grid);
        const shadowCanvas = document.createElement('canvas');
        shadowCanvas.width = shadowCanvas.height = 128;
        const ctx = shadowCanvas.getContext('2d'), grad = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
        grad.addColorStop(0, 'rgba(0,6,12,.94)');
        grad.addColorStop(.65, 'rgba(0,6,12,.68)');
        grad.addColorStop(1, 'rgba(0,6,12,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        const shadow = mesh(scene, new T.PlaneGeometry(15, 7.5), basic(0xffffff, { map: new T.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }), [0, -.49, 0]);
        shadow.rotation.x = -Math.PI / 2;
    }
    function school(scene) {
        const rng = random(C.seed + 7), result = [], ahead = V(0, 0, 0);
        for (const spec of C.species)
            for (let index = 0; index < spec.count; index++) {
                const model = fish(spec), id = result.length, phase = (id * C.swim.phaseStep + C.swim.phaseOffset) % (2 * Math.PI), seed = rng() * 2 * Math.PI;
                const member = { ...model, phase, seed, home: C.swim.baseY + C.swim.yRange * .87 * Math.sin(id * 1.94 + .17), rate: C.swim.rate * (.77 + .45 * rng()), velocity: V(0, 0, 0) };
                member.root.scale.setScalar(C.swim.scaleRange[0] + C.swim.scaleRange[1] * rng());
                route(member, phase, member.root.position);
                route(member, phase + .01, ahead).sub(member.root.position);
                member.root.rotation.y = Math.atan2(-ahead.z, ahead.x);
                scene.add(member.root);
                result.push(member);
            }
        return result;
    }
    function route(member, phase, target) { return target.set(C.swim.x * Math.sin(phase), member.home + .35 * Math.sin(1.7 * phase + member.seed), C.swim.z * Math.cos(phase + member.seed)); }
    function aerator(scene) {
        const fx = C.effects, rng = random(C.seed + 8), dummy = new T.Object3D();
        const records = Array.from({ length: fx.bubbles }, (_, index) => ({ side: index % 2 ? 1 : -1, cycle: rng(), seed: rng() * 6.28, radius: fx.bubbleRadius[0] + rng() * fx.bubbleRadius[1], rate: .12 + .13 * rng() }));
        const material = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new T.Color(fx.bubbleColor) } }, vertexShader: `varying vec3 normalV,viewV;void main(){vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);normalV=normalize(normalMatrix*mat3(instanceMatrix)*normal);viewV=-mv.xyz;gl_Position=projectionMatrix*mv;}`, fragmentShader: `varying vec3 normalV,viewV;uniform vec3 tint;void main(){vec3 n=normalize(normalV);float edge=pow(1.-abs(dot(n,normalize(viewV))),1.4);float spec=pow(max(0.,dot(n,normalize(vec3(-.45,.63,.62)))),18.);gl_FragColor=vec4(mix(tint,vec3(1.),spec),.035+edge*.65+spec*.88);}` });
        const bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), material, fx.bubbles);
        bubbles.frustumCulled = false;
        bubbles.renderOrder = 3;
        bubbles.name = 'bubbles';
        scene.add(bubbles);
        function update(dt, strength) {
            if (!bubbles.visible)
                return;
            records.forEach((record, index) => {
                record.cycle = (record.cycle + dt * record.rate) % 1;
                const frac = record.cycle;
                dummy.position.set(record.side * (C.end.offset + C.end.pump[0]) + (.11 + .18 * strength) * Math.sin(frac * 8 + record.seed), .69 + frac * (C.tank.water - .74), C.end.pump[2] + .14 * Math.cos(frac * 12 + record.seed));
                dummy.scale.setScalar(record.radius * (.65 + .55 * frac));
                dummy.updateMatrix();
                bubbles.setMatrixAt(index, dummy.matrix);
            });
            bubbles.instanceMatrix.needsUpdate = true;
        }
        update(0, .5);
        return { bubbles, update };
    }
    function foodBatch(scene) { const fx = C.effects, crumbs = new T.InstancedMesh(new T.IcosahedronGeometry(fx.foodSize, 0), mat(fx.foodColor), fx.maxFood); crumbs.count = 0; crumbs.frustumCulled = false; scene.add(crumbs); return crumbs; }
    return { aquarium, fish, school, route, aerator, foodBatch, random };
})();
