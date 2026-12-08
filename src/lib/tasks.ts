export interface GramTask {
  id: string;
  title: string;
  handle: string;
  url: string;
  kind: "channel" | "group" | "app";
}

export const TASKS: GramTask[] = [
  {
    id: "join-ceyo-community",
    title: "Join Ceyo Community",
    handle: "@ceyomini",
    url: "https://t.me/ceyomini",
    kind: "channel",
  },
  {
    id: "join-ceyo-app",
    title: "Join Ceyo App",
    handle: "@Ceyominibot",
    url: "https://t.me/Ceyominibot?startapp",
    kind: "app",
  },
  {
    id: "join-oraien-community",
    title: "Join Oraien community",
    handle: "@oraien",
    url: "https://t.me/oraien",
    kind: "channel",
  },
];
