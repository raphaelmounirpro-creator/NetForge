import { vlanCommands, vlanSettings, type PracticeProtocol } from "./protocol.js";

export const addressing: PracticeProtocol = { configure: () => ({ settings: [], commands: [] }) };

export const vlan: PracticeProtocol = {
  configure: ({ ipv4 }) => ({ settings: vlanSettings(ipv4), commands: vlanCommands(ipv4) }),
};
