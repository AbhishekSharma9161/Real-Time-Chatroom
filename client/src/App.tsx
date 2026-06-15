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
    // onJoinError — reset back to join screen with error message
    (msg) => {
      setJoinError(msg);
      setNickname(null);
      setHasJoined(false);
    },
    // onJoinSuccess — server confirmed via chat:history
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

  // Show join screen if: no nickname set, or joined but then disconnected
  const showJoinScreen = !nickname || !hasJoined;

  // Show spinner while: nickname submitted but server hasn't confirmed yet
  const isConnecting =
    !!nickname &&
    !hasJoined &&
    connectionStatus !== 'disconnected';

  if (showJoinScreen) {
    return (
      <JoinScreen
        onJoin={handleJoin}
        error={joinError}
        isConnecting={isConnecting}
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
