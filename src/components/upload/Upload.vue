<template>
  <div class="omni-uploader">
    <input
      ref="inputRef"
      type="file"
      :accept="accept"
      style="display: none"
      @change="onFileChange"
    />

    <div class="uploader-row">
      <el-button
        type="primary"
        plain
        :size="size"
        :loading="uploading"
        :icon="UploadFilled"
        :disabled="disabled"
        :title="disabled ? '请先上传场区范围文件' : ''"
        @click="triggerFileSelect"
      >
        {{ buttonText }}
      </el-button>

      <span v-if="uploadedName" class="uploaded-name">
        <el-icon style="color: #67c23a"><CircleCheckFilled /></el-icon>
        {{ uploadedName }}
        <el-icon class="remove-btn" @click="handleRemove"><Close /></el-icon>
      </span>
    </div>

    <div v-if="uploading && showProgress" class="upload-progress">
      <el-progress :percentage="uploadProgress" :stroke-width="6" />
    </div>

    <div v-if="hint" class="upload-hint">{{ hint }}</div>
    <div v-if="errorMsg" class="upload-error">{{ errorMsg }}</div>
  </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { ElMessage } from "element-plus";
import { UploadFilled, CircleCheckFilled, Close } from "@element-plus/icons-vue";
import {
  getObjectKeyByUserName,
  getObjectKeyByProjectId,
  uploadFile,
} from "@/api/modules/upload";

