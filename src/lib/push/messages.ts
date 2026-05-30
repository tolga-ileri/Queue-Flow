import type { PushNotificationKind } from "@/lib/push/types";

type MessageInput = {
  displayCode: string;
  branchName: string;
  waitingAhead?: number;
};

export function buildPushMessage(
  kind: PushNotificationKind,
  input: MessageInput,
): { title: string; body: string; tag: string } {
  switch (kind) {
    case "QUEUE_APPROACHING":
      return {
        title: "Almost your turn",
        body:
          input.waitingAhead === 0
            ? `You're next at ${input.branchName}! Ticket ${input.displayCode} — please stay nearby.`
            : `Only ${(input.waitingAhead ?? 0) + 1} customers ahead at ${input.branchName}. Ticket ${input.displayCode}.`,
        tag: `approaching-${input.displayCode}`,
      };
    case "TICKET_CALLED":
      return {
        title: "Your ticket is called",
        body: `${input.displayCode} — please proceed to the counter at ${input.branchName}.`,
        tag: `called-${input.displayCode}`,
      };
    case "QUEUE_PAUSED":
      return {
        title: "Queue paused",
        body: `The queue at ${input.branchName} is temporarily paused. Your spot (${input.displayCode}) is saved.`,
        tag: `paused-${input.displayCode}`,
      };
    case "QUEUE_RESUMED":
      return {
        title: "Queue resumed",
        body: `${input.branchName} is serving again. Ticket ${input.displayCode} — live updates are back.`,
        tag: `resumed-${input.displayCode}`,
      };
  }
}
