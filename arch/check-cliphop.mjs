import assert from "node:assert/strict";
import { requestImage } from "../templates/plugins/cliphop/clipboard.js";

const forwarded = [];
const push = bytes => forwarded.push(bytes);
const stdinParser = { push };
const abort = new AbortController();
let id;
const stdout = { write(request) { id = request.match(/:id=(\w+);aW1hZ2UvcG5n/)[1]; } };
const start = () => requestImage({ stdinParser, stdout }, abort.signal);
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
assert.deepEqual(await result, image);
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
const cancelled = start();
abort.abort();
await assert.rejects(cancelled, /cancelled/);
assert.equal(stdinParser.push, push);
await assert.rejects(requestImage({ stdout }, abort.signal), /Unsupported/);
const oversized = start();
send(frame("OK") + frame("DATA", ":mime=aW1hZ2UvcG5n;" + "A".repeat(7000)).slice(0, -2));
send("AAAA\x1b");
send("\\" + frame("DONE") + "next");
await assert.rejects(oversized, /Invalid/);
assert.equal(Buffer.concat(forwarded).toString(), "next");
