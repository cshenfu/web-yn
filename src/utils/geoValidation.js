import * as turf from '@turf/turf'

/**
 * 将 areaRangeParsedData 中所有多边形合并为一个 turf 多边形
 * 【优化版】兼容不规范数据（line/point 类型），按坐标点数量判断：
 * - 坐标点 <3 个 → 返回 null
 * - 坐标点 ≥3 个 → 按多边形处理
 * 支持自动闭合、多多边形取并集
 */
function buildUnionPolygon(areaRangeParsedData) {
  // 1. 取出所有图形（兼容 polygons、lines、points 等不规范数据）
  const allShapes = areaRangeParsedData?.features ?? []
  if (!allShapes.length) return null

  // 2. 过滤 + 转换：只保留 ≥3 个坐标点的图形，统一转成 turf 多边形
  const validTurfPolygons = allShapes.reduce((acc, shape) => {
    const coordinates = shape?.coordinates ?? []
    // 核心规则：坐标点数量不足3个 → 跳过，无法构成多边形
    if (coordinates.length < 3) return acc

    // 转换坐标格式 [lng, lat]，忽略 alt
    const ring = coordinates.map(c => [c.lng, c.lat])
    
    // 自动闭合多边形（首尾坐标必须一致）
    const firstPoint = ring[0]
    const lastPoint = ring[ring.length - 1]
    if (firstPoint[0] !== lastPoint[0] || firstPoint[1] !== lastPoint[1]) {
      ring.push([...firstPoint])
    }

    // 生成合法 turf 多边形并加入有效列表
    try {
      const turfPolygon = turf.polygon([ring])
      acc.push(turfPolygon)
    } catch (err) {
      // 格式异常直接跳过，避免报错
      console.warn('多边形格式异常，已跳过:', err)
    }
    return acc
  }, [])

  // 没有合法多边形 → 返回 null
  if (!validTurfPolygons.length) return null
  // 只有一个 → 直接返回
  if (validTurfPolygons.length === 1) return validTurfPolygons[0]

  // 3. 多个多边形 → 取并集
  return validTurfPolygons.reduce((acc, poly) => {
    return turf.union(acc, poly)
  })
}

/**
 * 验证风机点位是否都在场区范围内
 * @param {Object} areaRangeParsedData  - 场区解析数据
 * @param {Object} fanCoordinateParsedData - 风机坐标解析数据
 * @returns {{ valid: boolean, outsidePoints: string[], total: number }}
 */
export function validateFanPointsInArea(areaRangeParsedData, fanCoordinateParsedData) {
  const unionPolygon = buildUnionPolygon(areaRangeParsedData)
  if (!unionPolygon) {
    return { valid: false, outsidePoints: [], total: 0, error: '场区范围数据无效' }
  }

  const pointFeatures = (fanCoordinateParsedData?.features ?? []).filter(
    (f) => f.type === 'Point'
  )
  if (!pointFeatures.length) {
    return { valid: false, outsidePoints: [], total: 0, error: '风机坐标数据为空' }
  }

  const outsidePoints = []
  for (const feature of pointFeatures) {
    const { lng, lat } = feature.coordinates
    const pt = turf.point([lng, lat])
    if (!turf.booleanPointInPolygon(pt, unionPolygon)) {
      outsidePoints.push(feature.name || `(${lng.toFixed(5)}, ${lat.toFixed(5)})`)
    }
  }

  return {
    valid: outsidePoints.length === 0,
    outsidePoints,
    total: pointFeatures.length,
  }
}