<script setup>
import { onMounted, ref, onBeforeUnmount, shallowRef } from "vue";
import { useRouter } from "vue-router";
import { ArrowLeft } from "@element-plus/icons-vue";
// import * as Cesium from "cesium";
const Cesium = window.Cesium
// import CesiumTerrainProviderEdit from "@/utils/cesiumCtrl/flat/CesiumTerrainProviderEdit.js";

const router = useRouter();
// Cesium Ion Token（你自己的）
Cesium.Ion.defaultAccessToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI1MjM0ZmUyZC1kYzdhLTRjYzEtYWRmYS0zNjk4YWJmMWIyODkiLCJpZCI6Mzg5NTY5LCJpYXQiOjE3NzA4MDgxODJ9.emdKJ6Weabv1v7Uitqb3-Ge-nMVQLCkAH62gjFAikww";

onMounted(async () => {
  init();
});


const viewerRef = shallowRef(null);
let clickHandler = null;
let cameraMoveEndRemove = null;
// 风机数据
const windmillList = [
  {
    id: 1,
    name: "风机1号",
    code: "FJ-2025-0001",
    lng: 103.58841,
    lat: 23.60753,
    address: "云南大黑山1号风机",
    power: "2.5MW",
    status: "正常运行",
    manufacturer: "金风科技",
    createTime: "2025-01-01",
  },
  {
    id: 2,
    name: "风机2号",
    code: "FJ-2025-0002",
    lng: 103.59141,
    lat: 23.60953,
    address: "云南大黑山2号风机",
    power: "3.0MW",
    status: "正常运行",
    manufacturer: "金风科技",
    createTime: "2025-01-02",
  },
];

// 返回上一个页面
const handleBack = () => {
  if (window.history.state?.back) {
    router.back();
  } else {
    router.push("/projectManage");
  }
};
const printCameraView = () => {
  const camera = viewer.camera
  const cartographic = Cesium.Cartographic.fromCartesian(camera.position)

  const longitude = Cesium.Math.toDegrees(cartographic.longitude)
  const latitude = Cesium.Math.toDegrees(cartographic.latitude)
  const height = cartographic.height

  console.log('当前相机视角：', {
    longitude,
    latitude,
    height,
    heading: Cesium.Math.toDegrees(camera.heading),
    pitch: Cesium.Math.toDegrees(camera.pitch),
    roll: Cesium.Math.toDegrees(camera.roll),
  })
}
// ==============================================
// 初始化地图
// ==============================================
const init = async () => {
  const viewer = new Cesium.Viewer("cesiumContainer", {
    infoBox: true,
    timeline: false,
    animation: false,
    baseLayerPicker: false,
    sceneModePicker: false,
    homeButton: false,
    geocoder: false,
    fullscreenButton: false,
    navigationHelpButton: false,
    selectionIndicator: false,

    scene3DOnly: true,
    shouldAnimate: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,

    contextOptions: {
      webgl: {
        antialias: false
      }
    }
  });
  bindInfoBoxButtonEvent(viewer)

  viewerRef.value = viewer;
  window.viewer = viewer;

  viewer.cesiumWidget.creditContainer.style.display = "none";

  viewer.scene.globe.show = true;
  // viewer.scene.globe.baseColor = Cesium.Color.BLACK;
  viewer.scene.globe.depthTestAgainstTerrain = true;

  viewer.resolutionScale = 0.8;
  viewer.scene.fxaa = false;
  viewer.scene.highDynamicRange = false;
  viewer.shadows = false;

  if (viewer.scene.postProcessStages?.fxaa) {
    viewer.scene.postProcessStages.fxaa.enabled = false;
  }

  if (viewer.scene.shadowMap) {
    viewer.scene.shadowMap.enabled = false;
  }

  viewer.scene.sun.show = false;
  viewer.scene.moon.show = false;
  viewer.scene.skyBox.show = false;
  viewer.scene.skyAtmosphere.show = false;

  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      103.58868034902508,
      23.602723114671765,
      2382.314470736449
    ),
    orientation: {
      heading: Cesium.Math.toRadians(4.332964074534646),
      pitch: Cesium.Math.toRadians(-17.90244929106416),
      roll: Cesium.Math.toRadians(0.0011679285317023628)
    }
  });

  bindModelClickEvent(viewer);
  loadWindmillModels(viewer, windmillList);

  viewer.scene.requestRender();

  try {
    const terrainProvider = await Cesium.CesiumTerrainProvider.fromUrl(
      "http://172.16.12.155:9821/tiles/dem/"
    );

    viewer.terrainProvider = terrainProvider;
    viewer.scene.requestRender();
  } catch (error) {
    console.error("地形加载失败：", error);
  }
};






// ==============================================
// 极简稳版：直接贴地，不采样高度（推荐！）
// ==============================================
const loadWindmillModels = (viewer, dataList) => {
  let firstEntity = null;

  dataList.forEach((item) => {
    const { lng, lat, id } = item;

    const entity = viewer.entities.add({
      id: "windmill_" + id,
      name: "风机",
      position: Cesium.Cartesian3.fromDegrees(lng, lat, 0),
      model: {
        uri: "/models/fengche.gltf",
        scale: 20,
        // 👇 关键：自动贴地，不需要查询地形高度
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        runAnimations: false,
      },
      attr: item,
    });
    console.log(entity.model.runAnimations = true)
    if (!firstEntity) firstEntity = entity;
  });
};

