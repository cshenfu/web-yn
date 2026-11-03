<script setup>
const messageConfig = {
  duration: 1500
}
</script>

<template>
  <el-config-provider :message="messageConfig">
    <router-view />
  </el-config-provider>
</template>



