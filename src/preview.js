// WebGL 2 不可用时，投影同一组网格生成一次静态预览，不另外制作模型或可玩场景。
function drawStaticPreview(canvas, entries) {
    const T = THREE, C = SCENE_CONFIG, M = AquariumModels;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(C.camera.fov, 16 / 9, .1, 80);
    cam.position.fromArray(C.camera.position);
    cam.lookAt(...C.camera.target);
    M.aquarium(scene, { clock: { value: 0 }, current: { value: .5 }, brightness: { value: 1 }, lights: [], emitters: [] });
    M.school(scene);
    M.aerator(scene);
    canvas.width = 960;
    canvas.height = 540;
    paint(canvas, scene, cam);
    entries.forEach((entry, index) => {
        const portrait = new T.Scene(), camera = new T.OrthographicCamera(-.82, .82, .472, -.472, .1, 12);
        camera.position.set(0, 0, 5);
        camera.lookAt(0, 0, 0);
        const model = M.fish(C.species[index]);
        model.root.position.x = .09;
        portrait.add(model.root);
        paint(entry, portrait, camera);
    });
    function paint(target, world, camera) {
        const width = target.width, height = target.height, context = target.getContext('2d'), image = context.createImageData(width, height), pixels = image.data;
        const depth = new Float32Array(width * height).fill(Infinity), textures = new Map(), sun = new T.Vector3(...C.lighting.keyPosition).normalize();
        const projection = new T.Matrix4(), matrix = new T.Matrix4(), local = new T.Matrix4(), normalMatrix = new T.Matrix3(), point = new T.Vector3(), normal = new T.Vector3(), tint = new T.Color();
        camera.updateMatrixWorld();
        world.updateMatrixWorld(true);
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        const meshes = [];
        world.traverse(part => { if (part.isMesh)
            meshes.push(part); });
        const layer = part => part.name === 'water' ? -1 : part.name === 'shaft' ? 1 : part.name === 'bubbles' ? 2 : part.name === 'surface' ? 3 : part.name === 'glass' ? 4 : 0;
        meshes.sort((first, second) => layer(first) - layer(second));
        for (const part of meshes) {
            const material = part.material;
            if (material.map && material.transparent)
                continue;
            const geo = part.geometry, pos = geo.attributes.position, uv = geo.attributes.uv, colors = geo.attributes.color, indices = geo.index;
            let texture;
            if (material.map) {
                const source = material.map.image;
                if (!textures.has(source))
                    textures.set(source, source.getContext('2d').getImageData(0, 0, source.width, source.height));
                texture = textures.get(source);
            }
            const count = part.isInstancedMesh ? part.count : 1;
            for (let instance = 0; instance < count; instance++) {
                matrix.copy(part.matrixWorld);
                tint.copy(material.color || new T.Color(C.tank.waterColor));
                if (part.isInstancedMesh) {
                    part.getMatrixAt(instance, local);
                    matrix.multiply(local);
                    if (part.instanceColor)
                        part.getColorAt(instance, tint);
                }
                tint.convertLinearToSRGB();
                normalMatrix.getNormalMatrix(matrix);
                const vertices = [];
                for (let idx = 0; idx < pos.count; idx++) {
                    point.fromBufferAttribute(pos, idx).applyMatrix4(matrix);
                    const worldX = point.x, worldY = point.y, worldZ = point.z;
                    point.applyMatrix4(projection);
                    normal.fromBufferAttribute(geo.attributes.normal, idx).applyMatrix3(normalMatrix).normalize();
                    const illumination = material.isMeshBasicMaterial ? 1 : .63 + .55 * Math.max(0, normal.dot(sun)) + .12 * Math.max(0, normal.y);
                    vertices.push([(point.x * .5 + .5) * width, (.5 - point.y * .5) * height, point.z, illumination, uv ? uv.getX(idx) : 0, uv ? uv.getY(idx) : 0, worldX, worldY, worldZ]);
                }
                const wind = matrix.determinant() < 0 ? -1 : 1, triangleCount = indices ? indices.count : pos.count;
                for (let start = 0; start < triangleCount; start += 3) {
                    const ia = indices ? indices.getX(start) : start, ib = indices ? indices.getX(start + 1) : start + 1, ic = indices ? indices.getX(start + 2) : start + 2;
                    const a = vertices[ia], b = vertices[ib], c = vertices[ic], area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
                    if (Math.abs(area) < .0001)
                        continue;
                    const facing = area * wind;
                    if (material.side === T.FrontSide && facing > 0 || material.side === T.BackSide && facing < 0)
                        continue;
                    let red = tint.r * 255, green = tint.g * 255, blue = tint.b * 255;
                    if (colors) {
                        const leaf = new T.Color(colors.getX(ib), colors.getY(ib), colors.getZ(ib)).convertLinearToSRGB();
                        red *= leaf.r;
                        green *= leaf.g;
                        blue *= leaf.b;
                    }
                    for (let yy = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); yy <= Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); yy++) {
                        for (let xx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); xx <= Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); xx++) {
                            const offsetX = xx + .5 - a[0], offsetY = yy + .5 - a[1], wb = (offsetX * (c[1] - a[1]) - offsetY * (c[0] - a[0])) / area, wc = ((b[0] - a[0]) * offsetY - (b[1] - a[1]) * offsetX) / area, wa = 1 - wb - wc;
                            if (wa < 0 || wb < 0 || wc < 0)
                                continue;
                            const index = xx + yy * width, zz = a[2] * wa + b[2] * wb + c[2] * wc;
                            if (zz > depth[index])
                                continue;
                            const mix = key => a[key] * wa + b[key] * wb + c[key] * wc;
                            let shade = mix(3), rr = red, gg = green, bb = blue, alpha = material.opacity;
                            if (part.name === 'water') {
                                const level = mix(7) / C.tank.water, ray = Math.max(0, Math.cos(mix(6) * 5 - level * 4 + Math.sin(mix(6) * 2))) ** 5;
                                rr = 5 + level * 14;
                                gg = 51 + level * 78 + ray * 13 * level;
                                bb = 66 + level * 70 + ray * 10 * level;
                                alpha = .96;
                                shade = 1;
                            }
                            else if (part.name === 'shaft') {
                                rr = 91;
                                gg = 233;
                                bb = 223;
                                alpha = Math.sin(mix(4) * Math.PI) ** 2 * mix(5) * .11;
                                shade = 1;
                            }
                            else if (part.name === 'surface') {
                                const ripple = Math.sin(mix(6) * 7 + mix(8) * 17) + Math.cos(mix(8) * 11 + Math.sin(mix(6) * 3));
                                rr = 93;
                                gg = 225;
                                bb = 213;
                                alpha = .16 + .23 * Math.max(0, ripple - 1);
                                shade = 1;
                            }
                            else if (part.name === 'bubbles') {
                                rr = 162;
                                gg = 255;
                                bb = 239;
                                alpha = .12 + .65 * Math.max(0, (mix(3) - .69) * 1.6) ** 3;
                                shade = 1;
                            }
                            else if (texture) {
                                const tx = Math.max(0, Math.min(texture.width - 1, Math.floor(mix(4) * texture.width))), ty = Math.max(0, Math.min(texture.height - 1, Math.floor((1 - mix(5)) * texture.height))), at = (tx + ty * texture.width) * 4;
                                rr = texture.data[at];
                                gg = texture.data[at + 1];
                                bb = texture.data[at + 2];
                            }
                            if (material.depthWrite)
                                depth[index] = zz;
                            const dest = index * 4, oldAlpha = pixels[dest + 3] / 255, outAlpha = alpha + oldAlpha * (1 - alpha);
                            if (outAlpha < .001)
                                continue;
                            const old = oldAlpha * (1 - alpha) / outAlpha, newPart = shade * alpha / outAlpha;
                            pixels[dest] = rr * newPart + pixels[dest] * old;
                            pixels[dest + 1] = gg * newPart + pixels[dest + 1] * old;
                            pixels[dest + 2] = bb * newPart + pixels[dest + 2] * old;
                            pixels[dest + 3] = outAlpha * 255;
                        }
                    }
                }
            }
        }
        context.putImageData(image, 0, 0);
    }
}
