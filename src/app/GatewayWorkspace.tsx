import { GatewayPage } from "../pages/GatewayPage";
import type { SwitchboardModel } from "./useSwitchboardModel";

export function GatewayWorkspace({ model, active }: { model: SwitchboardModel; active: boolean }) {
  return <GatewayPage busy={model.busy} active={active} profiles={model.snapshot.relayProfiles} />;
}
