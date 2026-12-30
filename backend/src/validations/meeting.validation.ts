import z from 'zod';
import { MEETING_STATUSES } from '../types/meeting.types.js';

const meetingSettingsSchema = z
    .object({
        waitingRoom: z.boolean().optional(),
        allowScreenShare: z.boolean().optional(),
        allowChat: z.boolean().optional(),
        muteOnEntry: z.boolean().optional(),
    })
    .optional();

export const createMeetingSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(3, 'Title must be at least 3 characters')
            .max(100, 'Title cannot exceed 100 characters')
            .optional(),
        description: z
            .string()
            .trim()
            .max(500, 'Description cannot exceed 500 characters')
            .optional(),
        isInstant: z.boolean().default(true),
        scheduledStartTime: z.iso
            .datetime({ error: 'scheduledStartTime must be a valid ISO datetime string' })
            .nullable()
            .optional()
            .transform((val) => val ?? null),
        guestParticipantsAllowed: z.boolean().optional(),
        settings: meetingSettingsSchema,
    })
    .superRefine((data, ctx) => {
        if (data.isInstant) {
            // Instant meeting: title/description/scheduledStartTime are all optional.
            return;
        }

        // Scheduled (non-instant) meeting: these become required.
        if (!data.scheduledStartTime) {
            ctx.addIssue({
                code: 'custom',
                message: 'scheduledStartTime is required when scheduling a non-instant meeting',
                path: ['scheduledStartTime'],
            });
        } else if (new Date(data.scheduledStartTime).getTime() <= Date.now()) {
            ctx.addIssue({
                code: 'custom',
                message: 'scheduledStartTime must be in the future',
                path: ['scheduledStartTime'],
            });
        }

        if (!data.title || data.title.trim().length === 0) {
            ctx.addIssue({
                code: 'custom',
                message: 'title is required when scheduling a non-instant meeting',
                path: ['title'],
            });
        }
    });

export const meetingCodeParamSchema = z.object({
    meetingCode: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/, 'Invalid meeting code format (expected xxx-xxxx-xxx)'),
});

export const joinMeetingSchema = z
    .object({
        guestName: z
            .string()
            .trim()
            .min(2, 'Guest name must be at least 2 characters')
            .max(100, 'Guest name cannot exceed 100 characters')
            .optional(),
        guestId: z.string().trim().max(100).optional(),
    })
    .optional()
    .default({});

export const leaveMeetingSchema = z
    .object({
        guestId: z.string().trim().max(100).optional(),
    })
    .optional()
    .default({});

export const updateMeetingSchema = z.object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(100).optional(),
    description: z.string().trim().max(500).optional(),
    scheduledStartTime: z.iso
        .datetime({ error: 'scheduledStartTime must be a valid ISO datetime string' })
        .refine(
            (val) => new Date(val).getTime() > Date.now(),
            'scheduledStartTime must be in the future'
        )
        .optional(),
    guestParticipantsAllowed: z.boolean().optional(),
    settings: meetingSettingsSchema,
});

export const listMeetingsQuerySchema = z.object({
    status: z.enum(MEETING_STATUSES).optional(),
});

export type CreateMeetingData = z.infer<typeof createMeetingSchema>;
export type MeetingCodeParam = z.infer<typeof meetingCodeParamSchema>;
export type JoinMeetingData = z.infer<typeof joinMeetingSchema>;
export type LeaveMeetingData = z.infer<typeof leaveMeetingSchema>;
export type UpdateMeetingData = z.infer<typeof updateMeetingSchema>;
export type ListMeetingsQuery = z.infer<typeof listMeetingsQuerySchema>;
