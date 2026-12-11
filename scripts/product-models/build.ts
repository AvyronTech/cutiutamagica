import {
  createCatalogProductMesh,
  type ProductMeshReference,
} from "../../src/components/music-box/product-mesh";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
export async function build(reference: ProductMeshReference) {
  const mesh = await createCatalogProductMesh(reference);
  const glb = await new GLTFExporter().parseAsync(mesh, {
    binary: true,
    onlyVisible: true,
    maxTextureSize: 1024,
  });
  const bytes = new Uint8Array(glb as ArrayBuffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  mesh.traverse((object) => {
    if ("geometry" in object) (object.geometry as { dispose(): void }).dispose();
  });
  return btoa(binary);
}
