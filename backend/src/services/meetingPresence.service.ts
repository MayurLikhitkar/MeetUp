import mongoose from 'mongoose';
import Meeting from '../models/meeting.model.js';

/**
 * Integration test plan for meeting presence persistence:
 * 1. Authenticated participant joins via REST + socket, then disconnects socket without
 *    calling POST /leave -> participants.$.leftAt is populated; if no other participants
 *    have leftAt: null, meeting status transitions from 'ongoing' to 'ended' and endedAt is set.
 * 2. Guest participant joins with guestId, then disconnects socket -> matching guestId entry
 *    gets leftAt set; idempotent if POST /leave also fires (second updateOne matches 0 docs).
 * 3. Host disconnects socket while other participants remain -> host's leftAt is set (if
 *    present in participants) with endIfEmpty: false so the meeting remains 'ongoing'.
 * 4. Host disconnects socket while alone (e.g. page refresh or waiting room guests pending) ->
 *    endIfEmpty: false prevents prematurely ending the meeting.
 * 5. Host calls POST /end -> Mongo meeting transitions to 'ended', all remaining leftAt fields
 *    are filled, 'meeting-ended' is emitted to admitted + waiting sockets, and room maps clear.
 */

export interface MarkParticipantLeftOptions {
    userId?: string;
    guestId?: string;
    endIfEmpty?: boolean;
}

export async function markParticipantLeft(
    meetingCode: string,
    { userId, guestId, endIfEmpty = true }: MarkParticipantLeftOptions
): Promise<void> {
    const trimmedGuestId = guestId?.trim();
    const participantMatch = userId
        ? { user: new mongoose.Types.ObjectId(userId), leftAt: null }
        : trimmedGuestId
            ? { guestId: trimmedGuestId, leftAt: null }
            : null;

    if (!participantMatch) return;

    const now = new Date();
    const left = await Meeting.updateOne(
        { meetingCode, participants: { $elemMatch: participantMatch } },
        { $set: { 'participants.$.leftAt': now } }
    );

    if (endIfEmpty && left.modifiedCount === 1) {
        // Matches only if nobody is still inside at this exact moment
        await Meeting.updateOne(
            {
                meetingCode,
                status: 'ongoing',
                participants: { $not: { $elemMatch: { leftAt: null } } },
            },
            { $set: { status: 'ended', endedAt: now } }
        );
    }
}

export async function markParticipantRejoined(
    meetingCode: string,
    { userId, guestId }: Pick<MarkParticipantLeftOptions, 'userId' | 'guestId'>
): Promise<void> {
    const trimmedGuestId = guestId?.trim();
    const participantMatch = userId
        ? { user: new mongoose.Types.ObjectId(userId) }
        : trimmedGuestId
            ? { guestId: trimmedGuestId }
            : null;

    if (!participantMatch) return;

    await Meeting.updateOne(
        {
            meetingCode,
            status: 'ongoing',
            participants: { $elemMatch: participantMatch },
        },
        { $set: { 'participants.$.leftAt': null } }
    );
}

export async function endMeetingIfAbandoned(meetingCode: string): Promise<void> {
    const now = new Date();
    await Meeting.updateOne(
        { meetingCode, status: 'ongoing' },
        {
            $set: {
                status: 'ended',
                endedAt: now,
                'participants.$[p].leftAt': now,
            },
        },
        { arrayFilters: [{ 'p.leftAt': null }] }
    );
}
