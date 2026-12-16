import { createHash, randomBytes } from "node:crypto";

const png = Buffer.from("image/png").toString("base64");
const bundle = Buffer.from("application/x-cliphop-v1").toString("base64");
const limit = 20 * 1024 * 1024;
const signature = Buffer.from("89504e470d0a1a0a", "hex");
const end = Buffer.from("0000000049454e44ae426082", "hex");
const prefix = "\x1b]5522;";

// OpenTUI 0.9.13 drops OSC frames over 4096 bytes and can interpret their tails
// as keys. Filter our replies before parsing; never start a read without this hook.
function filterReplies(parser, id, receive) {
  if (typeof parser?.push !== "function") throw new Error("Unsupported terminal input parser.");
  const push = parser.push;
  const forward = text => push.call(parser, Buffer.from(text, "latin1"));
  let pending = "";
  let discarding = false;
  function filter(bytes) {
    if (!discarding && !pending && !bytes.includes(27)) return push.call(parser, bytes);
    pending += Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1");
    while (pending) {
      if (discarding) {
        const stop = pending.search(/\x07|\x1b\\/);
        if (stop < 0) {
          pending = pending.endsWith("\x1b") ? "\x1b" : "";
          return;
        }
        pending = pending.slice(stop + (pending[stop] === "\x07" ? 1 : 2));
        discarding = false;
        continue;
      }
      const start = pending.indexOf(prefix);
      if (start < 0) {
        const tail = pending.lastIndexOf("\x1b");
        const cut = tail >= 0 && prefix.startsWith(pending.slice(tail)) ? tail : pending.length;
        if (cut) forward(pending.slice(0, cut));
        pending = pending.slice(cut);
        return;
      }
      if (start) forward(pending.slice(0, start));
      pending = pending.slice(start);
      const stop = pending.search(/\x07|\x1b\\/);
      if (stop < 0 && pending.length <= 6144) return;
      const length = stop < 0 ? pending.length : stop + (pending[stop] === "\x07" ? 1 : 2);
      const raw = pending.slice(0, length);
      pending = pending.slice(length);
      // Focus reports can arrive in the middle of a fragmented SSH reply.
      const frame = raw.slice(prefix.length, stop < 0 ? undefined : stop).replace(/\x1b\[[IO]/g, event => {
        forward(event);
        return "";
      });
      const fields = frame.split(";", 1)[0].split(":");
      if (!fields.includes(`id=${id}`) || !fields.includes("type=read")) {
        forward(prefix + frame + (stop < 0 ? "" : raw.slice(stop)));
        continue;
      }
      if (stop < 0) {
        discarding = true;
        pending = raw.endsWith("\x1b") ? "\x1b" : "";
        receive("status=DATA");
        continue;
      }
      receive(frame);
      if (parser.push !== filter) {
        if (pending) forward(pending);
        return;
      }
    }
  }
  parser.push = filter;
  return () => {
    if (parser.push === filter) parser.push = push;
  };
}

function extension(bytes) {
  const magic = bytes.toString("latin1", 0, 12);
  if (magic.startsWith("%PDF-") && bytes.subarray(-1024).includes("%%EOF")) return "pdf";
  if (bytes.subarray(0, 8).equals(signature) && bytes.subarray(-12).equals(end)) return "png";
  if (magic.startsWith("\xff\xd8\xff")) return "jpg";
  if (magic.startsWith("GIF89a") || magic.startsWith("GIF87a")) return "gif";
  if (magic.startsWith("RIFF") && magic.endsWith("WEBP")) return "webp";
}

// prepare.py sends SHA-256 followed by length-prefixed files, never local paths.
export function unpack(bytes) {
  const payload = bytes.subarray(32);
  if (!payload.length || !createHash("sha256").update(payload).digest().equals(bytes.subarray(0, 32))) {
    throw new Error("Incomplete file transfer.");
  }
  const files = [];
  let total = 0;
  for (let pos = 0; pos < payload.length;) {
    if (pos + 4 > payload.length || files.length >= 32) throw new Error("Invalid file list.");
    const length = payload.readUInt32BE(pos);
    pos += 4;
    total += length;
    if (!length || total > limit || pos + length > payload.length) throw new Error("Invalid file size.");
    const data = payload.subarray(pos, pos + length);
    const ext = extension(data);
    if (!ext) throw new Error("Invalid or unsupported PDF or image.");
    files.push({ data, ext });
    pos += length;
  }
  return files;
}

export async function requestFiles(renderer, signal, prepared = false) {
  const mime = prepared ? bundle : png;
  const id = randomBytes(12).toString("hex");
  const request = `\x1b]5522;type=read${prepared ? ":loc=primary" : ""}:id=${id};${mime}\x1b\\`;
  const bytes = await new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let started = false;
    let failure;
    const restore = filterReplies(renderer.stdinParser, id, receive);
    const timeout = setTimeout(() => fail(failure ?? "Clipboard timed out. Check OSC 5522 support."), 30000);
    const cancel = () => fail("Paste cancelled.");
    signal.addEventListener("abort", cancel, { once: true });

    function finish() {
      clearTimeout(timeout);
      restore();
      signal.removeEventListener("abort", cancel);
    }
    function fail(message) {
      finish();
      reject(new Error(message));
    }
    function receive(sequence) {
      const [header, data = ""] = sequence.split(";");
      const fields = header.split(":");
      const status = fields.find(field => field.startsWith("status="))?.slice(7);
      timeout.refresh();
      if (failure) {
        if (status !== "DATA") fail(failure);
        return;
      }
      if (status === "EPERM") return fail("Clipboard access denied.");
      if (status === "OK" && !started) {
        started = true;
        return;
      }
      if (!started) return fail("Clipboard request failed.");
      if (status === "DATA") {
        // Drain the remaining frames even on errors, so no bytes reach the prompt.
        if (!fields.includes(`mime=${mime}`) || !data || data.length > 5464) {
          failure = "Invalid clipboard chunk.";
          return;
        }
        const chunk = Buffer.from(data, "base64");
        size += chunk.length;
        if (chunk.length > 4096 || chunk.toString("base64") !== data) failure = "Invalid clipboard data.";
        else if (size > limit + (prepared ? 160 : 0) || chunks.length >= 16384) failure = "Clipboard exceeds 20 MiB.";
        else chunks.push(chunk);
        return;
      }
      if (status !== "DONE") return fail("Unexpected clipboard response.");
      if (!size) return fail(prepared ? "File selection expired. Try again." : "Copy a PNG or use Ctrl+Alt+Shift+V for files.");
      finish();
      resolve(Buffer.concat(chunks, size));
    }
    try {
      renderer.stdout.write(request);
    } catch {
      fail("Could not request the clipboard.");
    }
  });
  if (prepared) return unpack(bytes);
  if (extension(bytes) !== "png") throw new Error("Invalid or incomplete PNG.");
  return [{ data: bytes, ext: "png" }];
}
