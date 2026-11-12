import { Router } from 'express';
import {
    createMeeting,
    getMyMeetings,
    getMeetingByCode,
    joinMeeting,
    leaveMeeting,
    updateMeetingSettings,
    endMeeting,
} from '../controllers/meeting.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import {
    createMeetingSchema,
    listMeetingsQuerySchema,
    meetingCodeParamSchema,
    updateMeetingSettingsSchema,
} from '../validations/meeting.validation.js';
import validateRequest from '../validations/validate.js';

const router = Router();

// All meeting routes require authentication
router.use(authenticate);

router.post(
    '/',
    validateRequest({ body: createMeetingSchema }),
    createMeeting
);

router.get(
    '/',
    validateRequest({ query: listMeetingsQuerySchema }),
    getMyMeetings
);

router.get(
    '/:meetingCode',
    validateRequest({ params: meetingCodeParamSchema }),
    getMeetingByCode
);

router.post(
    '/:meetingCode/join',
    validateRequest({ params: meetingCodeParamSchema }),
    joinMeeting
);

router.post(
    '/:meetingCode/leave',
    validateRequest({ params: meetingCodeParamSchema }),
    leaveMeeting
);

router.patch(
    '/:meetingCode/settings',
    validateRequest({
        params: meetingCodeParamSchema,
        body: updateMeetingSettingsSchema,
    }),
    updateMeetingSettings
);

router.post(
    '/:meetingCode/end',
    validateRequest({ params: meetingCodeParamSchema }),
    endMeeting
);

export default router;