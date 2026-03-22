export interface UserRegisteredEvent {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface UserLoginEvent {
  userId: string;
  tenantId: string;
  loginMethod: string;
  ipAddress: string;
  userAgent: string;
}

export interface UserUpdatedEvent {
  userId: string;
  changes: Record<string, unknown>;
}

export interface EmployeeInvitedEvent {
  tenantId: string;
  email: string;
  role: string;
  invitedBy: string;
  invitationId: string;
}

export interface EmployeeRemovedEvent {
  tenantId: string;
  userId: string;
  removedBy: string;
}
