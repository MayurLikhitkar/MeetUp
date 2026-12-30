import api from "../config/apiConfig";
import type { ApiResponse } from "../types/apiResponse";
import type {
    CreateMeetingPayload,
    JoinMeetingMeta,
    JoinMeetingPayload,
    Meeting,
    MeetingSettings,
} from "../types/meeting";

export async function fetchMeetings(): Promise<ApiResponse<Meeting[]>> {
    const { data } = await api.get<ApiResponse<Meeting[]>>("/meetings");
    return data;
}

export async function fetchMeetingByCode(code: string): Promise<ApiResponse<Meeting>> {
    const { data } = await api.get<ApiResponse<Meeting>>(
        `/meetings/${encodeURIComponent(code)}`
    );
    return data;
}

export async function createMeetingRequest(
    payload: CreateMeetingPayload
): Promise<ApiResponse<Meeting>> {
    const { data } = await api.post<ApiResponse<Meeting>>("/meetings", payload);
    return data;
}

export async function joinMeetingRequest(
    code: string,
    payload?: JoinMeetingPayload
): Promise<ApiResponse<Meeting, JoinMeetingMeta>> {
    const { data } = await api.post<ApiResponse<Meeting, JoinMeetingMeta>>(
        `/meetings/${encodeURIComponent(code)}/join`,
        payload ?? {}
    );
    return data;
}

export async function leaveMeetingRequest(
    code: string,
    guestId?: string
): Promise<ApiResponse<null>> {
    const { data } = await api.post<ApiResponse<null>>(
        `/meetings/${encodeURIComponent(code)}/leave`,
        guestId ? { guestId } : {}
    );
    return data;
}

export async function updateMeetingSettingsRequest(
    code: string,
    payload: {
        title?: string;
        description?: string;
        scheduledStartTime?: string;
        guestParticipantsAllowed?: boolean;
        settings?: Partial<MeetingSettings>;
    }
): Promise<ApiResponse<Meeting>> {
    const { data } = await api.patch<ApiResponse<Meeting>>(
        `/meetings/${encodeURIComponent(code)}/settings`,
        payload
    );
    return data;
}

export async function endMeetingRequest(code: string): Promise<ApiResponse<Meeting>> {
    const { data } = await api.post<ApiResponse<Meeting>>(
        `/meetings/${encodeURIComponent(code)}/end`
    );
    return data;
}

export interface IceServersResponse {
    iceServers: RTCIceServer[];
    ttlSeconds?: number;
}

export async function fetchIceServers(
    meetingCode: string
): Promise<ApiResponse<IceServersResponse>> {
    const { data } = await api.get<ApiResponse<IceServersResponse>>(
        `/meetings/ice-servers?meetingCode=${encodeURIComponent(meetingCode)}`
    );
    return data;
}
