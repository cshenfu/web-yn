<template>
  <div class="icard-header">
    <span class="icard-header__title-wrap">
      <span class="icard-header__caret" aria-hidden="true" />
      <span class="icard-header__title">{{ title }}</span>
    </span>
    <button class="icard-header__close" type="button" aria-label="关闭" @click="$emit('close')">
      <svg viewBox="0 0 16 16" width="16" height="16">
        <path
          d="M3.3 3.3l9.4 9.4M12.7 3.3l-9.4 9.4"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </div>
</template>

<script setup>
defineProps({
  title: { type: String, default: '' },
})

defineEmits(['close'])
</script>

<style scoped>
.icard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 18px;
  box-sizing: border-box;
  background: linear-gradient(
    90deg,
    rgba(22, 119, 255, 0.18) 0%,
    rgba(60, 160, 255, 0.08) 100%
  );
}
.icard-header__title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}
.icard-header__caret {
  width: 8px;
  height: 14px;
  flex-shrink: 0;
  background: linear-gradient(90deg, rgba(0, 85, 252, 0) 0%, #0055FC 100%);
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}
.icard-header__title {
  font-size: 16px;
  line-height: 22px;
  font-weight: 500;
  color: #00173A;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.icard-header__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  border: none;
  background: none;
  color: #00173A;
  cursor: pointer;
  flex-shrink: 0;
}
.icard-header__close svg { display: block; }
.icard-header__close:hover { color: #1677FF; }
</style>
