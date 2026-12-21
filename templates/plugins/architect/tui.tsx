import { Plugin } from "@opencode/plugin/tui";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { status } from "./rpc.js";

function Progress(props) {
  const [label, setLabel] = createSignal("");
  createEffect(() => {
    const ctx = props.context;
    const sessionID = props.sessionID;
    const session = ctx.data.session.get(sessionID);
    setLabel("");
    if (session?.agent !== "arch") return;
    const rpc = ctx.client.rpc(status);
    let stale = false;
    const stop = rpc.events.on("changed", ({ data }) => {
      if (data.sessionID !== sessionID) return;
      stale = true;
      setLabel(data.label);
    });
    void rpc.progress({ sessionID }, { location: session.location })
      .then(value => { if (!stale) setLabel(value.label); }).catch(() => {});
    onCleanup(() => { stale = true; stop(); });
  });
  return <Show when={label()}><text flexShrink={0} wrapMode="none">{label()}</text></Show>;
}

export default Plugin.define({
  id: "architect",
  setup(context) {
    return context.ui.slot({
      append: "prompt.footer.status",
      render: props => <Progress context={context} sessionID={props.sessionID} />,
    });
  },
});
