/**
 * 地理工具函数
 * 包含：多边形中心点计算、天地图逆地理编码
 */

 const TIANDITU_KEY = '73d12bf9ba3a754d082c3187012ae118' // 替换成你的 tk

 /**
  * 从 polygon 坐标数组计算 bbox 中心点
  * @param {Array<{lng: number, lat: number}>} coordinates
  * @returns {{ lng: number, lat: number }}
  */
 export function getPolygonCenter(coordinates) {
   if (!coordinates || coordinates.length === 0) {
     throw new Error('坐标数组为空')
   }
   const lngs = coordinates.map(c => c.lng)
   const lats = coordinates.map(c => c.lat)
   return {
     lng: (Math.min(...lngs) + Math.max(...lngs)) / 2,
     lat: (Math.min(...lats) + Math.max(...lats)) / 2,
   }
 }
 
 /**
  * 从解析后的 KML/KMZ 数据中提取第一个多边形的中心点
  * @param {Object} parsedData - parseKml / parseKmz 返回的数据
  * @returns {{ lng: number, lat: number } | null}
  */
 export function getCenterFromParsedData(parsedData) {
   const polygon = parsedData?.polygons?.[0] || parsedData?.features?.[0]
   if (!polygon?.coordinates?.length) return null
   return getPolygonCenter(polygon.coordinates)
 }
 
 /**
  * 天地图逆地理编码
  * 根据经纬度获取省市区名称及行政区划 code
  * @param {number} lng - 经度
  * @param {number} lat - 纬度
  * @returns {Promise<{
  *   province: string,
  *   city: string,
  *   district: string,
  *   provinceCode: string,
  *   cityCode: string,
  *   districtCode: string,
  * }>}
  */
 export async function getRegionByCoords(lng, lat) {
   const postStr = encodeURIComponent(JSON.stringify({ lon: lng, lat: lat, ver: 1 }))
   const url = `https://api.tianditu.gov.cn/geocoder?postStr=${postStr}&type=geocoder&tk=${TIANDITU_KEY}`
 
   const res = await fetch(url)
   if (!res.ok) throw new Error(`天地图请求失败: ${res.status}`)
 
   const data = await res.json()
   if (!data.result) throw new Error('逆地理编码返回数据异常')
 
   const addr = data.result.addressComponent
   const stripPrefix = (code) => code ? code.replace(/^156/, '') : ''
   return {
    province:     addr.province || '',
    city:         addr.city     || '',
    district:     addr.county   || '',
    provinceCode: stripPrefix(addr.province_code), // "156530000" → "530000"
    cityCode:     stripPrefix(addr.city_code),      // "156532500" → "532500"
    districtCode: stripPrefix(addr.county_code),    // "156532502" → "532502"
  }
 }
 
 /**
  * 一步到位：从解析后的 KML/KMZ 数据直接获取省市区
  * @param {Object} parsedData - parseKml / parseKmz 返回的数据
  * @returns {Promise<{
  *   province: string,
  *   city: string,
  *   district: string,
  *   provinceCode: string,
  *   cityCode: string,
  *   districtCode: string,
  *   longitude: number,
  *   latitude: number,
  * }>}
  */
 export async function getRegionFromParsedData(parsedData) {
   const center = getCenterFromParsedData(parsedData)
   if (!center) throw new Error('未能从文件中提取有效坐标')
 
   const region = await getRegionByCoords(center.lng, center.lat)
   return {
     ...region,
     longitude: center.lng,
     latitude:  center.lat,
   }
 }
 