import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(token: string) {
  if (!socket) {
    socket = io(import.meta.env.VITE_WS_URL ?? '/ws', {
      path: '/socket.io',
      auth: { token },
      transports: ['websocket'],
    });
  }

  if (
    typeof socket.auth === 'object' &&
    socket.auth !== null &&
    socket.auth.token !== token
  ) {
    socket.auth = { token };
    socket.connect();
  }

  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
