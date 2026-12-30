#!/usr/bin/env node
// 写作助手插件签名工具（Node.js ≥ 18，无第三方依赖）。
//
// 用法：
//   node scripts/sign-plugin.mjs <插件目录> <keyId> <私钥种子hex(64位)> [文件...]
//   node scripts/sign-plugin.mjs <插件目录> <keyId> "" [文件...]   # 私钥改由环境变量 PLUGIN_SIGNING_KEY 提供
//   node scripts/sign-plugin.mjs --pubkey <私钥种子hex>           # 只输出对应公钥（写入 trusted_keys.json）
//
// 说明：
// - 私钥为 32 字节 Ed25519 种子（64 位十六进制）；公钥由种子推导，请妥善保管私钥、只公开公钥；
// - 未指定文件时默认签名 manifest.json / main.js / icon.svg（必须与实际打进 zip 的文件完全一致）；
// - 待签名载荷（UTF-8，按字节签名）：首行 `novelediter-plugin-signature-v1`，其后按相对路径升序排列每个文件，
//   每行 `相对路径\t文件内容 SHA-256 小写十六进制`（排除 signature.json 自身）——与宿主 src/plugin/signature.rs 一致；
// - 结果写入 `<插件目录>/signature.json`，并打印对应公钥。

import { createHash, createPrivateKey, createPublicKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DOMAIN = "novelediter-plugin-signature-v1";

function fail(message) {
  console.error("错误：" + message);
  process.exit(1);
}

function loadSeed(text) {
  const trimmed = String(text || "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(trimmed)) {
    fail("私钥种子应为 64 位十六进制（32 字节 Ed25519 seed）");
  }
  return Buffer.from(trimmed, "hex");
}

function privateKeyFromSeed(seed) {
  // Ed25519 PKCS#8 DER 固定前缀（302e020100300506032b657004220420）+ 32 字节种子。
  const prefix = Buffer.from("302e020100300506032b657004220420", "hex");
  return createPrivateKey({
    key: Buffer.concat([prefix, seed]),
    format: "der",
    type: "pkcs8",
  });
}

function publicKeyHex(privateKey) {
  const spki = createPublicKey(privateKey).export({ format: "der", type: "spki" });
  return spki.subarray(spki.length - 32).toString("hex");
}

const args = process.argv.slice(2);
if (args[0] === "--pubkey") {
  const key = privateKeyFromSeed(loadSeed(args[1]));
  console.log(publicKeyHex(key));
  process.exit(0);
}

const [dir, keyId, seedArg, ...files] = args;
if (!dir || !keyId) {
  fail(
    "用法：node scripts/sign-plugin.mjs <插件目录> <keyId> <私钥种子hex> [文件...]（或 --pubkey <种子hex>）"
  );
}
const seed = loadSeed(seedArg || process.env.PLUGIN_SIGNING_KEY);
const key = privateKeyFromSeed(seed);
const targetFiles = files.length > 0 ? files : ["manifest.json", "main.js", "icon.svg"];
const normalized = targetFiles
  .map((name) => name.replace(/\\/g, "/").replace(/^\.\//, ""))
  .filter((name) => name !== "signature.json")
  .sort();

const lines = [DOMAIN];
for (const name of normalized) {
  const data = readFileSync(join(dir, name));
  lines.push(name + "\t" + createHash("sha256").update(data).digest("hex"));
}
const payload = Buffer.from(lines.join("\n") + "\n", "utf8");
const signature = sign(null, payload, key).toString("hex");
const signatureFile = {
  version: 1,
  keyId: keyId.trim(),
  algorithm: "ed25519",
  signature,
};
writeFileSync(join(dir, "signature.json"), JSON.stringify(signatureFile, null, 2) + "\n");
console.log("已写入 signature.json（keyId=" + signatureFile.keyId + "）");
console.log("对应公钥（填入 plugins/trusted_keys.json 的 publicKey）：" + publicKeyHex(key));