// ==============================================
// 风机点击高亮 + 弹窗+按钮跳转
// ==============================================
let lastSelectedEntity = null;
const bindModelClickEvent = (viewer) => {
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

  handler.setInputAction((movement) => {
    const pick = viewer.scene.pick(movement.position);

    if (lastSelectedEntity) {
      lastSelectedEntity.model.color = Cesium.Color.WHITE;
      lastSelectedEntity.model.colorBlendAmount = 0.0;
      lastSelectedEntity = null;
    }

    if (Cesium.defined(pick) && pick.id) {
      const entity = pick.id;
      if (entity.model && entity.attr) {
        entity.model.color = Cesium.Color.fromCssColorString("#00bfff");
        entity.model.colorBlendAmount = 0.8;
        lastSelectedEntity = entity;

        const a = entity.attr;
        entity.description = `
          <div style="padding:10px;line-height:22px;font-size:14px;">
            <h3 style="margin:0 0 8px;color:#2f5299;">${a.name}</h3>
            <div><b>编号：</b>${a.code}</div>
            <div><b>位置：</b>${a.address}</div>
            <div><b>功率：</b>${a.power}</div>
            <div><b>状态：</b><span style="color:green">${a.status}</span></div>
            <div><b>厂家：</b>${a.manufacturer}</div>
            <button
                class="windmill-detail-btn"
                data-id="${a.id}"
                data-name="${a.name}"
                data-lng="${a.lng}"
                data-lat="${a.lat}"
                style="
                  margin-top:12px;
                  width:100%;
                  height:32px;
                  border:none;
                  border-radius:4px;
                  background:#1677ff;
                  color:#fff;
                  cursor:pointer;
                  font-size:14px;
                "
              >
                查看详情
              </button>
          </div>
        `;
        viewer.selectedEntity = entity;
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

const bindInfoBoxButtonEvent = (viewer) => {
  console.log(viewer)
  const iframe = viewer.infoBox.frame

  iframe.addEventListener('load', () => {
    const iframeDocument = iframe.contentDocument

    iframeDocument.addEventListener('click', (event) => {
      const btn = event.target?.closest?.('.windmill-detail-btn')

      if (!btn) return

      router.push({
        path: '/potree',
        query: {
          windmillId: btn.dataset.id,
          windmillName: btn.dataset.name,
          lng: btn.dataset.lng,
          lat: btn.dataset.lat
        }
      })
    })
  })
}

const unbindInfoBoxButtonEvent = () => {
  document.removeEventListener('click', handleInfoBoxButtonClick)
}

const handleInfoBoxButtonClick = (event) => {
  const target = event.target

  if (!target.classList.contains('windmill-detail-btn')) {
    console.log("进来了")
    return
  }

  router.push({
    path: '/potree',
    query: {
      windmillId: target.dataset.id,
      windmillName: target.dataset.name,
      lng: target.dataset.lng,
      lat: target.dataset.lat
    }
  })
}


onBeforeUnmount(() => {
  unbindInfoBoxButtonEvent()
  if (cameraMoveEndRemove) {
    cameraMoveEndRemove();
    cameraMoveEndRemove = null;
  }

  if (clickHandler) {
    clickHandler.destroy();
    clickHandler = null;
  }

  const viewer = viewerRef.value;

  if (viewer && !viewer.isDestroyed()) {
    viewer.entities.removeAll();
    viewer.destroy();
  }

  viewerRef.value = null;
  window.viewer = null;
});
</script>

<template>
  <el-container class="cesium-page">
    <el-main>
      <el-button
        class="back-btn"
        type="primary"
        plain
        @click="handleBack"
      >
        <el-icon>
          <ArrowLeft />
        </el-icon>
        <span class="back-text">返回项目管理</span>
      </el-button>

      <div id="cesiumContainer"></div>
    </el-main>
  </el-container>
</template>

<style scoped>
#cesiumContainer {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  right: 0;
}
.el-container { height: 100vh; }
.el-main { padding: 0 !important; position: relative; }
.back-btn {
  position: absolute;
  top: 20px;
  left: 20px;
  z-index: 999;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 22px;
  background: rgba(0, 0, 0, 0.42);
  color: #ffffff;
  cursor: pointer;
  overflow: hidden;
  /* display: flex;
  align-items: center;
  justify-content: flex-start; */
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  transition: width 0.25s ease, background 0.25s ease, opacity 0.25s ease;
}

.back-btn:hover {
  width: 136px;
  background: rgba(0, 0, 0, 0.7);
  padding: 0 10px 0 0;
}

.back-icon {
  width: 44px;
  min-width: 44px;
  font-size: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.back-text {
  opacity: 0;
  width: 0;
  white-space: nowrap;
  font-size: 14px;
  line-height: 44px;
  transform: translateX(-6px);
  transition: opacity 0.2s ease, transform 0.2s ease, width 0.2s ease;
}

.back-btn:hover .back-text {
  opacity: 1;
  width: 76px;
  transform: translateX(0);
}
</style>

<style>
.cesium-infoBox { width: 340px !important; }
.cesium-infoBox-title { background: #2f5299 !important; color: #fff !important; }
</style>