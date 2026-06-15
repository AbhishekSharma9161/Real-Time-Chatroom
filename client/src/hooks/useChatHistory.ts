import { useEffect, useState } from 'react';
import { socket } from '../lib/socket.ts';
import type { Message } from '../types/index.ts';

interface UseChatHistoryReturn {
  messages: Message[];
}

export function useChatHistory(): UseChatHistoryReturn {
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    function onHistory({ messages: history }: { messages: Message[] }) {
      // Set initial history — deduplicate by id just in case
      setMessages(history);
    }

    function onNewMessage(message: Message) {
      setMessages((prev) => {
        // Guard against duplicates (e.g., message arrived just as history was loading)
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
    }

    function onSystemMessage(message: Message) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });
    }

    socket.on('chat:history', onHistory);
    socket.on('chat:message', onNewMessage);
    socket.on('chat:system', onSystemMessage);

    return () => {
      socket.off('chat:history', onHistory);
      socket.off('chat:message', onNewMessage);
      socket.off('chat:system', onSystemMessage);
    };
  }, []);

  return { messages };
}
