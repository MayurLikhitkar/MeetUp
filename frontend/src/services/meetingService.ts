import api from "../config/api";
import type { ApiResponse } from "../types/apiResponse";
import type { CreateMeetingPayload, Meeting, MeetingSettings } from "../types/meeting";

export async function fetchMeetings(): Promise<ApiResponse<Meeting[]>> {
    const { data } = await api.get<ApiResponse<Meeting[]>>("/meetings");
    return data;
}

export async function fetchMeetingByCode(code: string): Promise<ApiResponse<Meeting> | null> {
    try {
        const { data } = await api.get<ApiResponse<Meeting>>(
            `/meetings/${encodeURIComponent(code)}`
        );
        return data;
    } catch {
        return null;
    }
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
    settings: Partial<MeetingSettings>
): Promise<ApiResponse<Meeting>> {
    const { data } = await api.patch<ApiResponse<Meeting>>(
        `/meetings/${encodeURIComponent(code)}/settings`,
        settings
    );
    return data;
}

export async function updateMeetingStatus(
    code: string,
    status: string
): Promise<ApiResponse<null>> {
    const { data } = await api.patch<ApiResponse<null>>(
        `/meetings/${encodeURIComponent(code)}`,
        { status }
    );
    return data;
}
