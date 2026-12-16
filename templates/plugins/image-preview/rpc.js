import { Rpc } from "@opencode/plugin/rpc";

export const preview = Rpc.define({
  id: "image-preview",
  methods: {
    png: {
      input: {
        type: "object", additionalProperties: false, required: ["name"],
        properties: { name: { type: "string", minLength: 5, maxLength: 255 } },
      },
      output: {
        type: "object", additionalProperties: false, required: ["data"],
        properties: { data: { type: "string" } },
      },
    },
  },
  events: {},
});
