import { ZodSchema, ZodError } from 'zod';
import { Socket } from 'socket.io';

export const validateSocketEvent = <T>(schema: ZodSchema<T>) => {
    return (socket: Socket, next: (err?: Error) => void) => {
        const originalOn = socket.on.bind(socket);

        socket.on = function (event: string, handler: (...args: unknown[]) => void) {
            return originalOn(event, async (...args: unknown[]) => {
                try {
                    const data = args[0];
                    const validated = schema.parse(data);
                    // Replace first arg with validated data
                    args[0] = validated;
                    await handler(...args);
                } catch (error) {
                    if (error instanceof ZodError) {
                        socket.emit('error', {
                            code: 'VALIDATION_ERROR',
                            message: 'Invalid message format',
                            details: error.issues,
                        });
                    } else {
                        socket.emit('error', {
                            code: 'INTERNAL_ERROR',
                            message: 'An error occurred',
                        });
                    }
                }
            });
        };

        next();
    };
};

// Usage in Socket.io setup:
// io.use(validateSocketEvent(joinRoomSchema));