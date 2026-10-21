/** 复用现有 rustfs 风机点云，保证进模块能出点云。 */
const FALLBACK_POTREE =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114'

export const BOOSTER_STATION_ROAD_VALUE = 'station_road'

/**
 * 升压站实体列表（第一期 mock）。
 *
 * @returns {Array<{label: string, value: string, kind: string}>} 建筑物 / 站内道路
 */
export function getBoosterEntityOptions() {
  return [
    { label: '附属用房', value: 'annex', kind: 'building' },
    { label: '站内道路', value: BOOSTER_STATION_ROAD_VALUE, kind: 'road' },
  ]
}

/**
 * 升压站工序列表。站内道路暂无真数据，仍给一项以便走空态。
 *
 * @param {string|null|undefined} entityValue - 当前实体
 * @returns {Array<{label: string, value: string}>} 工序选项
 */
export function getBoosterProcessOptions(entityValue) {
  if (entityValue === BOOSTER_STATION_ROAD_VALUE) {
    return [{ label: '土石方', value: 'earthwork' }]
  }
  return [{ label: '场地平整', value: 'site_leveling' }]
}

/**
 * 判断当前升压站实体是否为暂无数据的站内道路。
 *
 * @param {string|null|undefined} entityValue - 当前实体
 * @returns {boolean} 站内道路时为 true
 */
export function isBoosterStationRoad(entityValue) {
  return entityValue === BOOSTER_STATION_ROAD_VALUE
}

/**
 * 组装升压站工序成果。站内道路返回空列表，由页面出空态提示。
 *
 * @param {string|null|undefined} entityValue - 当前实体
 * @param {string|null|undefined} _processCode - 当前工序
 * @returns {object} 可供 `_parseApiData` 解析的 mock 响应
 */
export function getBoosterProcessData(entityValue, _processCode) {
  if (isBoosterStationRoad(entityValue)) {
    return { data: { processCurrentData: { callBackDTOList: [] } } }
  }
  return {
    data: {
      processCurrentData: {
        callBackDTOList: [[
          {
            code: 'potree',
            name: '点云',
            output_files: [FALLBACK_POTREE],
          },
          {
            code: 'building_area',
            name: '建筑面积',
            comparisonIndicators: {
              surveypointArea: 486.2,
              designValue: 480.0,
              deviationValue: 6.2,
              surveypointStatus: '合格',
            },
            geometry: [],
          },
          {
            code: 'earthwork_volume',
            name: '土石方',
            comparisonIndicators: {
              excavationScanValue: 210.0,
              excavationDesignValue: 206.0,
              backfillScanValue: 94.5,
              backfillDesignValue: 92.0,
            },
            volumeSummary: { cut: 210.0, fill: 94.5 },
            geometry: [],
          },
          {
            code: 'thickness',
            name: '垫层厚度',
            comparisonIndicators: {
              totalSamples: 0,
              qualifiedSamples: 0,
              unqualifiedSamples: 0,
              qualificationRate: 0,
            },
            geometry: [],
          },
          {
            code: 'struct_dim',
            name: '基础尺寸',
            comparisonIndicators: null,
            geometry: [],
          },
        ]],
      },
    },
  }
}
