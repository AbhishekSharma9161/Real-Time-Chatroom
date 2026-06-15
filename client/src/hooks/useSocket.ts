import { useEffect, useRef, useState, useCallback } from 'react';
import { socket } from '../lib/socket.ts';
import type { ConnectionStatus } from '../types/index.ts';

interface UseSocketReturn {
  connectionStatus: ConnectionStatus;
  userCount: number;
  joinChat: (nickname: string) => void;
  sendMessage: (text: string) => void;
}

export function useSocket(
  onJoinError: (msg: string) => void,
  onJoinSuccess?: () => void,
): UseSocketReturn {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [userCount, setUserCount] = useState(0);

  const onJoinErrorRef = useRef(onJoinError);
  const onJoinSuccessRef = useRef(onJoinSuccess);
  useEffect(() => {
    onJoinErrorRef.current = onJoinError;
    onJoinSuccessRef.current = onJoinSuccess;
  });

  useEffect(() => {
    function onConnect() {
      setConnectionStatus('connected');
    }

    function onDisconnect() {
      setConnectionStatus('disconnected');
    }

    function onConnectError() {
      setConnectionStatus('reconnecting');
    }

    function onReconnecting() {
      setConnectionStatus('reconnecting');
    }

    function onReconnect() {
      setConnectionStatus('connected');
    }

    function onUserCount({ count }: { count: number }) {
      setUserCount(count);
    }

    // chat:history fires only after a successful join — use it as join confirmation
    function onHistory() {
      onJoinSuccessRef.current?.();
    }

    function onChatError({ code, message }: { code: string; message: string }) {
      if (code === 'NICKNAME_TAKEN' || code === 'NICKNAME_INVALID') {
        onJoinErrorRef.current(message);
      }
    }

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.io.on('reconnect_attempt', onReconnecting);
    socket.io.on('reconnect', onReconnect);
    socket.on('chat:user_count', onUserCount);
    socket.on('chat:history', onHistory);
    socket.on('chat:error', onChatError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.io.off('reconnect_attempt', onReconnecting);
      socket.io.off('reconnect', onReconnect);
      socket.off('chat:user_count', onUserCount);
      socket.off('chat:history', onHistory);
      socket.off('chat:error', onChatError);
    };
  }, []);

  const joinChat = useCallback((nickname: string) => {
    setConnectionStatus('connecting');
    if (!socket.connected) {
      socket.connect();
      socket.once('connect', () => {
        socket.emit('chat:join', { nickname });
      });
    } else {
      socket.emit('chat:join', { nickname });
    }
  }, []);

  const sendMessage = useCallback((text: string) => {
    if (socket.connected) {
      socket.emit('chat:message', { text });
    }
  }, []);

  return { connectionStatus, userCount, joinChat, sendMessage };
}
