/**
 * 地球远景特效（参照 AI Earth 首页 three.js 地球）：
 * 锁定在视角左上方的平行光形成晨昏线、夜面城市灯光、比地球转得更快的 4K 云层、
 * 地表边缘 Fresnel 泛蓝与外圈辉光；相机靠近地面时全部淡出。
 */

import cloudsUrl from '@/assets/img/globe/earth-clouds-4k.jpg'
import nightLightsUrl from '@/assets/img/globe/earth-night-lights-4k.jpg'

/** 低于此高度特效完全隐藏，单位米 */
const FADE_OUT_HEIGHT = 1_200_000

/** 高于此高度特效全强度，单位米 */
const FADE_IN_HEIGHT = 4_000_000

/**
 * 光源在相机坐标系里的位置（右、上、朝向观察者）。
 * AI Earth 为 (-220, 80, -40)，但它的地球偏在画面右下角；这里地球居中，
 * 光源移到左前方，球心受光、晨昏线落在画面右侧。
 */
const LIGHT_POSITION_VIEW = { right: -220, up: 80, toViewer: 80 }

/** 外圈辉光颜色 */
const GLOW_COLOR = '#3169ff'

/** 地表边缘泛蓝颜色，比辉光亮一些，模拟加色混合后的观感 */
const RIM_COLOR = '#4f8dff'

/**
 * 辉光外沿半径相对地球半径的倍数：背光侧最窄、受光侧最宽。
 * 对应 AI Earth 中 1.05 倍辉光球向光源方向偏移约 0.04 倍半径的效果。
 */
const GLOW_SCALE_NIGHT = 1.012

const GLOW_SCALE_DAY = 1.089

/** 外圈辉光整体增益 */
const GLOW_GAIN = 1.6

/** 地表泛蓝的 Fresnel 指数，越大越集中在边缘 */
const RIM_POWER = 2.0

/** 地表泛蓝最大不透明度 */
const RIM_OPACITY = 0.85

/** 夜面一侧辉光/泛蓝保留的比例 */
const NIGHT_SIDE_GLOW = 0.35

/** 云层高度，单位米；低于辉光壳，地球轮廓外不会出现一圈悬空的云 */
const CLOUD_HEIGHT_METERS = 180_000

const CLOUD_OPACITY = 1.0

/** 云层相对地球多转的比例：AI Earth 地球 0.0015、云层 0.0022 弧度/帧 */
const CLOUD_DRIFT_RATIO = 0.0022 / 0.0015 - 1

/** 夜景灯光贴地高度，避免与地表 z-fight，单位米 */
const NIGHT_LIGHTS_HEIGHT_METERS = 8_000

/** Cesium 椭球纹理 u=0 在经度 0°，标准经纬度贴图 u=0 在 -180°，需平移半圈 */
const LON_LAT_ST_GLSL = `
vec2 ynLonLatST(vec2 st)
{
    return vec2(fract(st.s + 0.5), st.t);
}
`

const CLOUD_MATERIAL_SOURCE = `${LON_LAT_ST_GLSL}
uniform sampler2D image;
uniform float opacity;
uniform float lightMix;
czm_material czm_getMaterial(czm_materialInput materialInput)
{
    czm_material material = czm_getDefaultMaterial(materialInput);
    float cloud = texture(image, ynLonLatST(materialInput.st)).g;
    vec3 n = normalize(materialInput.normalEC);
    float lambert = max(dot(n, czm_lightDirectionEC), 0.0);
    float shade = mix(1.0, min(0.22 + 1.1 * lambert, 1.0), lightMix);
    material.diffuse = vec3(0.0);
    material.emission = vec3(0.93, 0.96, 1.0) * shade;
    material.alpha = cloud * opacity;
    return material;
}
`