const props = defineProps({
  // 双向绑定的文件对象
  modelValue: {
    type: Object,
    default: null,
  },
  // 允许的文件类型，如 ".kml,.kmz" 或 ".xlsx"
  accept: {
    type: String,
    required: true,
  },
  // 业务类型，如 "AREA_RANGE", "FAN_COORDINATE"
  bizType: {
    type: String,
    default: "",
  },
  // 用户名，用于构建 objectKey
  userName: {
    type: String,
    default: "",
  },
  // 项目ID，如果有则使用项目维度的 objectKey
  projectId: {
    type: [Number, String],
    default: null,
  },
  // objectKey 的前缀
  namePrefix: {
    type: String,
    default: "upload",
  },
  // 按钮文字
  buttonText: {
    type: String,
    default: "点击上传",
  },
  // 按钮尺寸
  size: {
    type: String,
    default: "default",
  },
  // 提示文字
  hint: {
    type: String,
    default: "",
  },
  // 最大文件大小（MB）
  maxSizeMB: {
    type: Number,
    default: 100,
  },
  // 是否显示上传进度
  showProgress: {
    type: Boolean,
    default: false,
  },
  // 是否返回原始文件对象（不构建DTO，直接返回响应数据）
  returnRawResponse: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["update:modelValue", "success", "error", 'remove']);

// 计算实际使用的用户名
const effectiveUserName = computed(() => {
  return props.userName || sessionStorage.getItem("userName") || "anonymous";
});

// 已上传的文件名
const uploadedName = computed(() => {
  if (!props.modelValue) return "";
  // 兼容两种格式：DTO 对象或原始响应
  return props.modelValue.fileName || props.modelValue.name || "";
});

const inputRef = ref(null);
const uploading = ref(false);
const uploadProgress = ref(0);
const errorMsg = ref("");

/**
 * 触发文件选择
 */
 const triggerFileSelect = () => {
    if (props.disabled) return
    if (inputRef.value) {
      inputRef.value.click()
    }
  }

/**
 * 验证文件扩展名
 */
const validateExtension = (file) => {
  if (!props.accept) return true;

  const allowedExts = props.accept
    .split(",")
    .map((s) => s.trim().replace(/^\./, "").toLowerCase());

  const fileExt = file.name.split(".").pop().toLowerCase();
  const isValid = allowedExts.includes(fileExt);

  if (!isValid) {
    errorMsg.value = `文件格式不符合要求，仅支持 ${props.accept}`;
    ElMessage.warning(errorMsg.value);
  }

  return isValid;
};

/**
 * 验证文件大小
 */
const validateSize = (file) => {
  const maxSize = props.maxSizeMB * 1024 * 1024;
  const isValid = file.size <= maxSize;

  if (!isValid) {
    errorMsg.value = `文件不能超过 ${props.maxSizeMB}MB，当前文件 ${(file.size / 1024 / 1024).toFixed(2)}MB`;
    ElMessage.warning(errorMsg.value);
  }

  return isValid;
};

const getObjectKey = async (file) => {
  // 用完整文件名作为 prefix，如 'area_range_2024.kml'
  const prefix = file.name
  // 去掉扩展名，只保留文件名，如 '场区范围.kmz' → '场区范围'
  // const prefix = file.name.replace(/\.[^.]+$/, '')

  console.log("获取 objectKey，参数:", {
    namePrefix: prefix,
    projectId: props.projectId,
    userName: effectiveUserName.value,
  });

  let objectKey = "";

  if (props.projectId) {
    const res = await getObjectKeyByProjectId(prefix, props.projectId);
    objectKey = res?.data || res;
  } else {
    const res = await getObjectKeyByUserName(prefix, effectiveUserName.value);
    objectKey = res?.data || res;
  }

  if (!objectKey || typeof objectKey !== "string") {
    throw new Error(`获取 objectKey 失败: ${JSON.stringify(objectKey)}`);
  }

  console.log("获取 objectKey 成功:", objectKey);
  return objectKey;
};

/**
 * 执行文件上传
 */
const uploadFileToServer = async (objectKey, file) => {
  console.log("开始上传文件:", file.name, "大小:", (file.size / 1024).toFixed(2), "KB");

  if (props.showProgress) {
    // 模拟上传进度
    const interval = setInterval(() => {
      if (uploadProgress.value < 90) {
        uploadProgress.value += 10;
      }
    }, 200);
    
    try {
      const uploadRes = await uploadFile(objectKey, file);
      clearInterval(interval);
      uploadProgress.value = 100;
      return uploadRes;
    } catch (err) {
      clearInterval(interval);
      throw err;
    }
  } else {
    const uploadRes = await uploadFile(objectKey, file);
    return uploadRes;
  }
};

/**
 * 构建文件DTO（用于表单提交）
 */
const buildFileDto = (uploadRes, file, objectKey) => {
  const responseData = uploadRes?.data || uploadRes;
  const uploadResult = responseData;
  
  return {
    fileType: props.bizType,
    fileName: file.name,
    filePath: uploadResult?.key || objectKey,
    url: uploadResult?.url || "",
    size: uploadResult?.size || file.size,
    mimeType: uploadResult?.mimeType || file.type || "",
    objectKey: objectKey,
  };
};

/**
 * 文件选择变化处理
 */
const onFileChange = async (e) => {
  const file = e.target.files?.[0];
  console.log('原始 file 对象:', file);
  console.log('file 类型:', file instanceof File);
  console.log('file 构造函数:', file?.constructor?.name);
  // 清空 input，允许重复上传同一文件
  if (inputRef.value) {
    inputRef.value.value = "";
  }

  // 验证文件是否存在
  if (!file) {
    console.warn("未选择文件");
    return;
  }

  console.log("选择文件:", {
    name: file.name,
    size: `${(file.size / 1024).toFixed(2)} KB`,
    type: file.type,
  });

  // 清空之前的错误信息和进度
  errorMsg.value = "";
  uploadProgress.value = 0;

  // 验证文件格式
  if (!validateExtension(file)) {
    return;
  }

  // 验证文件大小
  if (!validateSize(file)) {
    return;
  }

  // 开始上传
  uploading.value = true;

  try {
    // 1. 获取 objectKey（传入 file，自动提取扩展名）
const objectKey = await getObjectKey(file);  // ← 加上 file 参数

    // 2. 上传文件
    const uploadRes = await uploadFileToServer(objectKey, file);

    // 3. 根据配置返回不同格式的数据
    let result;
    if (props.returnRawResponse) {
      // 返回原始响应 + 原始文件对象
      result = {
        response: uploadRes,
        file: file,
        objectKey: objectKey,
      };
    } else {
      // 返回标准 DTO
      result = buildFileDto(uploadRes, file, objectKey);
    }

    // 4. 更新 v-model
    emit("update:modelValue", result);
    emit("success", result, file, uploadRes);
    
    ElMessage.success(`文件 "${file.name}" 上传成功`);
    
    // 延迟重置进度条
    if (props.showProgress) {
      setTimeout(() => {
        uploadProgress.value = 0;
      }, 1000);
    }
  } catch (err) {
    console.error("上传失败:", err);
    
    errorMsg.value = err.message || "上传失败，请重试";
    ElMessage.error(errorMsg.value);
    emit("error", err, file);
    uploadProgress.value = 0;
  } finally {
    uploading.value = false;
  }
};

/**
 * 移除已上传的文件
 */
 const handleRemove = () => {
  emit('update:modelValue', null)
  emit('remove')              // ← 新增，父组件可监听此事件做额外清理
  errorMsg.value = ''
  uploadProgress.value = 0
  ElMessage.info('已移除文件')
}

// 暴露方法供父组件调用
defineExpose({
  triggerFileSelect,
  clearFile: handleRemove,
});
</script>

<style scoped>
.omni-uploader {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.uploader-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.uploaded-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #67c23a;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: #f0f9eb;
  padding: 4px 8px;
  border-radius: 4px;
  line-height: 1;
}

.uploaded-name .el-icon:first-child {
  flex-shrink: 0;
}

.remove-btn {
  cursor: pointer;
  color: #c0c4cc;
  flex-shrink: 0;
  margin-left: 4px;
  transition: color 0.2s;
}

.remove-btn:hover {
  color: #f56c6c;
}

.upload-progress {
  width: 100%;
  max-width: 300px;
}

.upload-hint {
  font-size: 12px;
  color: #909399;
  line-height: 1.5;
}

.upload-error {
  font-size: 12px;
  color: #f56c6c;
  line-height: 1.5;
}

@media (max-width: 768px) {
  .uploaded-name {
    max-width: 200px;
    font-size: 12px;
  }
}
</style>