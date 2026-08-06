// utils/geoParser.js
import JSZip from 'jszip'
import { kml as kmlToGeoJson } from '@tmcw/togeojson'
import * as XLSX from 'xlsx'
import * as turf from '@turf/turf'
async function readKmlText(file) {
  if (/\.kmz$/i.test(file.name)) {
    const zip = await JSZip.loadAsync(file)
    const kmlEntry = Object.values(zip.files).find(f => /\.kml$/i.test(f.name))
    if (!kmlEntry) throw new Error('KMZ 中未找到 KML 文件')
    return await kmlEntry.async('text')
  }
  return await file.text()
}

/**
 * 解析 kml/kmz，返回 GeoJSON + 扁平化点位
 * @returns {{ geojson, points: Array<[lng, lat]>, polygons: Array<Array<[lng,lat]>> }}
 */
export async function parseKmlKmz(file) {
  const text = await readKmlText(file)
  const dom = new DOMParser().parseFromString(text, 'text/xml')
  const geojson = kmlToGeoJson(dom)

  const points = []
  const polygons = []
  for (const feat of geojson.features) {
    const g = feat.geometry
    if (!g) continue
    if (g.type === 'Polygon') {
      polygons.push(g.coordinates[0])
      points.push(...g.coordinates[0])
    } else if (g.type === 'MultiPolygon') {
      g.coordinates.forEach(p => {
        polygons.push(p[0])
        points.push(...p[0])
      })
    } else if (g.type === 'Point') {
      points.push(g.coordinates)
    } else if (g.type === 'LineString') {
      points.push(...g.coordinates)
    }
  }
  return { geojson, points, polygons }
}


/**
 * 风机坐标 xlsx → [{ name, lng, lat }]
 * 模板列名约定：风机编号 / 经度 / 纬度（也兼容英文 name/lng/lat）
 */
 export async function parseFanXlsx(file) {
    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { type: 'array' })
    const sheet = wb.Sheets[wb.SheetNames[0]]
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })
    return rows.map((r, i) => {
      const lng = Number(r['经度'] ?? r.lng ?? r.longitude)
      const lat = Number(r['纬度'] ?? r.lat ?? r.latitude)
      if (Number.isNaN(lng) || Number.isNaN(lat)) {
        throw new Error(`第 ${i + 2} 行经纬度无效`)
      }
      return {
        name: String(r['风机编号'] ?? r.name ?? `WT-${i + 1}`),
        lng,
        lat,
      }
    })
  }


  /**
 * 算中心点。优先用多边形质心，否则用所有点的 centerOfMass
 * @param {{ polygons?: number[][][], points?: number[][] }} input
 * @returns {[lng, lat]}
 */
export function calcCenter({ polygons, points }) {
    if (polygons?.length) {
      const fc = turf.featureCollection(polygons.map(p => turf.polygon([p])))
      return turf.centerOfMass(fc).geometry.coordinates
    }
    if (points?.length) {
      const fc = turf.featureCollection(points.map(p => turf.point(p)))
      return turf.center(fc).geometry.coordinates
    }
    throw new Error('无可用点位')
  }