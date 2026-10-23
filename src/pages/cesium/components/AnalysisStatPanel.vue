<script setup>
/**
 * 数据总览分析统计窗体。
 * 六个面板共用窗口、标题和字体，标题与内部内容由调用方填入。
 */
defineProps({
  title: { type: String, default: '' },
})
</script>

<template>
  <section class="analysis-panel">
    <header class="analysis-panel__head">
      <span class="analysis-panel__mark" aria-hidden="true">
        <i></i>
        <i></i>
        <i></i>
      </span>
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
  background: #FFFFFF;
  box-shadow: 40px 40px 100px rgba(10, 20, 57, 0.4);
  border-radius: 18px;
  color: #081422;
  font-family: var(--asp-font);
}

.analysis-panel__head {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 4px 0 10px;
  flex-shrink: 0;
}

.analysis-panel__head::before {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  z-index: 1;
  width: 40px;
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
  background: #E6E7E8;
}

.analysis-panel__mark {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.analysis-panel__mark i {
  display: block;
  width: 14px;
  height: 2px;
  border-radius: 1px;
  background: #1677FF;
  box-shadow: 0 0 7px rgba(185, 232, 255, 0.33);
}

.analysis-panel__mark i:nth-child(1) { opacity: 0.8; }
.analysis-panel__mark i:nth-child(2) { opacity: 0.6; }
.analysis-panel__mark i:nth-child(3) { opacity: 0.4; }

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
