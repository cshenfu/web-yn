<template>
  <button
    class="collapse-btn"
    :class="{ 'is-collapsed': collapsed }"
    type="button"
    :aria-label="collapsed ? '展开' : '收起'"
    @click="$emit('toggle')"
  >
    <svg class="collapse-btn__icon" viewBox="0 0 6 12" width="6" height="12" aria-hidden="true">
      <path
        d="M5 1L1 6l4 5z"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        stroke-linejoin="round"
      />
    </svg>
  </button>
</template>

<script setup>
defineProps({
  collapsed: { type: Boolean, default: false },
})

defineEmits(['toggle'])
</script>

<style scoped>
.collapse-btn {
  position: absolute;
  right: -22px;
  top: 50%;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 60px;
  padding: 24px 8px;
  border: none;
  border-radius: 0 10px 10px 0;
  background: #F8F9FB;
  color: #333333;
  cursor: pointer;
  box-sizing: border-box;
  transform: translateY(-50%);
}
.collapse-btn__icon {
  display: block;
  flex: none;
  transition: transform 0.25s ease;
}
.collapse-btn.is-collapsed .collapse-btn__icon {
  transform: rotate(180deg);
}
</style>
