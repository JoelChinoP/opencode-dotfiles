const { Plugin, CodeBlock, Style, Ipc } = require("@opencode/plugin/gui");
const { createEffect, onCleanup } = require("solid-js");
const { Schema } = require("effect");
const { clipboard, ClipboardItem, dialog: saveDialog } = require("electron");
const { writeFile } = require("node:fs/promises");

const actions = Ipc.define({
  id: "image-preview",
  methods: {
    copy: { input: Schema.String },
    save: { input: Schema.Struct({ name: Schema.String, data: Schema.String }) },
  },
});

const css = `
.oc-png-gallery {display:flex; flex-wrap:wrap; gap:8px; margin:8px 0}
.oc-png-gallery button {cursor:zoom-in; border-radius:8px; overflow:hidden; max-width:100%}
.oc-png-gallery img {display:block; width:150px; height:108px; object-fit:contain}
.oc-png-gallery button:only-child img {width:auto; height:auto; max-width:100%; max-height:320px}
dialog.oc-png-viewer:modal {margin:auto; padding:12px; border:0; border-radius:12px;
  color:inherit; background:var(--background-base,#222); overscroll-behavior:contain}
dialog.oc-png-viewer::backdrop {background:#000b; overflow:hidden; overscroll-behavior:contain}
.oc-png-viewer header {display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px}
.oc-png-viewer span {margin-right:auto; overflow-wrap:anywhere}
.oc-png-viewer button {padding:5px 10px; border-radius:6px; cursor:pointer; color:inherit}
.oc-png-viewer button:hover {background:color-mix(in srgb,currentColor 12%,transparent)}
.oc-png-viewer img {display:block; margin:auto; max-height:76vh; max-width:88vw; object-fit:contain; cursor:zoom-in}
.oc-png-viewer img[data-zoom] {max-height:none; max-width:none; cursor:zoom-out}
`;

function button(label, run) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.onclick = run;
  return el;
}

function openViewer(dialog, images, current, api) {
  const bar = document.createElement("header");
  const title = document.createElement("span");
  title.setAttribute("aria-live", "polite");
  const full = new Image();
  full.onclick = () => full.toggleAttribute("data-zoom");
  const download = button("Download", () => run(download, image => api.save({ name: image.name, data: image.data })));
  const copy = button("Copy", () => run(copy, image => api.copy(image.data)));
  async function run(control, action) {
    const selected = current;
    try {
      await action(selected);
      if (selected === current && control === copy) copy.textContent = "Copied";
    } catch {
      if (selected === current) control.textContent = "Try again";
    }
  }
  function move(step) {
    const ready = images.filter(image => image.url);
    current = ready[(ready.indexOf(current) + step + ready.length) % ready.length];
    title.textContent = `${current.name} · ${ready.indexOf(current) + 1} / ${ready.length}`;
    full.removeAttribute("data-zoom");
    full.alt = current.name;
    full.src = current.url;
    download.textContent = "Download";
    copy.textContent = "Copy";
  }
  bar.append(title);
  if (images.length > 1) bar.append(button("Previous", () => move(-1)), button("Next", () => move(1)));
  bar.append(copy, download, button("Close", () => dialog.close()));
  dialog.onkeydown = event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  };
  dialog.replaceChildren(bar, full);
  move(0);
  dialog.showModal();
}

function gallery(props, api) {
  const paths = props.code.trim().split(/\r?\n/);
  if (paths.length > 32 || paths.some(path => !/^\/tmp\/opencode\/[\w-]{1,251}\.png$/.test(path))) return;
  const row = document.createElement("div");
  row.className = "oc-png-gallery";
  createEffect(() => {
    const session = props.session;
    const location = session?.location;
    row.textContent = props.code;
    if (!location) return;
    const rpc = session.server.client.rpc({ id: "image-preview", methods: { png: {} }, events: {} });
    const controller = new AbortController();
    const { signal } = controller;
    const dialog = document.createElement("dialog");
    dialog.className = "oc-png-viewer";
    dialog.setAttribute("aria-label", "Image preview");
    dialog.setAttribute("closedby", "any");
    const images = paths.map(path => ({ name: path.split("/").pop(), path }));
    row.replaceChildren();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        void load(entry.target, images[entry.target.dataset.index]);
      }
    });
    async function load(slot, image) {
      try {
        const read = () => rpc.png({ name: image.name }, { location, signal });
        const { data } = await read().catch(async error => {
          // A cold location can answer before its server plugins finish registration.
          if (error.type !== "rpc.unavailable") throw error;
          await new Promise(resolve => setTimeout(resolve, 500));
          if (!signal.aborted) return read();
          return {};
        });
        if (!data || signal.aborted || data.length > 11184812) return;
        image.data = data;
        image.url = `data:image/png;base64,${data}`;
        const thumb = new Image();
        thumb.alt = image.name;
        thumb.src = image.url;
        await thumb.decode();
        if (signal.aborted) return;
        const trigger = button("", () => openViewer(dialog, images, image, api));
        trigger.append(thumb);
        slot.replaceWith(trigger);
      } catch {
        image.url = undefined;
        // Keep the original path visible for unavailable servers or expired previews.
      }
    }
    for (const [index, image] of images.entries()) {
      const slot = document.createElement("span");
      slot.dataset.index = index;
      slot.textContent = image.path;
      row.append(slot);
      observer.observe(slot);
    }
    document.body.append(dialog);
    onCleanup(() => {
      controller.abort();
      observer.disconnect();
      dialog.remove();
    });
  });
  return row;
}

exports.default = Plugin.define({
  main(ctx) {
    ctx.provide(actions, {
      async copy(data) {
        const image = new Blob([png(data)], { type: "image/png" });
        await clipboard.write([new ClipboardItem({ "image/png": image })]);
      },
      async save({ name, data }) {
        if (!/^[\w-]+\.png$/.test(name)) throw new Error("Invalid name");
        const image = png(data);
        const result = await saveDialog.showSaveDialog({ defaultPath: name, filters: [{ name: "PNG", extensions: ["png"] }] });
        if (!result.canceled) await writeFile(result.filePath, image);
      },
    });
  },
  setup(ctx) {
    const api = ctx.main(actions);
    ctx.add(Style, css);
    ctx.add(CodeBlock, { languages: ["image-preview", "miniatura"], render: props => gallery(props, api) });
  },
});

function png(data) {
  if (data.length > 11184812 || !data.startsWith("iVBORw0KGgo")) throw new Error("Invalid PNG");
  return Buffer.from(data, "base64");
}
