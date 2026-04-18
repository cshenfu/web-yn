<script setup>
import { onMounted, ref } from "vue";
import * as Cesium from "cesium";
// import CesiumTerrainProviderEdit from "@/utils/cesiumCtrl/flat/CesiumTerrainProviderEdit.js";


// Cesium Ion Token（你自己的）
Cesium.Ion.defaultAccessToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI1MjM0ZmUyZC1kYzdhLTRjYzEtYWRmYS0zNjk4YWJmMWIyODkiLCJpZCI6Mzg5NTY5LCJpYXQiOjE3NzA4MDgxODJ9.emdKJ6Weabv1v7Uitqb3-Ge-nMVQLCkAH62gjFAikww";

onMounted(async () => {
  init();
});



// 风机数据
const windmillList = [
  {
    id: 1,
    name: "北京海淀风机",
    code: "FJ-2025-0001",
    lng: 103.58841,
    lat: 23.60753,
    address: "北京市海淀区中关村大街",
    power: "2.5MW",
    status: "正常运行",
    manufacturer: "金风科技",
    createTime: "2025-01-01",
  },
  {
    id: 2,
    name: "北京朝阳风机",
    code: "FJ-2025-0002",
    lng: 103.59141,
    lat: 23.60953,
    address: "北京市朝阳区建国路",
    power: "3.0MW",
    status: "正常运行",
    manufacturer: "金风科技",
    createTime: "2025-01-02",
  },
];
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
const init = async() => {
  const terrainProvider = await Cesium.CesiumTerrainProvider.fromUrl(
    "http://172.16.12.155:9821/tiles/dem/"
  )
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
    terrainProvider
  })
  viewer.cesiumWidget.creditContainer.style.display = "none"
  window.viewer = viewer

  viewer.scene.globe.show = true
  viewer.scene.globe.baseColor = Cesium.Color.BLACK
  viewer.scene.globe.depthTestAgainstTerrain = false
//   初始视角
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
        103.58868034902508,
        23.602723114671765,
        2382.314470736449
    ),
    orientation: {
        heading: Cesium.Math.toRadians(4.332964074534646),
        pitch: Cesium.Math.toRadians(-17.90244929106416),
        roll: Cesium.Math.toRadians(0.0011679285317023628),
    },
    duration: 2,
  })
  viewer.camera.moveEnd.addEventListener(() => {
    printCameraView()
  })
  bindModelClickEvent(viewer)
  loadWindmillModels(viewer, windmillList)
}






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
        runAnimations: true,
      },
      attr: item,
    });
    console.log(entity.model.runAnimations = true)
    if (!firstEntity) firstEntity = entity;
  });
};

// ==============================================
// 风机点击高亮 + 弹窗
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
          </div>
        `;
        viewer.selectedEntity = entity;
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};
</script>

<template>
  <el-container>
    <el-main>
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
</style>

<style>
.cesium-infoBox { width: 340px !important; }
.cesium-infoBox-title { background: #2f5299 !important; color: #fff !important; }
</style>