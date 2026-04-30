export interface Message {
  id: string;
  created_at: string;
  username: string;
  content: string;
}

export type CommandHandler = (args: string[]) => void;
