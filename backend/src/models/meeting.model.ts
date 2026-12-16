import mongoose, { type Document, Schema, Types } from 'mongoose';
import { MEETING_STATUSES, PARTICIPANT_ROLES, type IMeetingSettings, type IParticipant, type MeetingStatus } from '../types/meeting.types.js';

export interface IMeeting extends Document {
    title: string;
    description?: string;
    meetingCode: string;
    hostId: Types.ObjectId;
    status: MeetingStatus;
    isInstant: boolean;
    scheduledStartTime?: Date | null;
    startedAt?: Date | null;
    endedAt?: Date | null;
    participants: IParticipant[];
    guestParticipantsAllowed: boolean;
    settings: IMeetingSettings;
    createdAt: Date;
    updatedAt: Date;
}

const participantSchema = new Schema<IParticipant>(
    {
        user: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: false,
            default: null,
        },
        guestId: {
            type: String,
            trim: true,
            default: null,
        },
        guestName: {
            type: String,
            trim: true,
            default: null,
        },
        role: {
            type: String,
            enum: PARTICIPANT_ROLES,
            default: 'participant',
        },
        joinedAt: {
            type: Date,
            default: Date.now,
        },
        leftAt: {
            type: Date,
            default: null,
        },
    },
    { _id: false }
);

const meetingSchema = new Schema<IMeeting>(
    {
        title: {
            type: String,
            default: "Quick Catch-Up Call",
            trim: true,
        },
        description: {
            type: String,
            trim: true,
            default: 'Grab your coffee and hop in—no agenda set for this one.',
        },
        meetingCode: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        hostId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        status: {
            type: String,
            enum: MEETING_STATUSES,
            default: 'ongoing',
        },
        isInstant: {
            type: Boolean,
            default: true,
        },
        scheduledStartTime: {
            type: Date,
            default: null,
        },
        startedAt: {
            type: Date,
            default: null,
        },
        endedAt: {
            type: Date,
            default: null,
        },
        participants: {
            type: [participantSchema],
            default: [],
        },
        guestParticipantsAllowed: {
            type: Boolean,
            default: true,
        },
        settings: {
            waitingRoom: { type: Boolean, default: false },
            allowScreenShare: { type: Boolean, default: false },
            allowChat: { type: Boolean, default: true },
            muteOnEntry: { type: Boolean, default: true },
        },
    },
    {
        timestamps: true,
    }
);

meetingSchema.index({ status: 1, createdAt: -1 });
meetingSchema.index({ 'participants.user': 1, createdAt: -1 });
meetingSchema.index({ hostId: 1, createdAt: -1 });

const Meeting = mongoose.model<IMeeting>('Meeting', meetingSchema);

export default Meeting;
