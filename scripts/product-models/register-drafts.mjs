import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
const root = process.cwd();
const mode = process.argv.includes("--remote")
  ? "remote"
  : process.argv.includes("--local")
    ? "local"
    : "plan";
const refs = JSON.parse(await fs.readFile(".local-artifacts/product-models/manifest.json", "utf8"));
const packets = JSON.parse(
  await fs.readFile("output/product-packets/2026-12-11/manifest.json", "utf8"),
);
const q = (value) => (value == null ? "NULL" : "'" + String(value).replaceAll("'", "''") + "'");
const assets = [],
  statements = [];
const uploaded = [];
for (const packet of packets) {
  const ref = refs[packet.slug];
  if (!ref) throw Error("Missing product reference");
  const files = [
    {
      file: ref.asset.file,
      kind: "model",
      type: "model_3d",
      mime: "model/gltf-binary",
      title: "Model 3D 360 · " + packet.name,
    },
    ...packet.files
      .flatMap((file) => [file, file.replace(/\.docx$/, ".pdf")])
      .map((file) => ({
        file,
        kind: file.includes("-rights-") ? "rights" : "dossier",
        type: "document",
        mime: file.endsWith(".pdf")
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        title:
          (file.includes("-rights-")
            ? "Solicitare drepturi nesemnată · "
            : "Dosar revânzător/producător · ") + packet.name,
      })),
  ];
  let modelId = "";
  for (const item of files) {
    const bytes = await fs.readFile(item.file),
      sha = createHash("sha256").update(bytes).digest("hex"),
      ext = path.extname(item.file).slice(1);
    const id = `cm_draft_${packet.slug.replaceAll("-", "_")}_${item.kind}_${ext}_${sha.slice(0, 12)}`;
    const key = `products/${packet.productId}/${item.type === "model_3d" ? "360" : "documents"}/2026-12-11-r1/${id}.${ext}`;
    if (item.kind === "model") modelId = id;
    const tags = [
      "candidate",
      "2026-12-11-r1",
      ...(item.kind === "model"
        ? ref.unverifiedSurfaces.map((s) => "unverified:" + s)
        : ["unsigned", "not-evidence-of-license"]),
    ];
    const fields = {
      id,
      product_id: packet.productId,
      media_type: item.type,
      r2_key: key,
      mime_type: item.mime,
      title: item.title.slice(0, 120),
      original_filename: path.basename(item.file),
      file_size_bytes: bytes.length,
      file_format: ext,
      checksum_sha256: sha,
      usage_type: item.kind === "model" ? "360" : "product",
      tags_json: JSON.stringify(tags),
      public_access: 0,
      marketing_approved: 0,
      sync_to_avyron: 0,
      status: "draft",
      rights_status: "review_required",
      sort_order: 900,
    };
    statements.push(
      `INSERT INTO product_media(${Object.keys(fields).join(",")}) SELECT ${Object.values(fields).map(q).join(",")} WHERE EXISTS(SELECT 1 FROM products WHERE id=${q(packet.productId)} AND product_type='music_box') ON CONFLICT(id) DO NOTHING;`,
    );
    if (item.type === "document")
      statements.push(
        `INSERT INTO product_documents(id,product_id,media_id,document_type,document_number,review_status,notes) SELECT ${q("doc_" + id)},${q(packet.productId)},${q(id)},${q(item.kind === "rights" ? "rights" : "other")},${q(packet.sku + "-R1-" + item.kind)},'pending',${q("Ciornă nesemnată pentru acest produs. Nu este dovadă de origine, conformitate sau licență. De completat și semnat de partea competentă.")} WHERE EXISTS(SELECT 1 FROM product_media WHERE id=${q(id)}) ON CONFLICT(product_id,media_id) DO NOTHING;`,
      );
    statements.push(
      `INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,after_json,metadata_json) SELECT ${q("draft-register:" + id)},'Codex - solicitare administrator','product.draft.prepare','product_media',${q(id)},${q(JSON.stringify({ productId: packet.productId, mediaType: item.type, status: "draft", publicAccess: false, sha256: sha }))},${q(JSON.stringify({ revision: "2026-12-11-r1", unsigned: item.type === "document" }))} WHERE EXISTS(SELECT 1 FROM product_media WHERE id=${q(id)}) ON CONFLICT(id) DO NOTHING;`,
    );
    assets.push({
      ...item,
      id,
      key,
      sha256: sha,
      size: bytes.length,
      productId: packet.productId,
      slug: packet.slug,
    });
  }
  statements.push(
    `INSERT INTO product_360_config(product_id,enabled,spin_type,primary_media_id,cover_media_id,frame_count,status,version) SELECT ${q(packet.productId)},0,'glb_model',${q(modelId)},(SELECT id FROM product_media WHERE id=${q("editorial_" + packet.slug + "_0")}),0,'ready',1 WHERE NOT EXISTS(SELECT 1 FROM product_360_config WHERE product_id=${q(packet.productId)});`,
  );
}
await fs.mkdir(".local-artifacts/product-models", { recursive: true });
const sqlFile = ".local-artifacts/product-models/register-drafts.sql";
await fs.writeFile(sqlFile, statements.join("\n") + "\n");
await fs.writeFile(
  ".local-artifacts/product-models/draft-assets.json",
  JSON.stringify(assets, null, 2),
);
console.log(
  "Prepared",
  assets.length,
  "private draft assets;",
  assets.reduce((n, a) => n + a.size, 0),
  "bytes; mode",
  mode,
);
if (mode === "plan") process.exit(0);
const config =
  mode === "local"
    ? ["--config", ".local-artifacts/performance/wrangler.json"]
    : ["--env", "production"];
const location =
  mode === "local" ? ["--local", "--persist-to", path.join(root, ".wrangler/state")] : ["--remote"];
function run(args) {
  const result = spawnSync("npx", ["wrangler", ...args], { encoding: "utf8" });
  if (result.status !== 0) throw Error(result.stderr || result.stdout);
  return result.stdout;
}
for (const asset of assets) {
  run([
    "r2",
    "object",
    "put",
    `${mode === "remote" ? "cutiutamagica" : "cutiuta-magica-media-local"}/${asset.key}`,
    ...config,
    ...location,
    "--file",
    asset.file,
    "--content-type",
    asset.mime,
    "--cache-control",
    "private, no-store",
  ]);
  uploaded.push(asset.id);
  console.log("Stored", asset.slug, asset.kind, path.extname(asset.file));
}
run(["d1", "execute", "DB", ...config, ...location, "--file", sqlFile, "--json"]);
await fs.writeFile(
  `.local-artifacts/product-models/registered-${mode}.json`,
  JSON.stringify(
    { mode, count: assets.length, uploaded, registeredAt: new Date().toISOString() },
    null,
    2,
  ),
);
console.log(
  "Registered",
  assets.length,
  "private drafts. No public approvals or storefront activation.",
);
