import type { IMeeting } from "../models/meeting.model.js";

export enum HttpStatus {
    OK = 200,
    CREATED = 201,
    ACCEPTED = 202,
    NO_CONTENT = 204,

    BAD_REQUEST = 400,
    UNAUTHORIZED = 401,
    PAYMENT_REQUIRED = 402,
    FORBIDDEN = 403,
    NOT_FOUND = 404,
    REQUEST_TIMEOUT = 408,
    CONFLICT = 409,
    PAYLOAD_TOO_LARGE = 413,
    UNPROCESSABLE_ENTITY = 422,
    TOO_MANY_REQUESTS = 429,

    INTERNAL_SERVER_ERROR = 500,
    BAD_GATEWAY = 502,
    SERVICE_UNAVAILABLE = 503,
}

export const MAX_MEETING_PARTICIPANTS = 8 as const;

export const MAX_WAITING_ROOM_PARTICIPANTS = 50 as const;

export const DEFAULT_MEETING_DATA = {
    title: "Quick Catch-Up Call",
    description: 'Grab your coffee and hop in—no agenda set for this one.',
    status: "ongoing",
    isInstant: true,
    scheduledStartTime: null,
    startedAt: null,
    endedAt: null,
    settings: {
        allowChat: true,
        allowScreenShare: false,
        muteOnEntry: true,
        waitingRoom: false
    }
} as IMeeting;