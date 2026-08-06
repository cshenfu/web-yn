// composables/useProjectGeoUpload.js
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { parseKmlKmz, parseFanXlsx, calcCenter, getRegionByLngLat } from '@/utils/geoParser'

export function useProjectGeoUpload() {
  const geo = reactive({
    polygons: [],          // 场区多边形
    fanPoints: [],         // 风机点
    center: null,          // [lng, lat]
    region: null,          // { provinceCode, cityCode, districtCode, ... }
  })

  // 场区范围：file-picked 时调用
  async function handleAreaPicked(file) {
    try {
      const { polygons, points } = await parseKmlKmz(file)
      geo.polygons = polygons
      await refreshCenterAndRegion(points, polygons)
    } catch (e) {
      ElMessage.error('场区数据解析失败：' + e.message)
    }
  }

  // 风机坐标：file-picked 时调用
  async function handleFanPicked(file) {
    try {
      const list = await parseFanXlsx(file)
      geo.fanPoints = list
      const points = list.map(p => [p.lng, p.lat])
      await refreshCenterAndRegion(points, geo.polygons)
    } catch (e) {
      ElMessage.error('风机坐标解析失败：' + e.message)
    }
  }

  async function refreshCenterAndRegion(points, polygons) {
    geo.center = calcCenter({ polygons, points })
    const [lng, lat] = geo.center
    geo.region = await getRegionByLngLat(lng, lat)
  }

  return { geo, handleAreaPicked, handleFanPicked }
}