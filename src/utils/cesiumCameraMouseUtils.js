/**
 * 将 Cesium 相机鼠标操作改为：左键平移、右键旋转、滚轮缩放。
 * 默认右键是缩放，这里把旋转（tilt）绑到右键拖动，缩放只保留滚轮和捏合。
 */

/**
 * 应用左键平移、右键旋转的相机操控。
 *
 * @param {object} viewer Cesium.Viewer 实例
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
export function applyLeftPanRightRotate(viewer, CesiumLib) {
  const controller = viewer?.scene?.screenSpaceCameraController
  if (!controller || !CesiumLib?.CameraEventType) return

  const { CameraEventType, KeyboardEventModifier } = CesiumLib

  controller.translateEventTypes = CameraEventType.LEFT_DRAG
  controller.rotateEventTypes = CameraEventType.LEFT_DRAG
  controller.tiltEventTypes = [
    CameraEventType.RIGHT_DRAG,
    CameraEventType.MIDDLE_DRAG,
    CameraEventType.PINCH,
    {
      eventType: CameraEventType.LEFT_DRAG,
      modifier: KeyboardEventModifier.CTRL,
    },
  ]
  controller.zoomEventTypes = [
    CameraEventType.WHEEL,
    CameraEventType.PINCH,
  ]
}
