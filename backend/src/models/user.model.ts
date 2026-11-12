import mongoose, { type Document, Schema } from 'mongoose';
import { USER_ROLES, type UserRole } from '../types/user.types.js';


export interface IUser extends Document {
    name: string;
    email: string;
    password: string;
    avatar?: string;
    role: UserRole;
    refreshToken?: string | null;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true,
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
        refreshToken: {
            type: String,
            default: null,
            select: false,
        },
    },
    {
        timestamps: true,
    }
);

const User = mongoose.model<IUser>('User', userSchema);

export default User;