const NIGHT_LIGHTS_MATERIAL_SOURCE = `${LON_LAT_ST_GLSL}
uniform sampler2D image;
uniform float opacity;
czm_material czm_getMaterial(czm_materialInput materialInput)
{
    czm_material material = czm_getDefaultMaterial(materialInput);
    vec3 lights = texture(image, ynLonLatST(materialInput.st)).rgb;
    vec3 n = normalize(materialInput.normalEC);
    float night = pow(1.0 - max(dot(n, czm_lightDirectionEC), 0.0), 5.0);
    float level = max(lights.r, max(lights.g, lights.b));
    material.diffuse = vec3(0.0);
    material.emission = min(lights * 3.0, vec3(1.0));
    material.alpha = level * night * opacity;
    return material;
}
`

const GLOW_MATERIAL_SOURCE = `
uniform vec4 glowColor;
uniform vec4 rimColor;
uniform float scaleNight;
uniform float scaleDay;
uniform float glowGain;
uniform float rimPower;
uniform float rimOpacity;
uniform float nightSide;
uniform float strength;
czm_material czm_getMaterial(czm_materialInput materialInput)
{
    czm_material material = czm_getDefaultMaterial(materialInput);
    vec3 eye = czm_viewerPositionWC * czm_ellipsoidInverseRadii;
    vec4 posWC = czm_inverseView * vec4(-materialInput.positionToEyeEC, 1.0);
    vec3 dir = normalize(posWC.xyz * czm_ellipsoidInverseRadii - eye);
    vec3 closest = eye - dir * dot(eye, dir);
    float d = length(closest);
    float lit = dot(normalize(closest), czm_lightDirectionWC) * 0.5 + 0.5;
    float side = mix(nightSide, 1.0, smoothstep(0.2, 0.8, lit));
    vec4 color = rimColor;
    float alpha = pow(1.0 - sqrt(max(1.0 - d * d, 0.0)), rimPower) * rimOpacity;
    if (d >= 1.0) {
        float shellScale = mix(scaleNight, scaleDay, lit);
        float k = sqrt(max(1.0 - pow(d / shellScale, 2.0), 0.0));
        alpha = min(pow(0.65 + k, 10.0) * 0.7 * pow(0.63 + k, 10.0) * glowGain, 1.0);
        color = glowColor;
    }
    material.diffuse = vec3(0.0);
    material.emission = czm_gammaCorrect(color).rgb;
    material.alpha = alpha * side * strength;
    return material;
}
`

/** viewer -> { clouds: Primitive, cloudAngle: number } */
const effectsByViewer = new WeakMap()

/**
 * 给地球挂上光照、夜景、云层与大气辉光，并随相机高度淡出。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
export function applyGlobeEffects(viewer, CesiumLib) {
  const light = applyViewLockedLighting(viewer, CesiumLib)
  const night = addNightLights(viewer, CesiumLib)
  const clouds = addClouds(viewer, CesiumLib)
  const glow = addAtmosphereGlow(viewer, CesiumLib)
  effectsByViewer.set(viewer, { clouds: clouds.primitive, cloudAngle: 0 })
  let globeReady = false
  const update = () => {
    updateViewLockedLight(viewer, CesiumLib, light)
    globeReady = globeReady || viewer.scene.globe.tilesLoaded
    const t = globeReady ? fadeFactor(viewer, CesiumLib) : 0
    night.primitive.show = t > 0
    night.material.uniforms.opacity = t
    clouds.primitive.show = t > 0
    clouds.material.uniforms.opacity = CLOUD_OPACITY * t
    clouds.material.uniforms.lightMix = t
    glow.primitive.show = t > 0
    glow.material.uniforms.strength = t
  }
  viewer.scene.preRender.addEventListener(update)
  update()
}

/**
 * 地球自转时让云层额外多转一点，形成云比地表移动更快的效果。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} earthRadians 本帧地球（相机）自转的弧度
 * @returns {void}
 */
