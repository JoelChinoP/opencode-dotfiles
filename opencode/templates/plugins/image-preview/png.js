import { constants } from "node:fs";
import { open, readlink } from "node:fs/promises";

const limit = 8 * 1024 * 1024;
const signature = Buffer.from("89504e470d0a1a0a", "hex");

export async function readPreview(name) {
  if (!/^[\w-]+\.png$/.test(name) || name.length > 255) return "";
  let file;
  try {
    const path = `/tmp/opencode/${name}`;
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    if (process.platform === "linux" && await readlink(`/proc/self/fd/${file.fd}`) !== path) return "";
    const stat = await file.stat();
    if (!stat.isFile() || stat.uid !== process.getuid() || stat.size < 33 || stat.size > limit) return "";
    // Bound the read even if the file grows between stat and read.
    const bytes = Buffer.alloc(stat.size);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    if (bytesRead !== bytes.length || !bytes.subarray(0, 8).equals(signature)) return "";
    if (bytes.toString("latin1", 12, 16) !== "IHDR" || bytes.readUInt32BE(16) * bytes.readUInt32BE(20) > 40e6) return "";
    return bytes.toString("base64");
  } catch {
    return "";
  } finally {
    await file?.close();
  }
}
