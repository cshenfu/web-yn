const data = {
    // 测点数据集合（多条测点明细）
    "surveypoinData": [
        {
            // 测点名称
            "surveypoinName": "",
            // 测点状态（合格/不合格/待检测等）
            "surveypoinStatus": "",
            // 测点坐标
            "surveypoinPoints": [],
            // 实测宽度
            "surveypoinWidth": "",
            // 设计标准值（理论/目标值）
            "designValue": "",
            // 偏差值
            "deviationValue": "",
            // 展示颜色（前端标识状态颜色，如红/绿/黄）
            "color": ""
        }
    ],
    // 整体统计汇总信息
    "summary": {
        // 最大宽度
        "maxWidth": 10,
        // 最小宽度
        "minWidth": 2,
        // 合格数量
        "qualifiedNum": 10,
        // 不合格数量
        "unqualifiedNum": 10,
        // 平均值
        "average": 0,
        // 合格率（百分比字符串）
        "passRate": "50%",
        // 合格值
        "qualifiedValue": 6,
        // 测点总数量
        "surveypoinSum": 20
    }
}