export function driftGlobeClouds(viewer, CesiumLib, earthRadians) {
  const state = effectsByViewer.get(viewer)
  if (!state || !earthRadians) return
  state.cloudAngle = (state.cloudAngle + earthRadians * CLOUD_DRIFT_RATIO) % CesiumLib.Math.TWO_PI
  state.clouds.modelMatrix = CesiumLib.Matrix4.fromRotation(
    CesiumLib.Matrix3.fromRotationZ(state.cloudAngle),
  )
}

/**
 * 开启地表光照，光源方向每帧跟随相机，晨昏线始终停在画面右侧。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {object} Cesium.DirectionalLight
 */
function applyViewLockedLighting(viewer, CesiumLib) {
  const light = new CesiumLib.DirectionalLight({
    direction: new CesiumLib.Cartesian3(0, 0, -1),
  })
  viewer.scene.light = light
  const globe = viewer.scene.globe
  globe.enableLighting = true
  globe.dynamicAtmosphereLighting = false
  globe.lightingFadeOutDistance = FADE_OUT_HEIGHT
  globe.lightingFadeInDistance = FADE_IN_HEIGHT
  globe.showGroundAtmosphere = false
  return light
}

/**
 * 按相机朝向换算光照方向：光从相机左上方、略偏地球背后照过来。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} light Cesium.DirectionalLight
 * @returns {void}
 */
function updateViewLockedLight(viewer, CesiumLib, light) {
  const { Cartesian3 } = CesiumLib
  const camera = viewer.camera
  const p = LIGHT_POSITION_VIEW
  const right = Cartesian3.multiplyByScalar(camera.rightWC, p.right, new Cartesian3())
  const up = Cartesian3.multiplyByScalar(camera.upWC, p.up, new Cartesian3())
  const back = Cartesian3.multiplyByScalar(camera.directionWC, -p.toViewer, new Cartesian3())
  const position = Cartesian3.add(Cartesian3.add(right, up, right), back, right)
  light.direction = Cartesian3.normalize(Cartesian3.negate(position, position), position)
}

/**
 * 夜面城市灯光：背光一侧按 (1 - N·L)^5 渐显。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {{primitive: object, material: object}} 灯光层 Primitive 与材质
 */
function addNightLights(viewer, CesiumLib) {
  const material = createTexturedMaterial(CesiumLib, 'YnGlobeNightLights', nightLightsUrl, {
    opacity: 1,
  }, NIGHT_LIGHTS_MATERIAL_SOURCE)
  const primitive = viewer.scene.primitives.add(
    createSurfaceShell(CesiumLib, material, NIGHT_LIGHTS_HEIGHT_METERS),
  )
  loadMaterialImage(viewer, material, nightLightsUrl)
  return { primitive, material }
}

/**
 * 4K 云层：绿色通道作透明度，受光一侧亮白、背光一侧压暗。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {{primitive: object, material: object}} 云层 Primitive 与材质
 */
function addClouds(viewer, CesiumLib) {
  const material = createTexturedMaterial(CesiumLib, 'YnGlobeClouds4k', cloudsUrl, {
    opacity: CLOUD_OPACITY,
    lightMix: 1,
  }, CLOUD_MATERIAL_SOURCE)
  const primitive = viewer.scene.primitives.add(
    createSurfaceShell(CesiumLib, material, CLOUD_HEIGHT_METERS),
  )
  loadMaterialImage(viewer, material, cloudsUrl)
  return { primitive, material }
}

/**
 * 创建带贴图的半透明材质。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {string} type 材质类型名
 * @param {string} imageUrl 贴图地址
 * @param {object} uniforms 除贴图外的 uniforms
 * @param {string} source GLSL 源码
 * @returns {object} Cesium.Material
 */
function createTexturedMaterial(CesiumLib, type, imageUrl, uniforms, source) {
  return createFabricMaterial(CesiumLib, type, { image: imageUrl, ...uniforms }, source)
}

/**
 * 创建半透明 Fabric 材质；同类型重复注册时复用缓存。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {string} type 材质类型名
 * @param {object} uniforms 材质 uniforms
 * @param {string} source GLSL 源码
 * @returns {object} Cesium.Material
 */
