/**
 * Room naming — one Socket.io room per active queue session.
 * All staff boards and guest status views for the same session share one room.
 */
export function sessionRoom(sessionId: string): string {
  return `session:${sessionId}`;
}

export function parseSessionRoom(room: string): string | null {
  if (!room.startsWith("session:")) return null;
  return room.slice("session:".length);
}
