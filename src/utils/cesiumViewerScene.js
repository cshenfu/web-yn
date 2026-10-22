/**
 * 项目管理 Cesium Viewer 外观：三维椭球、透明 canvas（太空底图由容器 CSS 背景提供）。
 * 地球外缘发光大气、大气上覆半透明云层，近地时自动淡出。
 */

import earthCloudsUrl from '@/assets/img/globe/earth-clouds.png'

export const GLOBE_BASE_COLOR = '#1a2332'

export const MIN_ZOOM_DISTANCE = 100

/** 地图初始化固定相机高度，单位米 */
export const DEFAULT_CAMERA_HEIGHT = 11_000_000

/** zoom 换算的基准高度：zoom 5 对应 5,000,000m，与初始化高度解耦 */
const ZOOM5_HEIGHT_METERS = 5_000_000

export const CITY_VIEW_ZOOM = 10

/** 低于此高度大气完全隐藏，单位米 */
const ATMOSPHERE_FADE_OUT_HEIGHT = 1_200_000

/** 高于此高度大气全强度，单位米 */
const ATMOSPHERE_FADE_IN_HEIGHT = 4_000_000

/** 边缘辉光用的亮蓝，尽量只出现在地球轮廓 */
const ATMOSPHERE_COLOR = '#4aa8ff'

/**
 * 单层辉光壳：地球轮廓处最亮，向外按 outerFalloff 指数衰减，到壳外沿归零；
 * innerWidth 为向地球内侧淡出的宽度（相对地球半径）。
 */
const ATMOSPHERE_SHELLS = [
  { height: 320_000, alpha: 0.9, outerFalloff: 3.2, innerWidth: 0.05 },
]

/** 云层高度，单位米；低于辉光壳，地球轮廓外不会出现一圈悬空的云 */
const CLOUD_HEIGHT_METERS = 180_000

const CLOUD_OPACITY = 0.64

const CLOUD_MATERIAL_TYPE = 'YnGlobeCloudLayer'

const CLOUD_MATERIAL_SOURCE = `
uniform sampler2D image;
uniform float opacity;
czm_material czm_getMaterial(czm_materialInput materialInput)
{
    czm_material material = czm_getDefaultMaterial(materialInput);
    vec4 tex = texture(image, materialInput.st);
    float cloud = smoothstep(0.05, 0.35, tex.a) * tex.a;
    material.diffuse = vec3(1.0);
    material.emission = vec3(0.95, 0.97, 1.0) * cloud * 0.18;
    material.alpha = cloud * opacity;
    return material;
}
`

const ATMOSPHERE_MATERIAL_TYPE = 'YnGlobeAtmosphereGlow'

const ATMOSPHERE_MATERIAL_SOURCE = `
uniform vec4 color;
uniform float thickness;
uniform float outerFalloff;
uniform float innerWidth;
czm_material czm_getMaterial(czm_materialInput materialInput)
{
    czm_material material = czm_getDefaultMaterial(materialInput);
    vec3 eye = czm_viewerPositionWC * czm_ellipsoidInverseRadii;
    vec4 posWC = czm_inverseView * vec4(-materialInput.positionToEyeEC, 1.0);
    vec3 dir = normalize(posWC.xyz * czm_ellipsoidInverseRadii - eye);
    float d = length(eye - dir * dot(eye, dir));
    float x = clamp((d - 1.0) / thickness, 0.0, 1.0);
    float outer = exp(-x * outerFalloff) * (1.0 - smoothstep(0.55, 1.0, x));
    float y = clamp((1.0 - d) / innerWidth, 0.0, 1.0);
    float inner = (1.0 - y) * (1.0 - y);
    float glow = d >= 1.0 ? outer : inner;
    vec4 c = czm_gammaCorrect(color);
    material.diffuse = vec3(0.0);
    material.emission = c.rgb;
    material.alpha = c.a * glow;
    return material;
}
`

/**
 * 近似把 2D 地图 zoom 换成相机高度（米）。
 * zoom 5 ≈ 5,000,000m，每增加 1 级缩小约 1.8 倍。
 *
 * @param {number} zoom 近似缩放层级
 * @returns {number} 相机高度，单位米
 */
export function zoomToHeight(zoom) {
  return ZOOM5_HEIGHT_METERS / Math.pow(1.8, zoom - 5)
}

