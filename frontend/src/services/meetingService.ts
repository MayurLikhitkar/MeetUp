import api from "../config/api";
import type { CreateMeetingPayload, Meeting, MeetingSettings } from "../types/meeting";

export async function fetchMeetings(): Promise<Meeting[]> {
    const { data } = await api.get<Meeting[]>("/meetings");
    return Array.isArray(data) ? data : [];
}

export async function fetchMeetingByCode(code: string): Promise<Meeting | null> {
    try {
        const { data } = await api.get<Meeting>(`/meetings/${encodeURIComponent(code)}`);
        return data;
    } catch {
        return null;
    }
}

export async function createMeetingRequest(payload: CreateMeetingPayload): Promise<Meeting> {
    const { data } = await api.post<Meeting>("/meetings", payload);
    return data;
}

export async function joinMeetingRequest(code: string): Promise<Meeting> {
    const { data } = await api.post<Meeting>(`/meetings/${encodeURIComponent(code)}/join`);
    return data;
}

export async function leaveMeetingRequest(code: string): Promise<void> {
    await api.post(`/meetings/${encodeURIComponent(code)}/leave`);
}

export async function updateMeetingSettingsRequest(
    code: string,
    settings: Partial<MeetingSettings>
): Promise<Meeting> {
    const { data } = await api.patch<Meeting>(
        `/meetings/${encodeURIComponent(code)}/settings`,
        settings
    );
    return data;
}

export async function updateMeetingStatus(code: string, status: string): Promise<void> {
    await api.patch(`/meetings/${encodeURIComponent(code)}`, { status });
}
