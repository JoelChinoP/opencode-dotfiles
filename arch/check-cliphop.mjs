import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { requestFiles, unpack } from "../templates/plugins/cliphop/clipboard.js";

const forwarded = [];
const push = bytes => forwarded.push(bytes);
const stdinParser = { push };
const abort = new AbortController();
let id;
const stdout = { write(request) { id = request.match(/:id=(\w+);/)[1]; } };
const start = (prepared = false) => requestFiles({ stdinParser, stdout }, abort.signal, prepared);
const frame = (status, data = "") => `\x1b]5522;type=read:status=${status}:id=${id}${data}\x1b\\`;
const data = bytes => frame("DATA", `:mime=aW1hZ2UvcG5n;${bytes.toString("base64")}`);
const send = str => stdinParser.push(Buffer.from(str));

// Ghostty splits raw data at 4096 bytes, independently of SSH stream boundaries.
const image = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(4090),
  Buffer.from("0000000049454e44ae426082", "hex")]);
const result = start();
const unrelated = frame("EPERM").replace(id, "other");
send(unrelated);
const first = data(image.subarray(0, 4096));
const reply = "á" + frame("OK") + first.slice(0, 3000) + "\x1b[I" + first.slice(3000) +
  data(image.subarray(4096)) + frame("DONE") + "ok";
for (let i = 0; i < reply.length; i += 5) send(reply.slice(i, i + 5));
assert.deepEqual(await result, [{ data: image, ext: "png" }]);
assert.equal(Buffer.concat(forwarded).toString(), unrelated + "á\x1b[Iok");
assert.equal(stdinParser.push, push);
forwarded.length = 0;
for (const [reply, error] of [
  [() => frame("EPERM"), /denied/],
  [() => frame("OK") + frame("DONE"), /Copy a PNG/],
  [() => frame("OK") + data(image.subarray(0, 4096)) + frame("DONE"), /incomplete/],
  [() => frame("OK") + frame("DATA", ":mime=aW1hZ2UvcG5n;?") + data(image) + frame("DONE"), /Invalid/],
]) {
  const result = start();
  send(reply());
  await assert.rejects(result, error);
  assert.equal(stdinParser.push, push);
  assert.equal(forwarded.length, 0);
}
await assert.rejects(requestFiles({ stdout }, abort.signal), /Unsupported/);
const oversized = start();
send(frame("OK") + frame("DATA", ":mime=aW1hZ2UvcG5n;" + "A".repeat(7000)).slice(0, -2));
send("AAAA\x1b");
send("\\" + frame("DONE") + "next");
await assert.rejects(oversized, /Invalid/);
assert.equal(Buffer.concat(forwarded).toString(), "next");

const helper = fileURLToPath(new URL("../templates/plugins/cliphop/prepare.py", import.meta.url));
const batch = execFileSync("python", ["-I", "-c", `
import io, pathlib, runpy, sys, tempfile
prepare = runpy.run_path(sys.argv[1])["prepare"]
with tempfile.TemporaryDirectory() as root:
    pdf = pathlib.Path(root) / "a b.pdf"
    pdf.write_bytes(b"%PDF-1.4\\n%%EOF")
    link = pathlib.Path(root) / "link.pdf"
    link.symlink_to(pdf)
    for invalid in [link.as_uri(), "file://remote/data.pdf", "file:///etc/passwd", (pdf.as_uri()+"\\n")*33]:
        try: prepare(invalid, io.BytesIO())
        except (ValueError, OSError): continue
        raise AssertionError("unsafe selection accepted")
    stream = io.BytesIO()
    prepare("copy\\r\\n"+pdf.as_uri()+"\\r\\n"+pdf.as_uri(), stream)
    sys.stdout.buffer.write(stream.read())
`, helper]);
const files = start(true);
const mime = Buffer.from("application/x-cliphop-v1").toString("base64");
send(frame("OK") + frame("DATA", `:mime=${mime};${batch.toString("base64")}`) + frame("DONE"));
assert.deepEqual((await files).map(file => file.ext), ["pdf", "pdf"]);
batch[40] ^= 1;
assert.throws(() => unpack(batch), /Incomplete/);
const cancelled = start();
abort.abort();
await assert.rejects(cancelled, /cancelled/);
assert.equal(stdinParser.push, push);
