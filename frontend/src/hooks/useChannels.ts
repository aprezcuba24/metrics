import {
  createChannel,
  deleteChannel,
  listChannels,
  updateChannel,
} from "../services/api/channels";
import type { Channel, ChannelInput } from "../types/channel";
import { type CrudService, useCrud } from "./useCrud";

const channelService: CrudService<Channel, ChannelInput> = {
  list: listChannels,
  create: createChannel,
  update: updateChannel,
  remove: deleteChannel,
};

export function useChannels() {
  return useCrud(channelService);
}
