import type { Evidence } from "./trace";

// The collector emits different operand names per event. The reference tests replay this file
// against the installed ABI and the Ignition deployment before it ships.
declare const snapshot: Evidence;
export default snapshot;
