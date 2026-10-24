<script setup>
import panelMarkIcon from './icons/analysis-panel-mark.svg'
import { ANALYSIS_HEAD_DIVIDER } from './analysisChartTheme'

/**
 * 数据总览分析统计窗体。
 * 六个面板共用窗口、标题和字体，标题与内部内容由调用方填入。
 */
defineProps({
  title: { type: String, default: '' },
})

const panelDividerStyle = { '--asp-head-divider': ANALYSIS_HEAD_DIVIDER }
</script>

<template>
  <section class="analysis-panel" :style="panelDividerStyle">
    <header class="analysis-panel__head">
      <img class="analysis-panel__mark" :src="panelMarkIcon" alt="" />
      <h3 class="analysis-panel__title">{{ title }}</h3>
    </header>
    <div class="analysis-panel__body">
      <slot />
    </div>
  </section>
</template>

<style src="./analysis-metric.css"></style>

<style scoped>
.analysis-panel {
  --asp-font: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  box-sizing: border-box;
  container: analysis / inline-size;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 8px 16px 16px;
  gap: 12px;

  /* 6个统计分析面板颜色渐变+透明度 */
  background: linear-gradient(
    180deg,
    rgba(225, 239, 255, 0.85) 0%,
    rgba(159, 202, 253, 0.92) 100%
  );

  /* background: rgba(192, 221, 254, 0.89); */
  border: 1px solid rgba(70, 140, 230, 0.28);
  box-shadow:
    inset 0 1px 0 rgba(118, 184, 253, 0.4),
    0 12px 32px rgba(18, 70, 150, 0.16);
  backdrop-filter: blur(2.5px);
  -webkit-backdrop-filter: blur(2.5px);
  border-radius: 18px;
  color: #081422;
  font-family: var(--asp-font);
}

.analysis-panel__head {
  --accent-width: 40px;
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 4px 0 0;
  flex-shrink: 0;
}

.analysis-panel__head::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  z-index: 1;
  width: var(--accent-width);
  height: 2px;
  background: #0052D9;
}

.analysis-panel__head::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: var(--asp-head-divider);
}

.analysis-panel__mark {
  display: block;
  width: 33px;
  height: 31px;
  margin-left: calc((var(--accent-width) - 33px) / 2);
  flex-shrink: 0;
}

.analysis-panel__title {
  margin: 0;
  min-width: 0;
  color: #39434E;
  font-family: var(--asp-font);
  font-size: 16px;
  font-weight: 500;
  line-height: 22px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.analysis-panel__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  flex: 1;
  min-height: 0;
}
</style>
