import { contract as quota } from "../account-quota/rpc.js";
import { status } from "./rpc.js";
import { setup } from "./server.js";

export default { id: "architect", setup: ctx => setup(ctx, quota, status) };
