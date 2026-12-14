import { pino, type DestinationStream, type Logger } from 'pino';

export interface LoggerOptions {
  level: string;
  pretty?: boolean;
  destination?: DestinationStream;
}

interface SerializableRequest {
  method?: string;
  routeOptions?: { url?: string };
}

/**
 * Cria o logger da aplicação. Requisições são registradas pelo padrão da rota (`/public/bookings/:token/ics`),
 * nunca pela URL real, para o token de gerenciamento não parar nos logs.
 */
export function createLogger(options: LoggerOptions): Logger {
  const config = {
    level: options.level,
    serializers: {
      req: (request: SerializableRequest) => ({
        method: request.method,
        route: request.routeOptions?.url ?? 'unmatched',
      }),
    },
    ...(options.pretty ? { transport: { target: 'pino-pretty' } } : {}),
  };
  return options.destination ? pino(config, options.destination) : pino(config);
}
