import z from 'zod';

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
            .default('Instant Meeting'),
        description: z
            .string()
            .trim()
            .max(500, 'Description cannot exceed 500 characters')
            .optional(),
        isInstant: z.boolean().default(true),
        scheduledStartTime: z.iso
            .datetime({ error: 'scheduledStartTime must be a valid ISO datetime string' })
            .optional(),
        settings: meetingSettingsSchema,
    })
    .refine(
        (data) => data.isInstant || Boolean(data.scheduledStartTime),
        {
            message: 'scheduledStartTime is required when scheduling a non-instant meeting',
            path: ['scheduledStartTime'],
        }
    );

export const meetingCodeParamSchema = z.object({
    meetingCode: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/, 'Invalid meeting code format (expected xxx-xxxx-xxx)'),
});

export const updateMeetingSettingsSchema = z.object({
    title: z.string().trim().min(3).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    settings: z
        .object({
            waitingRoom: z.boolean().optional(),
            allowScreenShare: z.boolean().optional(),
            allowChat: z.boolean().optional(),
            muteOnEntry: z.boolean().optional(),
        })
        .optional(),
});

export const listMeetingsQuerySchema = z.object({
    status: z.enum(['scheduled', 'ongoing', 'ended', 'cancelled']).optional(),
});

export type CreateMeetingData = z.infer<typeof createMeetingSchema>;
export type MeetingCodeParam = z.infer<typeof meetingCodeParamSchema>;
export type UpdateMeetingSettingsData = z.infer<typeof updateMeetingSettingsSchema>;
export type ListMeetingsQuery = z.infer<typeof listMeetingsQuerySchema>;