function createFabricMaterial(CesiumLib, type, uniforms, source) {
  const fabric = { type, uniforms, source }
  try {
    return new CesiumLib.Material({ fabric, translucent: true })
  } catch {
    delete fabric.source
    return new CesiumLib.Material({ fabric, translucent: true })
  }
}

/**
 * 创建高出地表指定高度、贴经纬度纹理的椭球壳。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} material 壳层材质
 * @param {number} height 高出地表的距离，单位米
 * @returns {object} Cesium.Primitive
 */
function createSurfaceShell(CesiumLib, material, height) {
  const appearance = new CesiumLib.EllipsoidSurfaceAppearance({
    material,
    aboveGround: false,
    translucent: true,
    flat: true,
    faceForward: true,
  })
  return createEllipsoidPrimitive(CesiumLib, appearance, height)
}

/**
 * 按外观创建比 WGS84 大 height 的椭球 Primitive。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} appearance Cesium Appearance
 * @param {number} height 高出地表的距离，单位米
 * @returns {object} Cesium.Primitive
 */
function createEllipsoidPrimitive(CesiumLib, appearance, height) {
  const radii = CesiumLib.Ellipsoid.WGS84.radii
  return new CesiumLib.Primitive({
    geometryInstances: new CesiumLib.GeometryInstance({
      geometry: new CesiumLib.EllipsoidGeometry({
        radii: new CesiumLib.Cartesian3(radii.x + height, radii.y + height, radii.z + height),
        vertexFormat: appearance.vertexFormat,
        stackPartitions: 128,
        slicePartitions: 128,
      }),
    }),
    appearance,
    asynchronous: false,
    allowPicking: false,
  })
}

/**
 * 贴图解码完成后写入材质并补一帧，适配 requestRenderMode。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} material 材质
 * @param {string} imageUrl 贴图地址
 * @returns {void}
 */
function loadMaterialImage(viewer, material, imageUrl) {
  const image = new Image()
  image.onload = () => {
    material.uniforms.image = image
    if (!viewer.isDestroyed()) viewer.scene.requestRender()
  }
  image.src = imageUrl
}

/**
 * 地表泛蓝 + 外圈辉光：亮度按视线到地心的最近距离解析计算，与 AI Earth 着色器同一曲线。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {{primitive: object, material: object}} 辉光 Primitive 与材质
 */
function addAtmosphereGlow(viewer, CesiumLib) {
  const { Color } = CesiumLib
  const material = createFabricMaterial(CesiumLib, 'YnGlobeAtmosphereGlow', {
    glowColor: Color.fromCssColorString(GLOW_COLOR),
    rimColor: Color.fromCssColorString(RIM_COLOR),
    scaleNight: GLOW_SCALE_NIGHT,
    scaleDay: GLOW_SCALE_DAY,
    glowGain: GLOW_GAIN,
    rimPower: RIM_POWER,
    rimOpacity: RIM_OPACITY,
    nightSide: NIGHT_SIDE_GLOW,
    strength: 1,
  }, GLOW_MATERIAL_SOURCE)
  const appearance = new CesiumLib.MaterialAppearance({
    material,
    flat: true,
    faceForward: true,
    closed: true,
    translucent: true,
  })
  const height = CesiumLib.Ellipsoid.WGS84.radii.x * (GLOW_SCALE_DAY - 1)
  const primitive = viewer.scene.primitives.add(
    createEllipsoidPrimitive(CesiumLib, appearance, height),
  )
  return { primitive, material }
}

/**
 * 按相机高度计算特效淡出系数，0 为隐藏，1 为全强度。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {number} 0~1 淡出系数
 */
function fadeFactor(viewer, CesiumLib) {
  const height = viewer.camera.positionCartographic?.height ?? 0
  const span = FADE_IN_HEIGHT - FADE_OUT_HEIGHT
  return CesiumLib.Math.clamp((height - FADE_OUT_HEIGHT) / span, 0, 1)
}
