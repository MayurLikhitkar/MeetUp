import { Router } from 'express';
import {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    getCurrentUser,
    logoutAllDevices,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { loginSchema, registerSchema } from '../validations/user.validation.js';
import validateRequest from '../validations/validate.js';

const router = Router();

// Public & session routes
router.post('/register', validateRequest({ body: registerSchema }), registerUser);
router.post('/login', validateRequest({ body: loginSchema }), loginUser);
router.post('/refresh', refreshAccessToken);
router.post('/logout', logoutUser);
router.post('/logout-all', authenticate, logoutAllDevices);

// Protected routes
router.get('/me', authenticate, getCurrentUser);

// Example role-restricted route
// router.get('/admin', authenticate, authorize('admin'), (_req, res) => {
//     return res.json({ success: true, message: 'Admin access granted' });
// });

// router.post('/register', registerLimiter, validateRequest({ body: registerSchema }), registerUser);
// router.post('/login', loginLimiter, validateRequest({ body: loginSchema }), loginUser);

export default router;