import { Router } from 'express';
import {
    createMeeting,
    getMyMeetings,
    getMeetingByCode,
    getIceServers,
    joinMeeting,
    leaveMeeting,
    updateMeetingSettings,
    endMeeting,
} from '../controllers/meeting.controller.js';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/rateLimiter.js';
import {
    createMeetingSchema,
    joinMeetingSchema,
    leaveMeetingSchema,
    listMeetingsQuerySchema,
    meetingCodeParamSchema,
    updateMeetingSchema,
} from '../validations/meeting.validation.js';
import validateRequest from '../validations/validate.js';

const router = Router();
const iceServersRateLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

router.post(
    '/',
    authenticate,
    validateRequest({ body: createMeetingSchema }),
    createMeeting
);

router.get(
    '/',
    authenticate,
    validateRequest({ query: listMeetingsQuerySchema }),
    getMyMeetings
);

router.get(
    '/ice-servers',
    optionalAuthenticate,
    iceServersRateLimiter,
    getIceServers
);

router.get(
    '/:meetingCode',
    optionalAuthenticate,
    validateRequest({ params: meetingCodeParamSchema }),
    getMeetingByCode
);

router.post(
    '/:meetingCode/join',
    optionalAuthenticate,
    validateRequest({ params: meetingCodeParamSchema, body: joinMeetingSchema }),
    joinMeeting
);

router.post(
    '/:meetingCode/leave',
    optionalAuthenticate,
    validateRequest({ params: meetingCodeParamSchema, body: leaveMeetingSchema }),
    leaveMeeting
);

router.patch(
    '/:meetingCode/settings',
    authenticate,
    validateRequest({
        params: meetingCodeParamSchema,
        body: updateMeetingSchema,
    }),
    updateMeetingSettings
);

router.post(
    '/:meetingCode/end',
    authenticate,
    validateRequest({ params: meetingCodeParamSchema }),
    endMeeting
);

export default router;
