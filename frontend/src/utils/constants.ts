import type { Meeting } from "../types/meeting";

export const DEMO_MEETING: Meeting = {
    _id: "demo",
    title: "Team catch-up",
    description: "A space to connect and catch up.",
    meetingCode: "DEMO-ROOM",
    hostId: "demo-host",
    status: "ongoing",
    isInstant: true,
    scheduledStartTime: null,
    startedAt: new Date(),
    endedAt: null,
    participants: [],
    guestParticipantsAllowed: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    settings: {
        waitingRoom: false,
        allowScreenShare: true,
        allowChat: true,
        muteOnEntry: false,
    },
};

export const DEFAULT_GUEST_PARTICIPANTS_ALLOWED = true;

export const DEFAULT_MEETING_SETUP = {
    waitingRoom: false,
    allowScreenShare: false,
    allowChat: true,
    muteOnEntry: true,
};

export const STORAGE_KEYS = {
    HUDDLE_NAME: "huddle-name",
    HUDDLE_PREFERENCES_PREFIX: "huddle-preferences-",
    HUDDLE_GUEST_ID_PREFIX: "huddle-guest-",
} as const;
