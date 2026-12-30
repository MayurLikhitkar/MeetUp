import crypto from 'node:crypto';
import { type Request, type Response } from 'express';
import mongoose from 'mongoose';
import Meeting, { type IMeeting } from '../models/meeting.model.js';
import type { IMeetingSettings, MeetingStatus } from '../types/meeting.types.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpStatus } from '../utils/constants.js';
import { errorResponse, successResponse } from '../utils/responseHandler.js';
import {
    meetingCodeParamSchema,
    type CreateMeetingData,
    type JoinMeetingData,
    type LeaveMeetingData,
    type ListMeetingsQuery,
    type MeetingCodeParam,
    type UpdateMeetingData,
} from '../validations/meeting.validation.js';
import { isDuplicateKeyError } from '../utils/mongooseErrors.js';
import { markParticipantLeft } from '../services/meetingPresence.service.js';
import { getIO } from '../utils/socket.js';
import { closeRoom, invalidateRoomSettings } from '../sockets/meeting.gateway.js';
import { env } from '../config/env.config.js';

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
        const {
            title,
            description,
            isInstant,
            scheduledStartTime,
            guestParticipantsAllowed,
            settings,
        } = req.body;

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
                ? [{ user: hostObjectId, role: 'host' as const, joinedAt: now, leftAt: now }]
                : [],
            ...(guestParticipantsAllowed !== undefined ? { guestParticipantsAllowed } : {}),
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
export const getMeetingByCode = asyncHandler(async (req: Request, res: Response) => {
    const { meetingCode } = res.locals.params as MeetingCodeParam;
    const isAuthenticated = Boolean(req.user);

    const meeting = await Meeting.findOne({ meetingCode })
        .populate('hostId', 'name avatar')
        .populate('participants.user', 'name avatar');

    if (!meeting) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'No meeting exists with this code')
        );
    }

    if (!isAuthenticated && !meeting.guestParticipantsAllowed) {
        return res.status(HttpStatus.FORBIDDEN).json(
            errorResponse(
                'Guest participants are not allowed in this meeting',
                'Please log in to access this meeting'
            )
        );
    }

    return res.status(HttpStatus.OK).json(
        successResponse('Meeting details fetched', meeting)
    );
});

// POST /api/meetings/:meetingCode/join
export const joinMeeting = asyncHandler(
    async (req: Request<{}, {}, JoinMeetingData>, res: Response) => {
        const { meetingCode } = res.locals.params as MeetingCodeParam;
        const userId = req.user?.userId;
        const now = new Date();

        const existing = await Meeting.findOne({ meetingCode }).select(
            'status hostId guestParticipantsAllowed'
        );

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

        const isHost = Boolean(userId && existing.hostId.toString() === userId);

        if (!userId && !existing.guestParticipantsAllowed) {
            return res.status(HttpStatus.FORBIDDEN).json(
                errorResponse(
                    'Guest participants are not allowed in this meeting',
                    'Only signed-in users can join this meeting'
                )
            );
        }

        if (existing.status === 'scheduled' && !isHost) {
            return res.status(HttpStatus.FORBIDDEN).json(
                errorResponse('Meeting has not started', 'Waiting for the host to start the meeting')
            );
        }

        if (!userId) {
            const guestId = req.body?.guestId?.trim() || crypto.randomUUID();
            const guestName = req.body?.guestName?.trim() || 'Guest';

            let meeting = await Meeting.findOneAndUpdate(
                {
                    meetingCode,
                    status: 'ongoing',
                    guestParticipantsAllowed: true,
                    'participants.guestId': { $ne: guestId },
                },
                {
                    $push: {
                        participants: {
                            user: null,
                            guestId,
                            guestName,
                            role: 'guest' as const,
                            joinedAt: now,
                            leftAt: now
                        },
                    },
                },
                { new: true }
            );

            meeting ??= await Meeting.findOneAndUpdate(
                {
                    meetingCode,
                    status: 'ongoing',
                    guestParticipantsAllowed: true,
                    'participants.guestId': guestId,
                },
                {
                    $set: {
                        'participants.$[p].guestName': guestName,
                        'participants.$[p].joinedAt': now,
                        'participants.$[p].leftAt': now,
                    },
                },
                {
                    arrayFilters: [{ 'p.guestId': guestId }],
                    new: true,
                }
            );

            if (!meeting) {
                return res.status(HttpStatus.CONFLICT).json(
                    errorResponse('Meeting unavailable', 'Unable to join meeting in its current state')
                );
            }

            await meeting.populate([
                { path: 'hostId', select: 'name avatar' },
                { path: 'participants.user', select: 'name avatar' },
            ]);

            return res.status(HttpStatus.OK).json(
                successResponse('Joined meeting successfully', meeting, { guestId })
            );
        }

        const userObjectId = new mongoose.Types.ObjectId(userId);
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
                        leftAt: now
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
                    'participants.$[p].leftAt': now,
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
            { path: 'hostId', select: 'name avatar' },
            { path: 'participants.user', select: 'name avatar' },
        ]);

        return res.status(HttpStatus.OK).json(
            successResponse('Joined meeting successfully', meeting)
        );
    }
);

