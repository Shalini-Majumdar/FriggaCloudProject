import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { socketUrl } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const RealtimeContext = createContext(null);

export function RealtimeProvider({ children }) {
  const { status, token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const socketRef = useRef(null);

  useEffect(() => {
    if (status !== 'authenticated' || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
        setSocket(null);
      }
      return undefined;
    }

    const newSocket = io(socketUrl, { auth: { token } });
    socketRef.current = newSocket;
    setSocket(newSocket);
    setConnectionStatus('connecting');

    newSocket.on('connect', () => setConnectionStatus('connected'));
    newSocket.on('disconnect', () => setConnectionStatus('disconnected'));
    newSocket.on('connect_error', () => setConnectionStatus('disconnected'));

    return () => {
      newSocket.disconnect();
      socketRef.current = null;
    };
  }, [status, token]);

  return (
    <RealtimeContext.Provider value={{ socket, connectionStatus }}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return context;
}
