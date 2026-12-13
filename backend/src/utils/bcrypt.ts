import bcrypt from 'bcrypt';
import { env } from '../config/env.config.js';

export const hashPassword = (password: string): Promise<string> =>
    bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

export const comparePassword = (entered: string, stored: string): Promise<boolean> =>
    bcrypt.compare(entered, stored);