export interface Me {
  id: string;
  email?: string;
  mobile?: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  entityIds: string[];
}

export interface KycDocument {
  id: string;
  entityId: string;
  docType: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  status: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface ConsentState {
  purpose: string;
  granted: boolean;
  noticeVersion: string | null;
  updatedAt: string | null;
}

export interface PrivacyNotice {
  version: string;
  title: string;
  body: string;
}

export interface PrivacyRequestRow {
  id: string;
  type: string;
  status: string;
  receivedAt: string;
  dueAt: string;
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt?: string;
  createdAt: string;
}

export async function api<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(body.message ?? `Request failed (${res.status})`);
  return body as T;
}