/**
 * 创建项目管理 Viewer 构造参数。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {object} Viewer 构造 options
 */
export function createManageViewerOptions(CesiumLib) {
  return {
    skyBox: false,
    animation: false,
    baseLayerPicker: false,
    fullscreenButton: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
    navigationHelpButton: false,
    navigationInstructionsInitiallyVisible: false,
    shouldAnimate: false,
    baseLayer: false,
    terrainProvider: new CesiumLib.EllipsoidTerrainProvider(),
    requestRenderMode: true,
    maximumRenderTimeChange: Number.POSITIVE_INFINITY,
    contextOptions: {
      webgl: { alpha: true },
    },
  }
}

/**
 * 关闭星空/日月，地球外透出容器背景图，并加上边缘大气与云层。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
export function applyOpaqueGlobeScene(viewer, CesiumLib) {
  viewer.cesiumWidget.creditContainer.style.display = 'none'
  hideCelestialDecor(viewer)
  viewer.scene.backgroundColor = CesiumLib.Color.TRANSPARENT.clone()
  if (viewer.scene.fog) viewer.scene.fog.enabled = false
  viewer.scene.globe.enableLighting = false
  viewer.scene.globe.depthTestAgainstTerrain = false
  viewer.scene.globe.baseColor = CesiumLib.Color.fromCssColorString(GLOBE_BASE_COLOR)
  viewer.scene.screenSpaceCameraController.minimumZoomDistance = MIN_ZOOM_DISTANCE
  applyGroundAtmosphere(viewer)
  addAtmosphereClouds(viewer, CesiumLib)
  addAtmosphereGlow(viewer, CesiumLib)
}

/**
 * 隐藏星空、太阳、月亮和天空大气，避免浅色页面被撑满蓝天。
 *
 * @param {object} viewer Cesium.Viewer
 * @returns {void}
 */
function hideCelestialDecor(viewer) {
  if (viewer.scene.skyBox) viewer.scene.skyBox.show = false
  if (viewer.scene.sun) viewer.scene.sun.show = false
  if (viewer.scene.moon) viewer.scene.moon.show = false
  if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false
}

/**
 * 打开地表大气散射，远距离看地球时海面会带一层淡蓝霾。
 *
 * @param {object} viewer Cesium.Viewer
 * @returns {void}
 */
function applyGroundAtmosphere(viewer) {
  const globe = viewer.scene.globe
  globe.showGroundAtmosphere = true
  globe.dynamicAtmosphereLighting = false
  globe.atmosphereLightIntensity = 7
  globe.atmosphereBrightnessShift = -0.18
  globe.atmosphereSaturationShift = -0.08
}

/**
 * 在最外层大气壳内侧贴一层半透明白云，空隙处仍能看清地表。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
function addAtmosphereClouds(viewer, CesiumLib) {
  const material = createCloudMaterial(CesiumLib)
  const primitive = viewer.scene.primitives.add(
    createCloudPrimitive(CesiumLib, material),
  )
  const fade = () => {
    const t = atmosphereFadeFactor(viewer, CesiumLib)
    primitive.show = t > 0
    material.uniforms.opacity = CLOUD_OPACITY * t
  }
  viewer.scene.preRender.addEventListener(fade)
  fade()
  requestRenderOnImageLoad(viewer, material, earthCloudsUrl)
}

/**
 * 创建白云材质：纹理亮度作为透明度，黑/空处完全透出地球。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {object} Cesium.Material
 */
function createCloudMaterial(CesiumLib) {
  return createFabricMaterial(CesiumLib, CLOUD_MATERIAL_TYPE, {
    image: earthCloudsUrl,
    opacity: CLOUD_OPACITY,
  }, CLOUD_MATERIAL_SOURCE)
}

/**
 * 创建紧贴最外层大气壳内侧的云层椭球。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} material 云层材质
 * @returns {object} Cesium.Primitive
 */
function createCloudPrimitive(CesiumLib, material) {
  const radii = CesiumLib.Ellipsoid.WGS84.radii
  const height = CLOUD_HEIGHT_METERS
  const appearance = new CesiumLib.EllipsoidSurfaceAppearance({
    material,
    aboveGround: false,
    translucent: true,
    flat: true,
    faceForward: true,
  })
  return new CesiumLib.Primitive({
    geometryInstances: new CesiumLib.GeometryInstance({
      geometry: new CesiumLib.EllipsoidGeometry({
        radii: new CesiumLib.Cartesian3(
          radii.x + height,
          radii.y + height,
          radii.z + height,
        ),
        vertexFormat: appearance.vertexFormat,
      }),
    }),
    appearance,
    asynchronous: false,
    allowPicking: false,
  })
}

