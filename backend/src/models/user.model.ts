import mongoose, { type Document, Schema } from 'mongoose';
import { USER_ROLES, type UserRole } from '../types/user.types.js';

export interface IUser extends Document {
    name: string;
    email: string;
    password: string;
    avatar?: string;
    role: UserRole;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 254,
        },
        password: {
            type: String,
            required: true,
            select: false,
        },
        avatar: {
            type: String,
            default: '',
        },
        role: {
            type: String,
            enum: USER_ROLES,
            default: 'user',
        },
        isActive: { type: Boolean, default: true },
    },
    {
        timestamps: true,
    }
);

const User = mongoose.model<IUser>('User', userSchema);

export default User;