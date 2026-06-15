import { useState, useCallback } from 'react';
import { JoinScreen } from './components/JoinScreen.tsx';
import { ChatRoom } from './components/ChatRoom.tsx';
import { useSocket } from './hooks/useSocket.ts';
import { socket } from './lib/socket.ts';

export default function App() {
  const [nickname, setNickname] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [hasJoined, setHasJoined] = useState(false);

  const { connectionStatus, userCount, joinChat, sendMessage } = useSocket(
    // onJoinError
    (msg) => {
      setJoinError(msg);
      setNickname(null);
      setHasJoined(false);
    },
    // onJoinSuccess — server confirmed join via chat:history
    () => {
      setHasJoined(true);
    },
  );

  function handleJoin(nick: string) {
    setJoinError(null);
    setNickname(nick);
    joinChat(nick);
  }

  const handleLeave = useCallback(() => {
    socket.disconnect();
    setNickname(null);
    setJoinError(null);
    setHasJoined(false);
  }, []);

  if (!nickname || !hasJoined) {
    return (
      <JoinScreen
        onJoin={handleJoin}
        error={joinError}
        isConnecting={!!nickname && !hasJoined && connectionStatus !== 'disconnected'}
      />
    );
  }

  return (
    <ChatRoom
      nickname={nickname}
      connectionStatus={connectionStatus}
      userCount={userCount}
      onSendMessage={sendMessage}
      onLeave={handleLeave}
    />
  );
}
