import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Logger } from 'nestjs-pino';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  namespace: '/ws',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly logger: Logger,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth.token ||
        client.handshake.headers.authorization?.replace('Bearer ', '');
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
      }>(token, {
        secret: this.configService.get<string>('auth.accessSecret'),
      });

      client.data.user = payload;
      client.join(`user:${payload.sub}`);
    } catch (error) {
      this.logger.warn({ err: error }, 'Socket authentication failed');
      client.disconnect();
    }
  }

  @SubscribeMessage('subscribe.job')
  handleSubscribeJob(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { jobId: string },
  ) {
    client.join(`job:${payload.jobId}`);
    return { subscribed: `job:${payload.jobId}` };
  }

  @SubscribeMessage('subscribe.email-job')
  handleSubscribeEmailJob(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { emailJobId: string },
  ) {
    client.join(`emailJob:${payload.emailJobId}`);
    return { subscribed: `emailJob:${payload.emailJobId}` };
  }

  emit(scope: 'user' | 'job' | 'emailJob', scopeId: string, event: string, payload: unknown) {
    this.server.to(`${scope}:${scopeId}`).emit(event, payload);
  }
}
