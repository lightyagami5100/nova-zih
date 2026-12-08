import { Conversation } from '@/types/chat';
import { ConversationComponent } from './Conversation';

interface Props {
  conversations: Conversation[];
}

export const Conversations = ({ conversations }: Props) => {
  const unfoldered = conversations
    .filter((conversation) => !conversation.folderId)
    .slice()
    .reverse()
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));

  return (
    <div className="flex w-full flex-col gap-1">
      {unfoldered.map((conversation) => (
        <ConversationComponent key={conversation.id} conversation={conversation} />
      ))}
    </div>
  );
};
