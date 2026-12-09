/**
 * Authorized cloud video hosting.
 *
 * Commercial content must not be served from an arbitrary public URL. When
 * CLOUDINARY_* or MUX_* credentials are configured, admins can copy/upload
 * a verified file to the platform's own authorized host. The returned URLs
 * are stored on the movie record; playback still goes through the signed
 * proxy so paid access is enforced by the backend.
 */

const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const { assertPublicHttpUrl } = require("./discovery/http");

const CLOUDINARY_CLOUD = () => String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
const CLOUDINARY_KEY = () => String(process.env.CLOUDINARY_API_KEY || "").trim();
const CLOUDINARY_SECRET = () => String(process.env.CLOUDINARY_API_SECRET || "").trim();
const MUX_ID = () => String(process.env.MUX_TOKEN_ID || "").trim();
const MUX_SECRET = () => String(process.env.MUX_TOKEN_SECRET || "").trim();

function cloudinaryConfigured() {
  return Boolean(CLOUDINARY_CLOUD() && CLOUDINARY_KEY() && CLOUDINARY_SECRET());
}
function muxConfigured() {
  return Boolean(MUX_ID() && MUX_SECRET());
}

function configuredProvider() {
  const preferred = String(process.env.VIDEO_HOSTING_PROVIDER || "").trim().toLowerCase();
  if (preferred === "cloudinary" && cloudinaryConfigured()) return "cloudinary";
  if (preferred === "mux" && muxConfigured()) return "mux";
  if (cloudinaryConfigured()) return "cloudinary";
  if (muxConfigured()) return "mux";
  return "";
}

function getStatus() {
  const provider = configuredProvider();
  return {
    provider: provider || "none",
    configured: Boolean(provider),
    cloudinary: cloudinaryConfigured(),
    mux: muxConfigured(),
    notice: provider
      ? `Authorized cloud hosting is configured (${provider}). Uploaded commercial files are stored on your own account.`
      : "No authorized cloud video host is configured. Set CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET or MUX_TOKEN_ID/MUX_TOKEN_SECRET. Manual external URLs can still be attached and tested, but commercial hosting is recommended.",
  };
}

function cloudinarySignature(params, secret) {
  const toSign = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(`${toSign}${secret}`).digest("hex");
}

async function uploadRemoteToCloudinary(remoteUrl, { folder = "flixstream/originals", title = "" } = {}) {
  assertPublicHttpUrl(remoteUrl);
  const timestamp = Math.floor(Date.now() / 1000);
  const folderName = String(folder || "flixstream/originals");
  const context = title ? `caption=${String(title).slice(0, 120).replace(/[=|]/g, " ")}` : "";
  const signParams = { folder: folderName, timestamp };
  const signature = cloudinarySignature(signParams, CLOUDINARY_SECRET());

  const form = new FormData();
  form.append("file", remoteUrl);
  form.append("api_key", CLOUDINARY_KEY());
  form.append("timestamp", String(timestamp));
  form.append("folder", folderName);
  form.append("signature", signature);
  if (context) form.append("context", context);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD())}/video/upload`,
    { method: "POST", body: form }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Cloudinary upload failed (${res.status}).`);
  }
  return {
    provider: "cloudinary",
    playbackUrl: data.secure_url || data.url || "",
    hlsUrl: "",
    format: "mp4",
    publicId: data.public_id || "",
    hostedByUs: true,
  };
}

async function uploadFileToCloudinary(filePath, originalName, { folder = "flixstream/originals" } = {}) {
  const buffer = await fs.readFile(filePath);
  const timestamp = Math.floor(Date.now() / 1000);
  const folderName = String(folder || "flixstream/originals");
  const signParams = { folder: folderName, timestamp };
  const signature = cloudinarySignature(signParams, CLOUDINARY_SECRET());

  const form = new FormData();
  form.append("file", new Blob([buffer]), originalName || path.basename(filePath));
  form.append("api_key", CLOUDINARY_KEY());
  form.append("timestamp", String(timestamp));
  form.append("folder", folderName);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD())}/video/upload`,
    { method: "POST", body: form }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Cloudinary upload failed (${res.status}).`);
  }
  return {
    provider: "cloudinary",
    playbackUrl: data.secure_url || data.url || "",
    hlsUrl: "",
    format: "mp4",
    publicId: data.public_id || "",
    hostedByUs: true,
  };
}

async function createMuxAssetFromUrl(remoteUrl, { title = "" } = {}) {
  assertPublicHttpUrl(remoteUrl);
  const auth = Buffer.from(`${MUX_ID()}:${MUX_SECRET()}`).toString("base64");
  const res = await fetch("https://api.mux.com/video/v1/assets", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: remoteUrl,
      playback_policy: ["public"],
      mp4_support: "standard",
      passthrough: title ? String(title).slice(0, 200) : undefined,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `Mux asset creation failed (${res.status}).`);
  }
  const asset = data.data || {};
  const playbackId = asset.playback_ids && asset.playback_ids[0] && asset.playback_ids[0].id;
  if (!playbackId) throw new Error("Mux did not return a playback id.");
  return {
    provider: "mux",
    playbackUrl: `https://stream.mux.com/${playbackId}/high.mp4`,
    hlsUrl: `https://stream.mux.com/${playbackId}.m3u8`,
    format: "hls",
    assetId: asset.id || "",
    playbackId,
    status: asset.status || "preparing",
    hostedByUs: true,
  };
}

/**
 * Copy an external/verified video to the platform's authorized host.
 * Prefers Mux when configured (gives MP4 + HLS), otherwise Cloudinary.
 */
async function hostFromUrl(remoteUrl, options = {}) {
  const provider = configuredProvider();
  if (!provider) {
    const err = new Error(
      "No authorized cloud video host is configured. Set CLOUDINARY_* or MUX_* in server/.env, or attach an already-authorized URL."
    );
    err.statusCode = 503;
    throw err;
  }
  if (provider === "mux") return createMuxAssetFromUrl(remoteUrl, options);
  return uploadRemoteToCloudinary(remoteUrl, options);
}

async function hostFile(filePath, originalName, options = {}) {
  const provider = configuredProvider();
  if (!provider) {
    const err = new Error(
      "No authorized cloud video host is configured. Set CLOUDINARY_* or MUX_* in server/.env first."
    );
    err.statusCode = 503;
    throw err;
  }
  if (provider === "mux") {
    const err = new Error(
      "Mux file uploads are not supported by this endpoint. Configure Cloudinary for direct uploads, or paste a hosted URL and use “Host from URL”."
    );
    err.statusCode = 501;
    throw err;
  }
  return uploadFileToCloudinary(filePath, originalName, options);
}

module.exports = { getStatus, hostFromUrl, hostFile, configuredProvider };
