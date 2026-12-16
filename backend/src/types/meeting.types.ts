import type { Types } from "mongoose";

export const MEETING_STATUSES = ['scheduled', 'ongoing', 'ended', 'cancelled'] as const;
export type MeetingStatus = typeof MEETING_STATUSES[number];

export const PARTICIPANT_ROLES = ['host', 'participant', 'guest'] as const;
export type ParticipantRole = typeof PARTICIPANT_ROLES[number];

export interface IParticipant {
    user?: Types.ObjectId | null;
    guestId?: string | null;
    guestName?: string | null;
    role: ParticipantRole;
    joinedAt: Date;
    leftAt?: Date | null;
}

export interface IMeetingSettings {
    waitingRoom: boolean;
    allowScreenShare: boolean;
    allowChat: boolean;
    muteOnEntry: boolean;
}