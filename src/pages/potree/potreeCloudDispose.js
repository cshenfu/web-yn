/**
 * 卸掉一朵 Potree 点云占用的 GPU 缓冲、CPU 属性和全局引用。
 * 只处理传入的这朵云，不改 Potree.lru 里其它云的节点，也不改点预算。
 */

const MATERIAL_TEXTURE_KEYS = [
  'visibleNodesTexture',
  'gradientTexture',
  'matcapTexture',
  'classificationTexture',
]

/**
 * 取全局 Potree。
 *
 * @returns {object|undefined} Potree 命名空间
 */
function getPotree() {
  return globalThis.Potree
}

/**
 * 释放一份 BufferGeometry，并丢掉量化属性上的额外拷贝。
 *
 * @param {object|null} geometry - THREE.BufferGeometry
 * @param {Set<object>} seen - 已经释放过的 geometry
 * @returns {void}
 */
function disposeBufferGeometry(geometry, seen) {
  if (!geometry || seen.has(geometry)) return
  seen.add(geometry)
  const attrs = geometry.attributes ?? {}
  Object.keys(attrs).forEach((key) => {
    const extra = attrs[key]?.potree
    if (extra) extra.preciseBuffer = null
  })
  geometry.dispose?.()
}

/**
 * 收集八叉树上的全部 geometry 节点。
 *
 * @param {object|null} root - 八叉树根节点
 * @returns {object[]} 节点列表
 */
function collectGeometryNodes(root) {
  const nodes = []
  const stack = root ? [root] : []
  const seen = new Set()
  while (stack.length) {
    const node = stack.pop()
    if (!node || seen.has(node)) continue
    seen.add(node)
    nodes.push(node)
    const children = node.children
    if (!children) continue
    const list = Array.isArray(children) ? children : Object.values(children)
    list.forEach((child) => {
      if (child) stack.push(child)
    })
  }
  return nodes
}

/**
 * 释放一个八叉树节点上的几何，并从全局 LRU 摘掉。
 *
 * @param {object} node - OctreeGeometryNode
 * @param {Set<object>} seen - 已经释放过的 geometry
 * @returns {void}
 */
function releaseGeometryNode(node, seen) {
  node.disposed = true
  disposeBufferGeometry(node.geometry, seen)
  node.geometry = null
  node.loaded = false
  node.loading = false
  node.oneTimeDisposeHandlers = []
  getPotree()?.lru?.remove?.(node)
}

/**
 * 释放材质及其独占贴图。
 *
 * @param {object|null} material - PointCloudMaterial
 * @returns {void}
 */
function disposePointCloudMaterial(material) {
  if (!material) return
  MATERIAL_TEXTURE_KEYS.forEach((key) => {
    material[key]?.dispose?.()
    material[key] = null
  })
  material.dispose?.()
}

/**
 * 释放场景图里 Points / 包围盒上的几何。
 *
 * @param {object} pc - PointCloudOctree
 * @param {Set<object>} seen - 已经释放过的 geometry
 * @returns {void}
 */
function disposeSceneGeometries(pc, seen) {
  pc.traverse?.((obj) => {
    disposeBufferGeometry(obj.geometry, seen)
    if (obj !== pc) obj.geometry = null
  })
  const boxes = pc.boundingBoxNodes ?? []
  boxes.forEach((box) => {
    disposeBufferGeometry(box.geometry, seen)
    box.material?.dispose?.()
  })
}

/**
 * 断开点云上仍会把整棵八叉树留在内存里的引用。
 *
 * @param {object} pc - PointCloudOctree
 * @returns {void}
 */
function clearPointCloudRefs(pc) {
  getPotree()?._pointcloudTransformVersion?.delete?.(pc)
  pc.visibleNodes = []
  pc.visibleGeometry = []
  pc.boundingBoxNodes = []
  pc.profileRequests = []
  pc.root = null
  if (pc.pcoGeometry) {
    pc.pcoGeometry.root = null
    pc.pcoGeometry.loader = null
  }
  if (pc.children?.length) pc.children.splice(0, pc.children.length)
}

/**
 * 销毁一朵点云的节点几何、材质和全局缓存项。
 *
 * @param {object|null} pc - 要销毁的 PointCloudOctree
 * @returns {void}
 */
export function releasePointCloud(pc) {
  if (!pc || pc.released) return
  pc.released = true
  if (pc.pcoGeometry) pc.pcoGeometry.disposed = true
  const seen = new Set()
  collectGeometryNodes(pc.pcoGeometry?.root).forEach((node) => {
    releaseGeometryNode(node, seen)
  })
  disposeSceneGeometries(pc, seen)
  disposePointCloudMaterial(pc.material)
  pc.material = null
  clearPointCloudRefs(pc)
}
