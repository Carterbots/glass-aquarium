// 桌面与移动端读取同一场景；模型工厂只接收这里的规格，屏幕尺寸不参与造型。
const SCENE_CONFIG = {
    seed: 4731, tank: { w: 10, h: 4.65, d: 3.9, water: 4.42, trim: .065, glass: 0x94fff5, frame: 0x203842, base: 0x152630, waterColor: 0x19a5a5, deepColor: 0x073e4b, waterOpacity: .72, glassOpacity: .027, baseHeight: .36, footHeight: .14 },
    camera: { position: [5.7, 5.8, 15.9], target: [0, 2.1, 0], fov: 26, near: 8.6, far: 29 },
    lighting: { ambient: 1.6, sky: 0xd0ffff, ground: 0x627d74, key: 3.2, keyColor: 0xffedca, keyPosition: [-4, 10, 7], rim: 2.1, rimColor: 0x69f6ff, rimPosition: [3, 7, -4], led: 0xc2fffc, night: .24 },
    fixture: { width: 8.75, height: 5.18, depth: .42, posts: 3.95, ledCount: 26, caseHeight: .14, railRadius: .048, mountZ: -1.78, ledSize: [.19, .05, .23] },
    // 每端复用同一局部坐标系；父节点分别应用 +1 / -1 的 X 缩放。
    end: { offset: 4.04, lamp: [.52, 4.13, -1.46], lampSize: [.48, .15, .26], pump: [.51, .74, -1.48], pumpSize: [.36, .87, .33], pipe: [[.51, .9, -1.5], [.58, 2.1, -1.71], [.55, 4.36, -1.73]], pipeRadius: .047, lampColor: 0x80fff1, pumpColor: 0x324c51,
        stones: [[-.35, .63, -.58, 1.13, 1.3, .9], [.22, .32, .15, .72, .68, .65], [-1.18, .28, -.14, .74, .52, .59]], rockColors: [0x637881, 0x819291, 0x475e67],
        wood: 0x965f3a, woodRadius: .21, coralBranches: 7, coralSize: .67, twigs: [[[.63, .25, .36], [.05, .63, .27], [-.68, .79, .16], [-1.37, 1.24, -.02], [-1.99, 1.51, -.13]], [[-.58, .77, .18], [-.85, 1.26, .35], [-.74, 1.65, .33]], [[-1.32, 1.19, -.02], [-1.44, 1.65, -.21], [-1.68, 1.94, -.33]], [[.05, .63, .27], [.12, 1.21, .03], [.31, 1.55, -.17]]],
        plants: [[-.38, -1.39, 2.78], [.51, -.52, 1.88], [-1.55, -1.29, 1.47], [-1.05, .52, .63], [.3, .74, .79], [-2.18, -.64, .68]], blades: 9, greens: [0x379461, 0x69b767, 0x277e61, 0x98ba62], coral: 0xe88466, coralAt: [-.72, .16, 1.02],
        stems: [[-.98, -1.36, 2.52, .31], [-.38, -1.13, 2.97, -.23], [.43, -.82, 2.19, .28], [-1.95, -1.23, 1.36, -.14], [-1.28, .92, .78, -.17], [.32, 1.04, .99, .13]], leafPairs: 9, leafSize: .33, leaves: [0x609c62, 0x8dc76b, 0x469677] },
    bed: { color: 0xd9c498, depth: .24, grains: 1800, grainRange: [.009, .022], grainColors: [0xb9a37c, 0x9c8971, 0xf1e1bc], pebbles: 94, pebbleRange: [.035, .12], pebbleColors: [0x707e79, 0xabb1a2, 0x958b7e], shells: 5, shellRibs: 7, shellSize: .14, shellColor: 0xf3d3b6 },
    effects: { bubbles: 58, bubbleColor: 0xa2fff7, bubbleRadius: [.018, .047], shafts: 9, shaftColor: 0x6ef7da, foodCount: 12, maxFood: 48, foodSize: .052, foodColor: 0xf4bf73 },
    species: [
        { name: '小丑鱼', latin: 'Clownfish', kind: 'clown', count: 5, body: 0xfa7b25, mark: 0xfff4d5, fin: 0xff9632, outline: 0x362d2a, size: [.47, .25, .17], tail: .31, stripes: [-.41, .17, .61], finShape: .75 },
        { name: '蓝吊鱼', latin: 'Blue tang', kind: 'tang', count: 4, body: 0x3089ed, mark: 0x172f64, fin: 0xffdc4f, outline: 0x183c6b, size: [.45, .25, .13], tail: .28, stripes: [-.46, .12], finShape: .64 },
        { name: '黄金神仙鱼', latin: 'Angelfish', kind: 'angel', count: 3, body: 0xffcf57, mark: 0xaf6d28, fin: 0xffb745, outline: 0xb47c39, size: [.37, .29, .12], tail: .29, stripes: [-.49, .03, .52], finShape: 1.5 }
    ],
    swim: { x: 3.68, baseY: 2.38, yRange: 1.14, z: 1.12, rate: .24, turn: 3.2, scaleRange: [.83, .29], phaseStep: 2.39996, phaseOffset: .15 },
    palette: { grid: 0x345262, eye: 0x172027, eyeRim: 0xffedcd, baseLine: 0x57969c }
};
