import { Router } from 'express';
import {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    getCurrentUser,
} from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { loginSchema, registerSchema } from '../validations/user.validation.js';
import validateRequest from '../validations/validate.js';

const router = Router();

// Public & session routes
router.post('/register', validateRequest({ body: registerSchema }), registerUser);
router.post('/login', validateRequest({ body: loginSchema }), loginUser);
router.post('/refresh', refreshAccessToken);
router.post('/logout', logoutUser);

// Protected routes
router.get('/me', authenticate, getCurrentUser);

// Example role-restricted route
// router.get('/admin', authenticate, authorize('admin'), (_req, res) => {
//     return res.json({ success: true, message: 'Admin access granted' });
// });

export default router;