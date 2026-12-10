import {
  createMessage,
  deleteMessage,
  listMessages,
  updateMessage,
} from "../services/api/messages";
import type { Message, MessageInput } from "../types/message";
import { type CrudService, useCrud } from "./useCrud";

const messageService: CrudService<Message, MessageInput> = {
  list: listMessages,
  create: createMessage,
  update: updateMessage,
  remove: deleteMessage,
};

export function useMessages() {
  return useCrud(messageService);
}
