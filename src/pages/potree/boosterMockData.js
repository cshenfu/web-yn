/** 复用现有 rustfs 风机点云，保证进模块能出点云。 */
const FALLBACK_POTREE =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114'

/**
 * 组装升压站工序成果（第一期 mock）。
 *
 * @param {string|null|undefined} _entityValue - 当前实体
 * @param {string|null|undefined} _processCode - 当前工序
 * @returns {object} 可供 `_parseApiData` 解析的 mock 响应
 */
export function getBoosterProcessData(_entityValue, _processCode) {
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
