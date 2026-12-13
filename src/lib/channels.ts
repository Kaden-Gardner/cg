export const CHANNELS = [
  { id: "TRUCK", label: "Truck / App" },
  { id: "DOORDASH", label: "DoorDash" },
  { id: "UBER_EATS", label: "Uber Eats" },
  { id: "GRUBHUB", label: "Grubhub" },
  { id: "OTHER", label: "Other" },
] as const;

export type ChannelId = (typeof CHANNELS)[number]["id"];

export function channelLabel(id: string): string {
  return CHANNELS.find((channel) => channel.id === id)?.label ?? id;
}
