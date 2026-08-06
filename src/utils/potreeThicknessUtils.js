/**
 * potreeThicknessUtils.js
 * 道路厚度指标可视化工具
 *
 * 数据格式：Point 类型 GeoJSON，每个点对应一个厚度测量点
 * 渲染效果：内小实心球（不透明）+ 外大半透明球（光晕），颜色取自 feature.properties.color
 * 点击交互：返回该点的属性对象供弹窗展示
 *
 * ⚠️ THREE 实例说明：
 *   potree.js 内部打包 THREE r124（UMD，不暴露 window.THREE）。
 *   本文件使用 npm three（独立实例），MeshBasicMaterial + SphereGeometry
 *   跨实例在同一 WebGL context 下实测兼容。
 * ⚠️ frustumCulled：
 *   EPSG:4543 坐标数值极大（~658000, ~2611000），THREE 视锥剔除会用包围球
 *   计算是否可见，大坐标会导致错误剔除。必须关闭 frustumCulled。
 * ⚠️ 外球 depthTest: false：
 *   点云写深度缓冲后，外球在同坐标做深度测试会被裁掉。
 *   关闭 depthTest 让外球始终叠加渲染，不受点云遮挡影响。
 */

 import * as THREE from 'three'

 // 内球半径（实心）
 const INNER_RADIUS  = 1.2
 // 外球半径（光晕）
 const OUTER_RADIUS  = 3.0
 // 球体分段数
 const SPHERE_SEGS   = 16
 // 外球透明度
 const HALO_OPACITY  = 0.45
 // 命中检测像素半径
 const HIT_RADIUS_PX = 28
 
 /**
  * 构建厚度标记点，添加到场景
  * 每个点由两个同心球叠加：外球半透明光晕 + 内球实心
  *
  * @param {object} geojson - 含 Point 特征的 GeoJSON
  * @param {object} viewer  - Potree Viewer 实例
  * @returns {Array} objects - 用于后续 dispose 的对象数组
  */
 export function buildThicknessSpheres(geojson, viewer) {
   if (!viewer || !geojson?.features?.length) return []
 
   const objects = []
 
   for (const feature of geojson.features) {
     if (feature.geometry?.type !== 'Point') continue
 
     const [x, y, z] = feature.geometry.coordinates
     const props      = feature.properties ?? {}
     const colorHex   = props.color ?? '#FFFFFF'
     const color      = new THREE.Color(colorHex)
 
     // ── 内球：实心，正常深度写入，先渲染 ─────────────────────
     const innerGeo = new THREE.SphereGeometry(INNER_RADIUS, SPHERE_SEGS, SPHERE_SEGS)
     const innerMat = new THREE.MeshBasicMaterial({
       color,
       depthTest:  true,
       depthWrite: true,
     })
     const innerSphere = new THREE.Mesh(innerGeo, innerMat)
     innerSphere.position.set(x, y, z)
     innerSphere.frustumCulled = false
     innerSphere.renderOrder   = 1
 
     // ── 外球：半透明光晕，关闭深度测试，后渲染叠加 ───────────
     //   depthTest: false → 不受点云深度缓冲遮挡，始终可见
     //   depthWrite: false → 不污染深度缓冲，不遮挡其他物体
     const outerGeo = new THREE.SphereGeometry(OUTER_RADIUS, SPHERE_SEGS, SPHERE_SEGS)
     const outerMat = new THREE.MeshBasicMaterial({
       color,
       transparent: true,
       opacity:     HALO_OPACITY,
       depthTest:   false,
       depthWrite:  false,
     })
     const outerSphere = new THREE.Mesh(outerGeo, outerMat)
     outerSphere.position.set(x, y, z)
     outerSphere.frustumCulled = false
     outerSphere.renderOrder   = 2   // 最后渲染，叠加在内球和点云上方
 
     viewer.scene.scene.add(innerSphere)
     viewer.scene.scene.add(outerSphere)
 
     objects.push({
       sphere: innerSphere,   // hitTest 用内球位置做投影（作为锚点）
       outerSphere,
       innerSphere,
       geometries: [outerGeo, innerGeo],
       materials:  [outerMat, innerMat],
       props,
     })
   }
 
   return objects
 }
 
 /**
  * 命中检测：返回鼠标最近的标记点属性，无命中返回 null
  * @param {Array}  objects  - buildThicknessSpheres 返回的数组
  * @param {number} mouseX   - 相对于 canvas 的像素 X
  * @param {number} mouseY   - 相对于 canvas 的像素 Y
  * @param {object} camera   - THREE.Camera
  * @param {DOMRect} rect    - canvas getBoundingClientRect()
  * @returns {object|null}
  */
 export function hitTestThicknessSpheres(objects, mouseX, mouseY, camera, rect) {
   const w = rect.width
   const h = rect.height
   let best     = null
   let bestDist = Infinity
 
   for (const obj of objects) {
     const p = obj.sphere.position.clone().project(camera)
     if (p.z > 1) continue
 
     const sx   = (p.x + 1) * 0.5 * w
     const sy   = (1 - p.y) * 0.5 * h
     const dist = Math.sqrt((sx - mouseX) ** 2 + (sy - mouseY) ** 2)
 
     if (dist < HIT_RADIUS_PX && dist < bestDist) {
       bestDist = dist
       best     = obj.props
     }
   }
   return best
 }
 
 /**
  * 销毁所有厚度标记点，释放 GPU 资源
  * @param {Array}  objects - buildThicknessSpheres 返回的数组
  * @param {object} viewer  - Potree Viewer 实例
  */
 export function disposeThicknessSpheres(objects, viewer) {
   for (const { outerSphere, innerSphere, geometries, materials } of objects) {
     viewer?.scene?.scene?.remove(outerSphere)
     viewer?.scene?.scene?.remove(innerSphere)
     for (const geo of geometries ?? []) geo.dispose()
     for (const mat of materials  ?? []) mat.dispose()
   }
 }
 