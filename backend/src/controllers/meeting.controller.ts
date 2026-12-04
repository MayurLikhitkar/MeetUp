import crypto from 'node:crypto';
import { type Request, type Response } from 'express';
import mongoose from 'mongoose';
import Meeting from '../models/meeting.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { DEFAULT_MEETING_DATA, HttpStatus } from '../utils/constants.js';
import { errorResponse, successResponse } from '../utils/responseHandler.js';
import type {
    CreateMeetingData,
    ListMeetingsQuery,
    MeetingCodeParam,
    UpdateMeetingSettingsData,
} from '../validations/meeting.validation.js';

// Generates a random 3-4-3 letter code (e.g., "kpx-mvrq-tln")
const generateMeetingCode = (): string => {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz';
    const randomChars = (length: number) =>
        Array.from(crypto.randomBytes(length))
            .map((byte) => alphabet[byte % alphabet.length])
            .join('');

    return `${randomChars(3)}-${randomChars(4)}-${randomChars(3)}`;
};

const createUniqueMeetingCode = async (): Promise<string> => {
    for (let attempt = 0; attempt < 5; attempt++) {
        const code = generateMeetingCode();
        const exists = await Meeting.exists({ meetingCode: code });
        if (!exists) return code;
    }
    throw new Error('Failed to generate a unique meeting code. Try again!');
};

// POST /api/meetings
export const createMeeting = asyncHandler(
    async (req: Request<{}, {}, CreateMeetingData>, res: Response) => {
        const userId = req.user!.userId;
        const { title, description, isInstant, scheduledStartTime, settings } = req.body;

        const meetingCode = await createUniqueMeetingCode();
        const hostObjectId = new mongoose.Types.ObjectId(userId);

        const meeting = await Meeting.create({
            title: title,
            description: description,
            meetingCode,
            hostId: hostObjectId,
            isInstant,
            status: isInstant ? 'ongoing' : 'scheduled',
            scheduledStartTime: scheduledStartTime ? new Date(scheduledStartTime) : null,
            startedAt: isInstant ? new Date() : null,
            participants: isInstant
                ? [{ user: hostObjectId, role: 'host', joinedAt: new Date() }]
                : [],
            ...(settings ? { settings } : {}),
        });

        return res.status(HttpStatus.CREATED).json(
            successResponse('Meeting created successfully', meeting)
        );
    }
);

// GET /api/meetings
export const getMyMeetings = asyncHandler(async (_req: Request, res: Response) => {
    const userId = _req.user!.userId;
    const { status } = (res.locals.query ?? {}) as ListMeetingsQuery;

    const filter: Record<string, unknown> = {
        $or: [{ hostId: userId }, { 'participants.user': userId }],
    };

    if (status) {
        filter.status = status;
    }

    const meetings = await Meeting.find(filter)
        .populate('hostId', 'name email avatar')
        .sort({ createdAt: -1 });

    return res.status(HttpStatus.OK).json(
        successResponse('Meetings fetched successfully', meetings)
    );
});

// GET /api/meetings/:meetingCode
export const getMeetingByCode = asyncHandler(async (_req: Request, res: Response) => {
    const { meetingCode } = res.locals.params as MeetingCodeParam;

    const meeting = await Meeting.findOne({ meetingCode })
        .populate('hostId', 'name email avatar')
        .populate('participants.user', 'name email avatar');

    if (!meeting) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    return res.status(HttpStatus.OK).json(
        successResponse('Meeting details fetched', meeting)
    );
});

