export interface PublicParticipant {
  id: string;
  fullName: string;
  hasRevealed: boolean;
  hasNote: boolean;
}

export interface DrawOverview {
  eventTitle: string;
  eventDateText: string;
  eventDateIso: string;
  totalCount: number;
  revealedCount: number;
  participants: PublicParticipant[];
}

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  username: string;
  hasRevealed: boolean;
  myNote: string;
  assignment: {
    recipientName: string;
    recipientNote: string;
  };
}

export interface AdminStatus {
  configured: boolean;
  mode: 'env' | 'claimed' | 'unclaimed';
}

export interface AdminParticipant {
  id: string;
  fullName: string;
  username: string;
  assignedRecipientId: string;
  assignedRecipientName: string;
  hasRevealed: boolean;
  note: string;
}

export interface AdminDrawData {
  eventDate: string;
  eventDateText: string;
  participants: AdminParticipant[];
}
