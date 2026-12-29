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
import { authenticate, authenticateIfPresent } from '../middlewares/auth.middleware.js';
import { iceServersLimiter } from '../middlewares/rateLimit.middleware.js';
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
    authenticateIfPresent,
    iceServersLimiter,
    getIceServers
);

router.get(
    '/:meetingCode',
    authenticateIfPresent,
    validateRequest({ params: meetingCodeParamSchema }),
    getMeetingByCode
);

router.post(
    '/:meetingCode/join',
    authenticateIfPresent,
    validateRequest({ params: meetingCodeParamSchema, body: joinMeetingSchema }),
    joinMeeting
);

router.post(
    '/:meetingCode/leave',
    authenticateIfPresent,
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
