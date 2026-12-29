import z from "zod";

export const registerSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: z.email('Invalid email address').trim().toLowerCase(),
    password: z
        .string()
        .min(8, 'Password must be at least 8 characters')
        .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password must be at most 72 bytes'),
})

export const loginSchema = z.object({
    email: z.email('Invalid email address').trim().toLowerCase(),
    password: z
        .string()
        .min(1, 'Password is required')
        .max(128)
        .refine(
            (value) => Buffer.byteLength(value, 'utf8') <= 72,
            'Password must be at most 72 bytes'
        ),
});


export type RegisterData = z.infer<typeof registerSchema>;
export type LoginData = z.infer<typeof loginSchema>;