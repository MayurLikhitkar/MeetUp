export interface MeetingSettings {
    waitingRoom: boolean;
    allowScreenShare: boolean;
    allowChat: boolean;
    muteOnEntry: boolean;
}

export interface Meeting {
    id: string;
    title: string;
    description: string;
    meetingCode: string;
    hostName: string;
    status: string;
    isInstant: boolean;
    scheduledStartTime: string | null;
    startedAt: string | null;
    endedAt: string | null;
    createdAt: string;
    settings: MeetingSettings;
}

export interface CreateMeetingPayload {
    title: string;
    description: string;
    hostName: string;
    isInstant: boolean;
    scheduledStartTime: string | null;
    settings: MeetingSettings;
}

export interface ChatMessage {
    id: number;
    name: string;
    text: string;
    time: string;
    own?: boolean;
}
