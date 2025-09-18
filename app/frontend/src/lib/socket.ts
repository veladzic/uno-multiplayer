import { io, Socket } from 'socket.io-client';
import { SOCKET_BASE_URL } from '../config';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    socket = io(SOCKET_BASE_URL, {
      path: '/socket.io',
      transports: ['websocket']
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
};
