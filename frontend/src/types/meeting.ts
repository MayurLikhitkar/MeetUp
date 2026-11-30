
export const MEETING_STATUSES = ['scheduled', 'ongoing', 'ended', 'cancelled'] as const;
export type MeetingStatus = typeof MEETING_STATUSES[number];

export const PARTICIPANT_ROLES = ['host', 'participant'] as const;
export type ParticipantRole = typeof PARTICIPANT_ROLES[number];

export interface Participant {
    user: string;
    role: ParticipantRole;
    joinedAt: Date;
    leftAt?: Date | null;
}

export interface MeetingSettings {
    waitingRoom: boolean;
    allowScreenShare: boolean;
    allowChat: boolean;
    muteOnEntry: boolean;
}

export interface Meeting {
    id: string;
    title: string;
    description?: string;
    meetingCode: string;
    hostId: string;
    status: MeetingStatus;
    isInstant: boolean;
    scheduledStartTime?: Date | null;
    startedAt?: Date | null;
    endedAt?: Date | null;
    participants: Participant[];
    settings: MeetingSettings;
    createdAt: Date;
    updatedAt: Date;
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
