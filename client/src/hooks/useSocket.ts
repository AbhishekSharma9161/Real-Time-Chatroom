import { useEffect, useRef, useState, useCallback } from 'react';
import { socket } from '../lib/socket.ts';
import type { ConnectionStatus } from '../types/index.ts';

interface UseSocketReturn {
  connectionStatus: ConnectionStatus;
  userCount: number;
  joinChat: (nickname: string) => void;
  sendMessage: (text: string) => void;
}

const JOIN_TIMEOUT_MS = 8000; // give up waiting for chat:history after 8s

export function useSocket(
  onJoinError: (msg: string) => void,
  onJoinSuccess?: () => void,
): UseSocketReturn {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('disconnected');
  const [userCount, setUserCount] = useState(0);

  const onJoinErrorRef = useRef(onJoinError);
  const onJoinSuccessRef = useRef(onJoinSuccess);
  const joinTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isJoiningRef = useRef(false); // true only between joinChat() and onHistory()

  useEffect(() => {
    onJoinErrorRef.current = onJoinError;
    onJoinSuccessRef.current = onJoinSuccess;
  });

  function clearJoinTimeout() {
    if (joinTimeoutRef.current) {
      clearTimeout(joinTimeoutRef.current);
      joinTimeoutRef.current = null;
    }
  }

  useEffect(() => {
    function onConnect() {
      setConnectionStatus('connected');
    }

    function onDisconnect() {
      setConnectionStatus('disconnected');
      clearJoinTimeout();
      // Only surface error if we were actively waiting for join confirmation
      if (isJoiningRef.current) {
        isJoiningRef.current = false;
        onJoinErrorRef.current('Connection lost. Please try again.');
      }
    }

    function onConnectError() {
      setConnectionStatus('reconnecting');
      clearJoinTimeout();
      if (isJoiningRef.current) {
        isJoiningRef.current = false;
        onJoinErrorRef.current('Could not connect to the server. Is the backend running?');
      }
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

    // chat:history fires only after a successful join — use as join confirmation
    function onHistory() {
      clearJoinTimeout();
      isJoiningRef.current = false;
      onJoinSuccessRef.current?.();
    }

    function onChatError({ code, message }: { code: string; message: string }) {
      clearJoinTimeout();
      isJoiningRef.current = false;
      if (
        code === 'NICKNAME_TAKEN' ||
        code === 'NICKNAME_INVALID' ||
        code === 'SERVER_ERROR'
      ) {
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
      clearJoinTimeout();
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.io.off('reconnect_attempt', onReconnecting);
      socket.io.off('reconnect', onReconnect);
      socket.off('chat:user_count', onUserCount);
      socket.off('chat:history', onHistory);
      socket.off('chat:error', onChatError);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const joinChat = useCallback((nickname: string) => {
    setConnectionStatus('connecting');
    clearJoinTimeout();
    isJoiningRef.current = true;

    joinTimeoutRef.current = setTimeout(() => {
      isJoiningRef.current = false;
      socket.disconnect();
      onJoinErrorRef.current(
        'Server did not respond in time. Make sure the backend is running.',
      );
    }, JOIN_TIMEOUT_MS);

    if (!socket.connected) {
      socket.connect();
      socket.once('connect', () => {
        socket.emit('chat:join', { nickname });
      });
    } else {
      socket.emit('chat:join', { nickname });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sendMessage = useCallback((text: string) => {
    if (socket.connected) {
      socket.emit('chat:message', { text });
    }
  }, []);

  return { connectionStatus, userCount, joinChat, sendMessage };
}
