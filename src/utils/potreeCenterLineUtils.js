/**
 * potreeCenterLineUtils.js
 * 道路中心线指标可视化工具
 *
 * 数据格式：LineString 类型 GeoJSON
 *   - features[0] → 施工道路中心线（实测）
 *   - features[1] → 设计道路中心线（设计）
 *
 * 渲染方案：TubeGeometry + MeshBasicMaterial（三维管道，任意粗细）
 *
 *   为什么不用 Line2 + LineMaterial：
 *   potree.js 内部打包 THREE r124（UMD），不暴露 window.THREE。
 *   LineMaterial 的 GLSL 含有 #include <...> 指令，需要 npm THREE 的
 *   ShaderChunk 注册表。但 Potree 的 WebGLRenderer 使用自己的 ShaderChunk，
 *   两个注册表不互通，编译时报 "Can not resolve #include" 崩溃。
 *
 *   TubeGeometry + MeshBasicMaterial 不涉及任何 shader chunk，
 *   与任意版本 THREE 完全兼容，无报错风险。
 *
 * 坐标精度：以首点为局部原点做偏移，避免 Float32 大坐标精度丢失，
 *   mesh.position 还原世界坐标（EPSG:4543 ~658000/~2611000 量级）。
 *
 * 性能：300 个点生成约 6000 个三角面（600段 × 5面），单次 draw call，
 *   远优于 Potree.Measure（300 个独立 Mesh + 每帧全量更新）。
 */

 import * as THREE from 'three'

 const TUBE_RADIUS   = 0.2   // 管道半径（世界单位：米），控制线的粗细
 const TUBE_SEGMENTS = 8     // 管道截面边数（3=三角形，5=五边形，8=圆形）
 
 /**
  * 默认颜色：施工线（红）、设计线（蓝）
  * 可在调用时通过 colors 参数覆盖
  */
 const DEFAULT_COLORS = ['#FF0000', '#0000FF']

 /** 长度指标对比配色：施工线（蓝）、设计线（绿） */
 export const COMPARE_COLORS = ['#1F6BFF', '#0BFF41']
 
 /**
  * 构建道路中心线管道网格，添加到场景
  *
  * @param {object}   geojson        - 含 LineString 特征的 GeoJSON
  * @param {object}   viewer         - Potree Viewer 实例
  * @param {string[]} [colors]       - 可选，按 feature 顺序指定颜色，如 ['#FF0000', '#0000FF']
  *                                    不传则优先读 feature.properties.color，再用 DEFAULT_COLORS 兜底
  * @returns {Array} objects - 用于后续 dispose 的对象数组
  */
 export function buildCenterLines(geojson, viewer, colors) {
   if (!viewer || !geojson?.features?.length) return []
 
   const objects = []
 
   geojson.features.forEach((feature, index) => {
     const coords = feature.geometry?.coordinates
     if (!coords?.length) return
 
     // 优先级：调用方 colors 参数 → properties.color → DEFAULT_COLORS → 白色
     const colorHex =
       colors?.[index] ??
       feature.properties?.color ??
       DEFAULT_COLORS[index] ??
       '#FFFFFF'
 
     // 以首点为局部原点，消除 Float32 大坐标精度丢失
     const [ox, oy, oz = 0] = coords[0]
 
     // 将坐标转换为局部 Vector3 数组
     const points = coords.map(([x, y, z = 0]) =>
       new THREE.Vector3(x - ox, y - oy, z - oz)
     )
 
     // CatmullRomCurve3：平滑穿过所有控制点，300 个密集采样点几乎无偏离
     const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0)
 
     // 管道段数 = 点数 × 2，确保细节足够，不会产生明显折线感
     const tubularSegments = Math.min(coords.length * 2, 2000)
 
     const geometry = new THREE.TubeGeometry(
       curve,
       tubularSegments,
       TUBE_RADIUS,
       TUBE_SEGMENTS,
       false,
     )
 
     const material = new THREE.MeshBasicMaterial({
       color: new THREE.Color(colorHex),
       side:  THREE.DoubleSide,
     })
 
     const mesh = new THREE.Mesh(geometry, material)
     mesh.position.set(ox, oy, oz)
     // EPSG:4543 大坐标会让 THREE 视锥剔除误判，必须关闭
     mesh.frustumCulled = false
 
     viewer.scene.scene.add(mesh)
     objects.push({ line: mesh, geometry, material })
   })
 
   return objects
 }
 
 /**
  * 销毁所有中心线管道网格，释放 GPU 资源
  *
  * @param {Array}  objects - buildCenterLines 返回的数组
  * @param {object} viewer  - Potree Viewer 实例
  */
 export function disposeCenterLines(objects, viewer) {
   for (const { line, geometry, material } of objects) {
     viewer?.scene?.scene?.remove(line)
     geometry.dispose()
     material.dispose()
   }
 }
 