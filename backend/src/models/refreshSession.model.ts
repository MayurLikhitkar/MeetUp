import mongoose, { Document, Schema, type Types } from 'mongoose';

export interface IRefreshSession extends Document {
    userId: Types.ObjectId;
    tokenHash: string; // sha256 of the refresh token, never the raw token
    expiresAt: Date;
    userAgent?: string;
    createdAt: Date;
}

const refreshSessionSchema = new Schema<IRefreshSession>(
    {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        tokenHash: { type: String, required: true, unique: true },
        expiresAt: { type: Date, required: true },
        userAgent: { type: String, maxlength: 512 },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

// MongoDB deletes the document at expiresAt (TTL monitor runs about every 60s)
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshSession = mongoose.model<IRefreshSession>('RefreshSession', refreshSessionSchema);
export default RefreshSession;