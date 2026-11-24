import type { Meeting } from "../types/meeting";

export const DEMO_MEETING: Meeting = {
    id: "demo",
    title: "Team catch-up",
    description: "A space to connect and catch up.",
    meetingCode: "DEMO-ROOM",
    hostName: "You",
    status: "ongoing",
    isInstant: true,
    scheduledStartTime: null,
    startedAt: new Date().toISOString(),
    endedAt: null,
    createdAt: new Date().toISOString(),
    settings: {
        waitingRoom: false,
        allowScreenShare: true,
        allowChat: true,
        muteOnEntry: false,
    },
};

export const DEFAULT_MEETING_PREFERENCES = {
    waitingRoom: false,
    allowScreenShare: true,
    allowChat: true,
    muteOnEntry: false,
};

export const STORAGE_KEYS = {
    HUDDLE_NAME: "huddle-name",
    HUDDLE_PREFERENCES_PREFIX: "huddle-preferences-",
} as const;