// POST /api/meetings/:meetingCode/leave
export const leaveMeeting = asyncHandler(
    async (req: Request<{}, {}, LeaveMeetingData>, res: Response) => {
        const { meetingCode } = res.locals.params as MeetingCodeParam;
        const userId = req.user?.userId;
        const guestId = req.body?.guestId?.trim();

        if (!(await Meeting.exists({ meetingCode }))) {
            return res.status(HttpStatus.NOT_FOUND).json(
                errorResponse('Meeting not found', 'No meeting exists with this code')
            );
        }

        await markParticipantLeft(meetingCode, {
            ...(userId ? { userId } : {}),
            ...(guestId ? { guestId } : {}),
        });

        return res.status(HttpStatus.OK).json(
            successResponse('Left meeting successfully')
        );
    }
);

// PATCH /api/meetings/:meetingCode/settings
export const updateMeetingSettings = asyncHandler(
    async (req: Request<{}, {}, UpdateMeetingData>, res: Response) => {
        const { meetingCode } = res.locals.params as MeetingCodeParam;
        const userId = req.user!.userId;

        const meeting = await Meeting.findOne({ meetingCode });

        if (!meeting) {
            return res.status(HttpStatus.NOT_FOUND).json(
                errorResponse('Meeting not found', 'No meeting exists with this code')
            );
        }

        // if (
        //     meeting.status === 'ended' ||
        //     meeting.status === 'cancelled'
        // ) {
        //     return res.status(HttpStatus.CONFLICT).json(
        //         errorResponse(
        //             'Meeting is no longer editable',
        //             'MEETING_NOT_EDITABLE'
        //         )
        //     );
        // }

        if (meeting.hostId.toString() !== userId) {
            return res.status(HttpStatus.FORBIDDEN).json(
                errorResponse('Forbidden', 'Only the meeting host can update meeting settings')
            );
        }

        const { title, description, scheduledStartTime, guestParticipantsAllowed, settings } = req.body;

        if (scheduledStartTime !== undefined) {
            if (meeting.status !== 'scheduled') {
                return res.status(HttpStatus.BAD_REQUEST).json(
                    errorResponse(
                        'Cannot reschedule an ongoing meeting',
                        'MEETING_ALREADY_STARTED'
                    )
                );
            }
            meeting.scheduledStartTime = new Date(scheduledStartTime);
        }

        if (title !== undefined) meeting.title = title;
        if (description !== undefined) meeting.description = description;
        if (guestParticipantsAllowed !== undefined) {
            meeting.guestParticipantsAllowed = guestParticipantsAllowed;
        }
        if (settings) {
            meeting.settings = {
                ...meeting.settings,
                ...settings,
            };
        }

        await meeting.save();

        invalidateRoomSettings(meetingCode);
        getIO().to(meetingCode).emit('settings-updated', {
            waitingRoom: meeting.settings.waitingRoom,
            allowScreenShare: meeting.settings.allowScreenShare,
            allowChat: meeting.settings.allowChat,
            muteOnEntry: meeting.settings.muteOnEntry,
        });

        await meeting.populate([
            { path: 'hostId', select: 'name avatar' },
            { path: 'participants.user', select: 'name avatar' },
        ]);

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

    const io = getIO();
    io.to(meetingCode).emit('meeting-ended');
    await closeRoom(io, meetingCode);

    return res.status(HttpStatus.OK).json(
        successResponse('Meeting ended successfully', meeting)
    );
});

interface IceServerEntry {
    urls: string | string[];
    username?: string;
    credential?: string;
}

// GET /api/meetings/ice-servers?meetingCode=xxx-xxxx-xxx
export const getIceServers = asyncHandler(async (req: Request, res: Response) => {
    const parsed = meetingCodeParamSchema.safeParse({
        meetingCode: req.query.meetingCode,
    });
    if (!parsed.success) {
        return res.status(HttpStatus.BAD_REQUEST).json(
            errorResponse('Invalid meeting code', 'INVALID_MEETING_CODE')
        );
    }

    const meeting = await Meeting.findOne({
        meetingCode: parsed.data.meetingCode,
        status: 'ongoing',
    })
        .select('guestParticipantsAllowed')
        .lean();

    if (!meeting) {
        return res.status(HttpStatus.NOT_FOUND).json(
            errorResponse('Meeting not found', 'MEETING_NOT_FOUND')
        );
    }

    if (!req.user && !meeting.guestParticipantsAllowed) {
        return res.status(HttpStatus.FORBIDDEN).json(
            errorResponse(
                'Guest participants are not allowed',
                'GUEST_NOT_ALLOWED'
            )
        );
    }

    const iceServers: IceServerEntry[] = [{ urls: 'stun:stun.l.google.com:19302' }];

    const turnUrls = (env.TURN_URLS ?? '')
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean);

    if (env.TURN_SECRET && turnUrls.length > 0) {
        const expiryUnix = Math.floor(Date.now() / 1000) + env.TURN_TTL_SECONDS;
        const identity = req.user?.userId ?? 'guest';
        const username = `${expiryUnix}:${identity}`;
        const credential = crypto
            .createHmac('sha1', env.TURN_SECRET)
            .update(username)
            .digest('base64');

        iceServers.push({
            urls: turnUrls,
            username,
            credential,
        });
    }

    return res.status(HttpStatus.OK).json(
        successResponse('ICE servers retrieved', {
            iceServers,
            ttlSeconds: env.TURN_TTL_SECONDS,
        })
    );
});
