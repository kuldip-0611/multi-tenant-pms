type RealtimeHandler = (room: string, event: string, payload: unknown) => void;

let handler: RealtimeHandler | null = null;

export const setRealtimeHandler = (next: RealtimeHandler): void => {
  handler = next;
};

export const publishToRoom = (room: string, event: string, payload: unknown): void => {
  handler?.(room, event, payload);
};
