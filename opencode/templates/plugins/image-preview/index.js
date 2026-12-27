import { preview } from "./rpc.js";
import { readPreview } from "./png.js";

export default {
  id: "image-preview",
  async setup(ctx) {
    await ctx.rpc.register(preview, {
      png: async ({ name }) => ({ data: await readPreview(name) }),
    });
  },
};
