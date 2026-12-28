import { apiRequest, hostApiRequest } from "./videoCallApi";

export type ChatStatus =
  | "pending"
  | "active"
  | "rejected"
  | "ended"
  | "expired"
  | "cancelled";

export type ChatSender = "visitor" | "host";

export interface ChatMessage {
  id: string;
  sender: ChatSender;
  text: string;
  createdAt: string;
}

export interface CreatedChatSession {
  id: string;
  roomId: string;
  status: ChatStatus;
  createdAt: string;
  expiresAt: string;
  visitorToken: string;
  messages: ChatMessage[];
}

export interface PublicChatStatus {
  roomId: string;
  status: ChatStatus;
  createdAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  endedAt: string | null;
}

export interface VisitorChatSession extends PublicChatStatus {
  visitorName: string;
  messages: ChatMessage[];
}

export interface HostChat {
  roomId: string;
  visitorName: string;
  visitorMessage: string | null;
  status: ChatStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  acceptedAt: string | null;
  endedAt: string | null;
  endedBy: "host" | "visitor" | "system" | null;
  lastMessageAt: string | null;
  visitorOnline: boolean;
  messageCount: number;
  messages: ChatMessage[];
}

export const createChatSession = (visitorName: string, visitorMessage?: string) =>
  apiRequest<CreatedChatSession>("/chats", {
    method: "POST",
    body: JSON.stringify({ visitorName, ...(visitorMessage ? { visitorMessage } : {}) }),
  });

export const getChatStatus = (roomId: string) =>
  apiRequest<PublicChatStatus>(`/chats/${roomId}/status`);

export const getVisitorChatSession = (roomId: string, visitorToken: string) =>
  apiRequest<VisitorChatSession>(`/chats/${roomId}/messages`, {
    headers: { "X-Visitor-Token": visitorToken },
  });

export const sendVisitorChatMessage = (roomId: string, visitorToken: string, text: string) =>
  apiRequest<{ message: ChatMessage }>(`/chats/${roomId}/messages`, {
    method: "POST",
    headers: { "X-Visitor-Token": visitorToken },
    body: JSON.stringify({ text }),
  });

export const cancelChatSession = (roomId: string, visitorToken: string) =>
  apiRequest<PublicChatStatus>(`/chats/${roomId}/cancel`, {
    method: "POST",
    headers: { "X-Visitor-Token": visitorToken },
  });

export const endVisitorChatSession = (roomId: string, visitorToken: string) =>
  apiRequest<PublicChatStatus>(`/chats/${roomId}/end`, {
    method: "POST",
    headers: { "X-Visitor-Token": visitorToken },
  });

export const listHostChats = (token: string, status?: ChatStatus) =>
  hostApiRequest<{ chats: HostChat[] }>(`/host/chats?limit=50${status ? `&status=${status}` : ""}`, token);

export const getHostChat = (roomId: string, token: string) =>
  hostApiRequest<HostChat>(`/host/chats/${roomId}`, token);

export const acceptHostChat = (roomId: string, token: string) =>
  hostApiRequest<HostChat>(`/host/chats/${roomId}/accept`, token, { method: "POST" });

export const rejectHostChat = (roomId: string, token: string) =>
  hostApiRequest<HostChat>(`/host/chats/${roomId}/reject`, token, { method: "POST" });

export const endHostChat = (roomId: string, token: string) =>
  hostApiRequest<HostChat>(`/host/chats/${roomId}/end`, token, { method: "POST" });

export const rejectPendingHostChats = (token: string) =>
  hostApiRequest<{ rejected: number }>("/host/chats/bulk/reject-pending", token, { method: "POST" });

export const sendHostChatMessage = (roomId: string, token: string, text: string) =>
  hostApiRequest<{ message: ChatMessage }>(`/host/chats/${roomId}/messages`, token, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
