import type { CreateMeetingPayload, Meeting } from "../types/meeting";

export async function fetchMeetings(): Promise<Meeting[]> {
    const res = await fetch("/api/meetings");
    if (!res.ok) {
        throw new Error("Failed to fetch meetings");
    }
    const data = await res.json();
    return Array.isArray(data) ? data : [];
}

export async function fetchMeetingByCode(code: string): Promise<Meeting | null> {
    const res = await fetch(`/api/meetings/${encodeURIComponent(code)}`);
    if (!res.ok) {
        return null;
    }
    return res.json();
}

export async function createMeetingRequest(payload: CreateMeetingPayload): Promise<Meeting> {
    const res = await fetch("/api/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Something went wrong creating the meeting");
    }
    return data;
}

export async function updateMeetingStatus(code: string, status: string): Promise<void> {
    await fetch(`/api/meetings/${encodeURIComponent(code)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
    });
}
