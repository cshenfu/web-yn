<template>
  <div class="overview-hero">
    <div class="overview-hero__space"></div>

    <section class="overview-hero__content">
      <div class="overview-hero__eyebrow">
        <span></span>
        NEW ENERGY · DIGITAL SUPERVISION
      </div>
      <h1>五环绿能 <em>「天梁平台」</em></h1>
      <p>
        聚焦新能源项目建设期的工程基建场景，通过 数智化监测系统实现施工过程数据化采集、异常识别与智能预警，构建标准化、可视化、可回溯的工程管理体系。
      </p>
      <div class="overview-hero__actions">
        <button
          type="button"
          class="overview-hero__secondary"
          @click="$emit('start')"
        >
          ▶&nbsp; 开始使用
        </button>
      </div>
      <div class="overview-hero__metrics">
        <span><b>24h</b> 实时监测</span>
        <span><b>AI</b> 智能预警</span>
        <span><b>360°</b> 全程追溯</span>
      </div>
    </section>
  </div>
</template>

<script setup>
defineEmits(['start'])
</script>

<style scoped>
.overview-hero {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: #f5f8ff;
  isolation: isolate;
}

.overview-hero__space {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    rgba(1, 5, 13, 0.72) 0%,
    rgba(1, 6, 16, 0.48) 52%,
    rgba(0, 3, 10, 0.16) 100%
  );
}

.overview-hero__content {
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 23% 36px 40px 48px;
}

.overview-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 10px;
  color: #4be1ff;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.09em;
}

.overview-hero__eyebrow span {
  width: 32px;
  height: 2px;
  background: #25dfff;
  box-shadow: 0 0 12px #1bbfff;
}

.overview-hero__content h1 {
  margin: 24px 0 20px;
  color: #fff;
  font-size: clamp(32px, 3.6vw, 54px);
  font-weight: 800;
  letter-spacing: -0.06em;
  line-height: 1.08;
  white-space: nowrap;
}

.overview-hero__content h1 em {
  color: #3d8cff;
  font-style: normal;
  text-shadow: 0 0 30px rgba(42, 128, 255, 0.45);
}

.overview-hero__content p {
  max-width: 440px;
  margin: 0;
  color: rgba(224, 235, 255, 0.72);
  font-size: 14px;
  line-height: 2;
}

.overview-hero__actions {
  display: flex;
  gap: 12px;
  margin-top: 27px;
}

.overview-hero__actions button {
  height: 38px;
  min-width: 82px;
  padding: 0 14px;
  border-radius: 7px;
  color: #fff;
  cursor: pointer;
  font-size: 13px;
}

.overview-hero__secondary {
  border: 1px solid rgba(190, 213, 255, 0.32);
  background: rgba(255, 255, 255, 0.08);
}

.overview-hero__metrics {
  display: flex;
  gap: 20px;
  margin-top: 29px;
  color: rgba(221, 233, 255, 0.6);
  font-size: 11px;
}

.overview-hero__metrics span {
  display: flex;
  align-items: baseline;
  gap: 5px;
}

.overview-hero__metrics b {
  color: #eaf3ff;
  font-size: 16px;
}
</style>
