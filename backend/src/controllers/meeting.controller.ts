import crypto from 'node:crypto';
import { type Request, type Response } from 'express';
import mongoose from 'mongoose';
import Meeting, { type IMeeting } from '../models/meeting.model.js';
import type { IMeetingSettings, MeetingStatus } from '../types/meeting.types.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse, successResponse } from '../utils/responseHandler.js';
import type {
    CreateMeetingData,
    ListMeetingsQuery,
    MeetingCodeParam,
    UpdateMeetingSettingsData,
} from '../validations/meeting.validation.js';

const isDuplicateKeyError = (error: unknown): boolean =>
    typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;

// Generates a random 3-4-3 letter code (e.g., "kpx-mvrq-tln")
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';
const randomChars = (length: number): string =>
    Array.from({ length }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''); // unbiased

const generateMeetingCode = (): string => `${randomChars(3)}-${randomChars(4)}-${randomChars(3)}`;

const MAX_CODE_ATTEMPTS = 5;


type NewMeetingInput = Omit<Partial<IMeeting>, 'settings'> & {
    settings?: Partial<IMeetingSettings>;
};

// Retries only when the unique index on meetingCode reports a collision
const createWithUniqueCode = async (
    build: (meetingCode: string) => NewMeetingInput,
    attemptsLeft = MAX_CODE_ATTEMPTS
): Promise<mongoose.HydratedDocument<IMeeting>> => {
    try {
        return await Meeting.create(build(generateMeetingCode()));
    } catch (error) {
        if (attemptsLeft > 1 && isDuplicateKeyError(error)) {
            return createWithUniqueCode(build, attemptsLeft - 1);
        }
        throw error;
    }
};

// POST /api/meetings
export const createMeeting = asyncHandler(
    async (req: Request<{}, {}, CreateMeetingData>, res: Response) => {
        const userId = req.user!.userId;
        const { title, description, isInstant, scheduledStartTime, settings } = req.body;

        const hostObjectId = new mongoose.Types.ObjectId(userId);
        const now = new Date();
        const status: MeetingStatus = isInstant ? 'ongoing' : 'scheduled';

        const meeting = await createWithUniqueCode((meetingCode) => ({
            title,
            description,
            meetingCode,
            hostId: hostObjectId,
            isInstant,
            status,
            scheduledStartTime: scheduledStartTime !== null ? new Date(scheduledStartTime) : null,
            startedAt: isInstant ? now : null,
            participants: isInstant
                ? [{ user: hostObjectId, role: 'host' as const, joinedAt: now, leftAt: null }]
                : [],
            ...(settings ? { settings } : {}),
        }));


        return res.status(HttpStatus.CREATED).json(
            successResponse('Meeting created successfully', meeting)
        );
    }
);

// GET /api/meetings
export const getMyMeetings = asyncHandler(async (_req: Request, res: Response) => {
    const userObjectId = new mongoose.Types.ObjectId(_req.user!.userId);
    const { status } = (res.locals.query ?? {}) as ListMeetingsQuery;

    const filter: Record<string, unknown> = {
        $or: [{ hostId: userObjectId }, { 'participants.user': userObjectId }],
    };

    if (status) {
        filter.status = status;
    }

    const meetings = await Meeting.find(filter)
        .populate('hostId', 'name avatar') // no email
        .sort({ createdAt: -1 })
        .limit(50);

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
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const now = new Date();

    const existing = await Meeting.findOne({ meetingCode }).select('status hostId');

    if (!existing) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    if (existing.status === 'ended' || existing.status === 'cancelled') {
        return res.status(HttpStatus.BAD_REQUEST).json(
            errorResponse('Meeting unavailable', `This meeting has already ${existing.status}`)
        );
    }

    const isHost = existing.hostId.toString() === userId;

    if (existing.status === 'scheduled' && !isHost) {
        return res.status(HttpStatus.FORBIDDEN).json(
            errorResponse('Meeting has not started', 'Waiting for the host to start the meeting')
        );
    }

    const allowedStatuses: MeetingStatus[] = isHost ? ['ongoing', 'scheduled'] : ['ongoing'];
    const hostStartUpdate: Partial<Pick<IMeeting, 'status' | 'startedAt'>> =
        isHost && existing.status === 'scheduled'
            ? { status: 'ongoing', startedAt: now }
            : {};

    let meeting = await Meeting.findOneAndUpdate(
        {
            meetingCode,
            status: { $in: allowedStatuses },
            'participants.user': { $ne: userObjectId },
        },
        {
            $push: {
                participants: {
                    user: userObjectId,
                    role: isHost ? 'host' : 'participant',
                    joinedAt: now,
                    leftAt: null,
                },
            },
            ...(Object.keys(hostStartUpdate).length > 0 ? { $set: hostStartUpdate } : {}),
        },
        { new: true }
    );

    meeting ??= await Meeting.findOneAndUpdate(
        {
            meetingCode,
            status: { $in: allowedStatuses },
            'participants.user': userObjectId,
        },
        {
            $set: {
                'participants.$[p].joinedAt': now,
                'participants.$[p].leftAt': null,
                ...hostStartUpdate,
            },
        },
        {
            arrayFilters: [{ 'p.user': userObjectId }],
            new: true,
        }
    );

    if (!meeting) {
        return res.status(HttpStatus.CONFLICT).json(
            errorResponse('Meeting unavailable', 'Unable to join meeting in its current state')
        );
    }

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

    const userObjectId = new mongoose.Types.ObjectId(req.user!.userId);
    const now = new Date();

    if (!(await Meeting.exists({ meetingCode }))) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    const left = await Meeting.updateOne(
        { meetingCode, participants: { $elemMatch: { user: userObjectId, leftAt: null } } },
        { $set: { 'participants.$.leftAt': now } }
    );

    if (left.modifiedCount === 1) {
        // Matches only if nobody is still inside at this exact moment
        await Meeting.updateOne(
            {
                meetingCode,
                status: 'ongoing',
                participants: { $not: { $elemMatch: { leftAt: null } } },
            },
            { $set: { status: 'ended', endedAt: now } }
        );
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
        p.leftAt ??= now;
    });

    await meeting.save();

    return res.status(HttpStatus.OK).json(
        successResponse('Meeting ended successfully', meeting)
    );
});