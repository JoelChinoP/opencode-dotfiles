import { Rpc } from "@opencode/plugin/rpc";

const sessionID = { type: "string", minLength: 1, maxLength: 160 };
const label = { type: "string", maxLength: 160 };
export const status = Rpc.define({
  id: "architect",
  methods: {
    progress: {
      input: { type: "object", properties: { sessionID }, required: ["sessionID"], additionalProperties: false },
      output: { type: "object", properties: { label }, required: ["label"], additionalProperties: false },
    },
  },
  events: {
    changed: { schema: { type: "object", properties: { sessionID, label }, required: ["sessionID", "label"], additionalProperties: false } },
  },
});
