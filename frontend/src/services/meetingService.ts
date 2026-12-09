import api from "../config/api";
import type { ApiResponse } from "../types/apiResponse";
import type { CreateMeetingPayload, Meeting, MeetingSettings } from "../types/meeting";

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

export async function joinMeetingRequest(code: string): Promise<ApiResponse<Meeting>> {
    const { data } = await api.post<ApiResponse<Meeting>>(
        `/meetings/${encodeURIComponent(code)}/join`
    );
    return data;
}

export async function leaveMeetingRequest(code: string): Promise<ApiResponse<null>> {
    const { data } = await api.post<ApiResponse<null>>(
        `/meetings/${encodeURIComponent(code)}/leave`
    );
    return data;
}

export async function updateMeetingSettingsRequest(
    code: string,
    payload: { title?: string; description?: string; settings?: Partial<MeetingSettings> }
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
