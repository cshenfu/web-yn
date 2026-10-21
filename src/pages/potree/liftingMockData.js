/** 复用现有 rustfs 风机点云，保证进模块能出点云。 */
const FALLBACK_POTREE =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114'

/**
 * 吊装平台实体列表（第一期 mock）。
 *
 * @returns {Array<{label: string, value: string}>} 平台编号
 */
export function getLiftingEntityOptions() {
  return [{ label: 'P020', value: 'P020' }]
}

/**
 * 吊装平台工序列表（第一期 mock）。
 *
 * @param {string|null|undefined} _entityValue - 当前平台编号
 * @returns {Array<{label: string, value: string}>} 工序选项
 */
export function getLiftingProcessOptions(_entityValue) {
  return [{ label: '土石方', value: 'earthwork' }]
}

/**
 * 组装吊装平台工序成果，结构与道路 getRoadData 的 callBackDTOList 一致。
 *
 * @param {string|null|undefined} _entityValue - 当前平台编号
 * @param {string|null|undefined} _processCode - 当前工序
 * @returns {object} 可供 `_parseApiData` 解析的 mock 响应
 */
export function getLiftingProcessData(_entityValue, _processCode) {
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
            code: 'earthwork_volume',
            name: '土石方',
            comparisonIndicators: {
              excavationScanValue: 126.4,
              excavationDesignValue: 120.0,
              backfillScanValue: 88.6,
              backfillDesignValue: 86.0,
            },
            volumeSummary: { cut: 126.4, fill: 88.6 },
            geometry: [],
          },
          {
            code: 'retaining_wall',
            name: '挡墙',
            comparisonIndicators: {
              surveypointLength: 42.8,
              designValue: 40.0,
              deviationValue: 2.8,
              surveypointStatus: '合格',
            },
            geometry: [],
          },
        ]],
      },
    },
  }
}
