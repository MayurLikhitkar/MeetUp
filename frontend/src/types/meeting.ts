export const MEETING_STATUSES = ['scheduled', 'ongoing', 'ended', 'cancelled'] as const;
export type MeetingStatus = typeof MEETING_STATUSES[number];

export const PARTICIPANT_ROLES = ['host', 'participant', 'guest'] as const;
export type ParticipantRole = typeof PARTICIPANT_ROLES[number];

export interface PopulatedUserSummary {
    _id?: string;
    id?: string;
    name: string;
    email?: string;
    avatar?: string;
}

export interface Participant {
    user?: string | PopulatedUserSummary | null;
    guestId?: string | null;
    guestName?: string | null;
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
    _id: string;
    title: string;
    description?: string;
    meetingCode: string;
    hostId: string | PopulatedUserSummary;
    status: MeetingStatus;
    isInstant: boolean;
    scheduledStartTime?: Date | null;
    startedAt?: Date | null;
    endedAt?: Date | null;
    participants: Participant[];
    guestParticipantsAllowed: boolean;
    settings: MeetingSettings;
    createdAt: Date;
    updatedAt: Date;
}

export function getHostId(hostId: Meeting['hostId']): string | undefined {
    if (typeof hostId === 'string') return hostId;
    return hostId?._id;
}

export interface CreateMeetingPayload {
    title?: string;
    description?: string;
    isInstant: boolean;
    scheduledStartTime?: string | null;
    guestParticipantsAllowed?: boolean;
    settings?: Partial<MeetingSettings>;
}

export interface JoinMeetingPayload {
    guestName?: string;
    guestId?: string;
}

export interface JoinMeetingMeta {
    guestId?: string;
}

export interface ChatMessage {
    id: string;
    name: string;
    text: string;
    time: string;
    own?: boolean;
}