/**
 * 云图解码完成后写入材质并补一帧，适配 requestRenderMode。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} material 云层材质
 * @param {string} imageUrl 云图地址
 * @returns {void}
 */
function requestRenderOnImageLoad(viewer, material, imageUrl) {
  const image = new Image()
  image.onload = () => {
    material.uniforms.image = image
    if (!viewer.isDestroyed()) viewer.scene.requestRender()
  }
  image.src = imageUrl
}

/**
 * 在地球外叠加辉光大气壳，并随相机高度淡出。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
function addAtmosphereGlow(viewer, CesiumLib) {
  const shells = ATMOSPHERE_SHELLS.map((spec) => {
    const material = createAtmosphereGlowMaterial(CesiumLib, spec)
    const primitive = viewer.scene.primitives.add(
      createAtmosphereGlowPrimitive(CesiumLib, material, spec.height),
    )
    return { primitive, material, alpha: spec.alpha }
  })
  const fade = () => fadeAtmosphereGlow(viewer, shells, CesiumLib)
  viewer.scene.preRender.addEventListener(fade)
  fade()
}

/**
 * 创建地球轮廓最亮、向外/向内渐隐的大气辉光材质。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {{height: number, alpha: number, outerFalloff: number, innerWidth: number}} spec
 *   单层大气参数
 * @returns {object} Cesium.Material
 */
function createAtmosphereGlowMaterial(CesiumLib, spec) {
  const color = CesiumLib.Color.fromCssColorString(ATMOSPHERE_COLOR)
    .withAlpha(spec.alpha)
  return createFabricMaterial(CesiumLib, ATMOSPHERE_MATERIAL_TYPE, {
    color,
    thickness: spec.height / CesiumLib.Ellipsoid.WGS84.radii.x,
    outerFalloff: spec.outerFalloff,
    innerWidth: spec.innerWidth,
  }, ATMOSPHERE_MATERIAL_SOURCE)
}

/**
 * 创建半透明材质；同类型重复注册时复用缓存。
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
 * 创建略大于地球的半透明椭球 Primitive。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} material Cesium.Material
 * @param {number} height 高出地表的距离，单位米
 * @returns {object} Cesium.Primitive
 */
function createAtmosphereGlowPrimitive(CesiumLib, material, height) {
  const radii = CesiumLib.Ellipsoid.WGS84.radii
  const appearance = new CesiumLib.MaterialAppearance({
    material,
    flat: true,
    faceForward: true,
    closed: true,
    translucent: true,
  })
  return new CesiumLib.Primitive({
    geometryInstances: new CesiumLib.GeometryInstance({
      geometry: new CesiumLib.EllipsoidGeometry({
        radii: new CesiumLib.Cartesian3(
          radii.x + height,
          radii.y + height,
          radii.z + height,
        ),
        vertexFormat: appearance.vertexFormat,
      }),
    }),
    appearance,
    asynchronous: false,
    allowPicking: false,
  })
}

/**
 * 按相机高度缩放大气透明度，近地时完全关掉。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object[]} shells 大气壳 {primitive, material, alpha}
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
function fadeAtmosphereGlow(viewer, shells, CesiumLib) {
  const t = atmosphereFadeFactor(viewer, CesiumLib)
  shells.forEach((shell) => {
    shell.primitive.show = t > 0
    shell.material.uniforms.color.alpha = shell.alpha * t
  })
}

/**
 * 按相机高度计算大气/云层淡出系数，0 为隐藏，1 为全强度。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {number} 0~1 淡出系数
 */
function atmosphereFadeFactor(viewer, CesiumLib) {
  const height = viewer.camera.positionCartographic?.height ?? 0
  const span = ATMOSPHERE_FADE_IN_HEIGHT - ATMOSPHERE_FADE_OUT_HEIGHT
  return CesiumLib.Math.clamp((height - ATMOSPHERE_FADE_OUT_HEIGHT) / span, 0, 1)
}
