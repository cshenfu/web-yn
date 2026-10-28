<template>
  <div class="overview-hero">
    <div class="overview-hero__space"></div>
    <div class="overview-hero__stars"></div>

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
          class="overview-hero__primary"
          @click="$emit('consult')"
        >
          业务咨询
        </button>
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
defineEmits(['consult', 'start'])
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

.overview-hero__space,
.overview-hero__stars {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.overview-hero__space {
  z-index: 0;
  background:
    linear-gradient(
      90deg,
      rgba(1, 5, 13, 0.98) 0%,
      rgba(1, 6, 16, 0.94) 52%,
      rgba(0, 3, 10, 0.92) 100%
    ),
    url('@/assets/img/home/taikong.jpeg') center / cover no-repeat,
    radial-gradient(circle at 62% 45%, #09245d 0, #020816 48%, #01040a 100%);
}

.overview-hero__stars {
  z-index: 1;
  opacity: 0.56;
  background-image:
    radial-gradient(
      circle at 12% 32%,
      rgba(153, 207, 255, 0.8) 0 1px,
      transparent 1.6px
    ),
    radial-gradient(
      circle at 28% 78%,
      rgba(255, 255, 255, 0.75) 0 1px,
      transparent 1.5px
    ),
    radial-gradient(
      circle at 39% 18%,
      rgba(78, 158, 255, 0.8) 0 1px,
      transparent 1.6px
    ),
    radial-gradient(
      circle at 76% 26%,
      rgba(255, 255, 255, 0.65) 0 1px,
      transparent 1.6px
    );
  background-size: 210px 190px, 230px 230px, 180px 210px, 250px 220px;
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

.overview-hero__primary {
  border: 0;
  background: linear-gradient(135deg, #0574ff, #114bd8);
  box-shadow: 0 0 22px rgba(19, 124, 255, 0.38);
  font-weight: 700;
}

.overview-hero__secondary {
  border: 1px solid rgba(190, 213, 255, 0.32);
  background: rgba(255, 255, 255, 0.08);
}

.overview-hero__metrics {
  display: flex;
  gap: 20px;
  margin-top: 29px;
  padding-top: 16px;
  border-top: 1px solid rgba(173, 204, 255, 0.13);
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
