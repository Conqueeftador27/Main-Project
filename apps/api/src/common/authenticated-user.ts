export interface AuthenticatedUser {
  id: string;
  username?: string;
  email?: string;
  mobile?: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  entityIds: string[];
  sessionId?: string;
}
