import api from "../config/api";
import type { CreateMeetingPayload, Meeting } from "../types/meeting";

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

export async function updateMeetingStatus(code: string, status: string): Promise<void> {
    await api.patch(`/meetings/${encodeURIComponent(code)}`, { status });
}