// POST /api/meetings/:meetingCode/join
export const joinMeeting = asyncHandler(async (req: Request, res: Response) => {
    const { meetingCode } = res.locals.params as MeetingCodeParam;
    const userId = req.user!.userId;

    const meeting = await Meeting.findOne({ meetingCode });

    if (!meeting) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    if (meeting.status === 'ended' || meeting.status === 'cancelled') {
        return res.status(HttpStatus.BAD_REQUEST).json(
            errorResponse('Meeting unavailable', `This meeting has already ${meeting.status}`)
        );
    }

    const isHost = meeting.hostId.toString() === userId;

    // If a scheduled meeting is joined by the host, start it automatically
    if (meeting.status === 'scheduled') {
        if (!isHost) {
            return res.status(HttpStatus.FORBIDDEN).json(
                errorResponse('Meeting has not started', 'Waiting for the host to start the meeting')
            );
        }
        meeting.status = 'ongoing';
        meeting.startedAt = new Date();
    }

    const existingParticipant = meeting.participants.find(
        (p) => p.user.toString() === userId
    );

    if (existingParticipant) {
        existingParticipant.joinedAt = new Date();
        existingParticipant.leftAt = null;
    } else {
        meeting.participants.push({
            user: new mongoose.Types.ObjectId(userId),
            role: isHost ? 'host' : 'participant',
            joinedAt: new Date(),
            leftAt: null,
        });
    }

    await meeting.save();
    await meeting.populate([
        { path: 'hostId', select: 'name email avatar' },
        { path: 'participants.user', select: 'name email avatar' },
    ]);

    return res.status(HttpStatus.OK).json(
        successResponse('Joined meeting successfully', meeting)
    );
});

// POST /api/meetings/:meetingCode/leave
export const leaveMeeting = asyncHandler(async (req: Request, res: Response) => {
    const { meetingCode } = res.locals.params as MeetingCodeParam;
    const userId = req.user!.userId;

    const meeting = await Meeting.findOne({ meetingCode });

    if (!meeting) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    const participant = meeting.participants.find(
        (p) => p.user.toString() === userId && !p.leftAt
    );

    if (participant) {
        participant.leftAt = new Date();
        await meeting.save();
    }

    return res.status(HttpStatus.OK).json(
        successResponse('Left meeting successfully')
    );
});

// PATCH /api/meetings/:meetingCode/settings
export const updateMeetingSettings = asyncHandler(
    async (req: Request<{}, {}, UpdateMeetingSettingsData>, res: Response) => {
        const { meetingCode } = res.locals.params as MeetingCodeParam;
        const userId = req.user!.userId;
        const { title, description, settings } = req.body;

        const meeting = await Meeting.findOne({ meetingCode });

        if (!meeting) {
            return res.status(HttpStatus.NOT_FOUND).json(
                errorResponse('Meeting not found', 'No meeting exists with this code')
            );
        }

        if (meeting.hostId.toString() !== userId) {
            return res.status(HttpStatus.FORBIDDEN).json(
                errorResponse('Forbidden', 'Only the meeting host can update meeting settings')
            );
        }

        if (title !== undefined) meeting.title = title;
        if (description !== undefined) meeting.description = description;
        if (settings) {
            meeting.settings = {
                ...meeting.settings,
                ...settings,
            };
        }

        await meeting.save();

        return res.status(HttpStatus.OK).json(
            successResponse('Meeting settings updated', meeting)
        );
    }
);

// POST /api/meetings/:meetingCode/end
export const endMeeting = asyncHandler(async (req: Request, res: Response) => {
    const { meetingCode } = res.locals.params as MeetingCodeParam;
    const userId = req.user!.userId;

    const meeting = await Meeting.findOne({ meetingCode });

    if (!meeting) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    if (meeting.hostId.toString() !== userId) {
        return res.status(HttpStatus.FORBIDDEN).json(
            errorResponse('Forbidden', 'Only the meeting host can end the meeting')
        );
    }

    if (meeting.status === 'ended') {
        return res.status(HttpStatus.BAD_REQUEST).json(
            errorResponse('Meeting already ended', 'This meeting has already been ended')
        );
    }

    const now = new Date();
    meeting.status = 'ended';
    meeting.endedAt = now;
    meeting.participants.forEach((p) => {
        if (!p.leftAt) p.leftAt = now;
    });

    await meeting.save();

    return res.status(HttpStatus.OK).json(
        successResponse('Meeting ended successfully', meeting)
    );
});