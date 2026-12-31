import { Material, Mesh, SkinnedMesh, Texture, type Object3D } from 'three';

/**
 * 移除物件並釋放底下所有的幾何、材質與貼圖。
 * 與模型來源共用的部分也會釋放，之後再用到時 three.js 會重新上傳，不影響畫面。
 */
export function removeAndDispose(root: Object3D): void {
  root.removeFromParent();
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    if (child instanceof SkinnedMesh) child.skeleton.dispose();
    for (const material of [child.material].flat() as Material[]) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
      material.dispose();
    }
  });
}
