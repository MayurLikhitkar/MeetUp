import bcrypt from 'bcrypt';
import { env } from '../config/env.config.js';

export const hashPassword = async (password: string): Promise<string> => {
    const salt = await bcrypt.genSalt(env.BCRYPT_SALT_ROUNDS);
    return await bcrypt.hash(password, salt);
};

export const comparePassword = async (enteredPassword: string, storedPassword: string): Promise<boolean> => {
    return await bcrypt.compare(enteredPassword, storedPassword);
};