import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import {
  acceptHostChat,
  endHostChat,
  getHostChat,
  listHostChats,
  rejectHostChat,
  rejectPendingHostChats,
  sendHostChatMessage,
  type ChatMessage,
  type HostChat,
} from "../services/liveChatApi";
import {
  acceptHostMeeting,
  endHostMeeting,
  getHostAvailability,
  getHostIceServers,
  getIceServersWithFallback,
  getHostMeeting,
  hostLogin,
  hostLogout,
  listHostMeetings,
  getSocketUrl,
  rejectPendingHostMeetings,
  rejectHostMeeting,
  testHostTelegram,
  updateHostAvailability,
  updateHostAvailabilitySchedule,
  type AvailabilitySchedule,
  type HostMeeting,
  type IceServer,
  VideoCallApiError,
} from "../services/videoCallApi";
import "./AdminMeetPage.css";

type SignalDescription = { type: "offer" | "answer"; sdp: string };
type MeetingWithError = HostMeeting & { actionError?: string };
const tokenKey = "portfolio-host-access-token";
const socketUrl = getSocketUrl();

function getError(error: unknown): string {
  if (error instanceof VideoCallApiError) {
    if (error.status === 401 || error.status === 403) return "Your admin session has expired. Please sign in again.";
    return error.message;
  }
  return "The admin meeting service is unavailable right now.";
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function mergeChatMessages(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

const SCHEDULE_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DEFAULT_SCHEDULE: AvailabilitySchedule = { enabled: false, timezone: "UTC", windows: [] };

function minuteToTime(value: number): string {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function timeToMinute(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

const AdminMeetPage = () => {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(tokenKey));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [meetings, setMeetings] = useState<MeetingWithError[]>([]);
  const [activeMeeting, setActiveMeeting] = useState<HostMeeting | null>(null);
  const [chats, setChats] = useState<HostChat[]>([]);
  const [activeChat, setActiveChat] = useState<HostChat | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [visitorTyping, setVisitorTyping] = useState(false);
  const [unreadChatRooms, setUnreadChatRooms] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [hostAvailable, setHostAvailable] = useState(true);
  const [hostAvailability, setHostAvailability] = useState<import("../services/videoCallApi").HostAvailability | null>(null);
  const [availabilitySchedule, setAvailabilitySchedule] = useState<AvailabilitySchedule>(DEFAULT_SCHEDULE);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [telegramMessage, setTelegramMessage] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState("No active call");
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const hostSocketRef = useRef<Socket | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const candidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const startedRoomRef = useRef<string | null>(null);
  const callGenerationRef = useRef(0);
  const connectedReportedRef = useRef(false);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const activeChatRoomRef = useRef<string | null>(null);
  const chatMessagesEndRef = useRef<HTMLDivElement>(null);
  const chatTypingTimeoutRef = useRef<number | undefined>(undefined);
  const visitorTypingTimeoutRef = useRef<number | undefined>(undefined);

  activeChatRoomRef.current = activeChat?.roomId ?? null;

  const closeCall = useCallback(() => {
    callGenerationRef.current += 1;
    connectedReportedRef.current = false;
    peerRef.current?.close();
    peerRef.current = null;
    socketRef.current?.disconnect();
    socketRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    candidatesRef.current = [];
    remoteStreamRef.current = null;
    startedRoomRef.current = null;
    setConnectionState("No active call");
    setActiveMeeting(null);
  }, []);

  const closeHostSocket = useCallback(() => {
    if (chatTypingTimeoutRef.current) window.clearTimeout(chatTypingTimeoutRef.current);
    if (visitorTypingTimeoutRef.current) window.clearTimeout(visitorTypingTimeoutRef.current);
    hostSocketRef.current?.disconnect();
    hostSocketRef.current = null;
    setVisitorTyping(false);
  }, []);

  const loadMeetings = useCallback(async () => {
    if (!token) return;
    try {
      const [meetingResult, chatResult] = await Promise.all([
        listHostMeetings(token),
        listHostChats(token),
      ]);
      setMeetings(meetingResult.meetings);
      setChats(chatResult.chats);
      if (activeChatRoomRef.current) {
        const latest = chatResult.chats.find((item) => item.roomId === activeChatRoomRef.current);
        if (latest) {
          setActiveChat((current) =>
            current && current.roomId === latest.roomId
              ? { ...latest, messages: mergeChatMessages(current.messages, latest.messages) }
              : current,
          );
        }
      }
      setPageError(null);
    } catch (error) {
      setPageError(getError(error));
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void loadMeetings();
    void getHostAvailability(token).then((result) => {
      setHostAvailability(result);
      setHostAvailable(result.manualAvailable ?? result.available);
      setAvailabilitySchedule(result.schedule ?? DEFAULT_SCHEDULE);
    }).catch((error) => setPageError(getError(error)));
    const timer = window.setInterval(() => void loadMeetings(), 4000);
    return () => window.clearInterval(timer);
  }, [loadMeetings, token]);

  // Persistent host Socket.IO connection for live chat & real-time incoming request alerts
  useEffect(() => {
    if (!token) {
      closeHostSocket();
      return;
    }

    const socket = io(socketUrl || undefined, { auth: { role: "host", token } });
    hostSocketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("host:register");
      if (activeChatRoomRef.current) {
        socket.emit("chat:host-join", { roomId: activeChatRoomRef.current });
      }
    });

    socket.on("meeting:new", () => {
      void loadMeetings();
    });

    socket.on("meeting:updated", () => {
      void loadMeetings();
    });

    socket.on("chat:new", (incoming: HostChat) => {
      setChats((current) => [incoming, ...current.filter((item) => item.roomId !== incoming.roomId)]);
    });

    socket.on("chat:updated", (updated: HostChat) => {
      setChats((current) => {
        const exists = current.some((item) => item.roomId === updated.roomId);
        return exists
          ? current.map((item) => (item.roomId === updated.roomId ? updated : item))
          : [updated, ...current];
      });

      if (activeChatRoomRef.current === updated.roomId) {
        setActiveChat((current) =>
          current && current.roomId === updated.roomId
            ? { ...updated, messages: mergeChatMessages(current.messages, updated.messages) }
            : updated,
        );
      } else {
        const lastMsg = updated.messages[updated.messages.length - 1];
        if (lastMsg?.sender === "visitor") {
          setUnreadChatRooms((prev) => ({
            ...prev,
            [updated.roomId]: (prev[updated.roomId] ?? 0) + 1,
          }));
        }
      }
    });

    socket.on("chat:message", (payload: { roomId: string; message: ChatMessage }) => {
      if (activeChatRoomRef.current === payload.roomId) {
        setVisitorTyping(false);
        setActiveChat((current) =>
          current && current.roomId === payload.roomId
            ? { ...current, messages: mergeChatMessages(current.messages, [payload.message]) }
            : current,
        );
      }
    });

    socket.on("chat:typing", (payload: { roomId: string; role: string; isTyping: boolean }) => {
      if (payload.role !== "visitor" || activeChatRoomRef.current !== payload.roomId) return;
      setVisitorTyping(payload.isTyping);
      if (visitorTypingTimeoutRef.current) window.clearTimeout(visitorTypingTimeoutRef.current);
      if (payload.isTyping) {
        visitorTypingTimeoutRef.current = window.setTimeout(() => setVisitorTyping(false), 3500);
      }
    });

    socket.on("chat:visitor-connected", (payload: { roomId: string }) => {
      setChats((current) =>
        current.map((item) => (item.roomId === payload.roomId ? { ...item, visitorOnline: true } : item)),
      );
      setActiveChat((current) =>
        current && current.roomId === payload.roomId ? { ...current, visitorOnline: true } : current,
      );
    });

    socket.on("chat:visitor-disconnected", (payload: { roomId: string }) => {
      setChats((current) =>
        current.map((item) => (item.roomId === payload.roomId ? { ...item, visitorOnline: false } : item)),
      );
      setActiveChat((current) =>
        current && current.roomId === payload.roomId ? { ...current, visitorOnline: false } : current,
      );
    });

    return () => {
      socket.disconnect();
      if (hostSocketRef.current === socket) hostSocketRef.current = null;
    };
  }, [closeHostSocket, loadMeetings, token]);

  useEffect(() => () => {
    closeCall();
    closeHostSocket();
  }, [closeCall, closeHostSocket]);

  useEffect(() => {
    if (streamRef.current && localVideoRef.current && localVideoRef.current.srcObject !== streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
    }
    if (remoteStreamRef.current && remoteVideoRef.current && remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      void remoteVideoRef.current.play().catch(() => setPageError("Click the remote video area to start audio/video playback."));
    }
  }, [activeMeeting, connectionState]);

  useEffect(() => {
    if (activeChat) {
      chatMessagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeChat, visitorTyping]);

  const login = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true); setLoginError(null);
    try {
      const result = await hostLogin(email.trim(), password);
      sessionStorage.setItem(tokenKey, result.accessToken);
      setToken(result.accessToken);
      setPassword("");
    } catch (error) {
      setLoginError(getError(error));
    } finally { setLoading(false); }
  };

  const logout = async () => {
    if (token) await hostLogout(token).catch(() => undefined);
    closeCall();
    closeHostSocket();
    sessionStorage.removeItem(tokenKey);
    setToken(null);
    setMeetings([]);
    setChats([]);
    setActiveChat(null);
  };

  const startCall = async (meeting: HostMeeting) => {
    if (!token) return;
    if (startedRoomRef.current === meeting.roomId && peerRef.current) return;
    closeCall();
    startedRoomRef.current = meeting.roomId;
    const generation = callGenerationRef.current;
    setLoading(true); setPageError(null); setActiveMeeting(meeting);
    try {
      const [media, ice] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: true, audio: true }),
        getHostIceServers(token),
      ]);
      if (generation !== callGenerationRef.current) { media.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = media;
      const attachLocal = () => { if (localVideoRef.current) { localVideoRef.current.srcObject = media; void localVideoRef.current.play().catch(() => setPageError("Click the local video area to start preview playback.")); } };
      attachLocal();
      window.requestAnimationFrame(attachLocal);
      const peer = new RTCPeerConnection({ iceServers: getIceServersWithFallback(ice.iceServers as IceServer[]) });
      peerRef.current = peer;
      media.getTracks().forEach((track) => peer.addTrack(track, media));
      peer.ontrack = (event) => {
        if (generation !== callGenerationRef.current) return;
        const remote = event.streams[0] || remoteStreamRef.current || new MediaStream();
        if (!event.streams[0]) remote.addTrack(event.track);
        remoteStreamRef.current = remote;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remote;
          void remoteVideoRef.current.play().catch(() => setPageError("Click the remote video area to start audio/video playback."));
        }
        setConnectionState("Remote video connected");
      };
      peer.onicecandidate = (event) => { if (event.candidate) socketRef.current?.emit("call:ice-candidate", { roomId: meeting.roomId, candidate: event.candidate.toJSON() }); };
      peer.onconnectionstatechange = () => {
        const next = peer.connectionState;
        setConnectionState(next === "connected" ? "Connected" : next === "failed" ? "Connection failed" : next);
        if (next === "connected" && !connectedReportedRef.current) { connectedReportedRef.current = true; socketRef.current?.emit("call:connected", { roomId: meeting.roomId }); }
        if (next === "failed") { setPageError("The network connection failed. A TURN server may be needed behind some firewalls."); socketRef.current?.emit("call:connection-failed", { roomId: meeting.roomId, reason: "ice_failed" }); }
      };
      const socket = io(socketUrl || undefined, { auth: { role: "host", token } });
      socketRef.current = socket;
      socket.on("connect", () => {
        setConnectionState("Waiting for visitor…");
        socket.emit("host:register", (registerResponse: { ok?: boolean; error?: { message?: string } }) => {
          if (registerResponse?.ok === false) {
            setPageError(registerResponse.error?.message || "The host could not register for signaling.");
            setConnectionState("Host registration failed");
            return;
          }
          socket.emit("host:join-room", { roomId: meeting.roomId }, (joinResponse: { ok?: boolean; error?: { message?: string } }) => {
            if (joinResponse?.ok === false) {
              setPageError(joinResponse.error?.message || "The host could not join the call room.");
              setConnectionState("Room join failed");
              return;
            }
            socket.emit("call:ready", { roomId: meeting.roomId }, (readyResponse: { ok?: boolean; error?: { message?: string } }) => {
              if (readyResponse?.ok === false) {
                setPageError(readyResponse.error?.message || "The host could not announce call readiness.");
                setConnectionState("Call setup failed");
              }
            });
          });
        });
      });
      socket.on("call:begin", async () => {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        socket.emit("call:offer", { roomId: meeting.roomId, sdp: { type: offer.type, sdp: offer.sdp } });
        setConnectionState("Calling visitor…");
      });
      socket.on("call:answer", async (payload: { sdp: SignalDescription }) => {
        try {
          await peer.setRemoteDescription(payload.sdp);
          for (const candidate of candidatesRef.current.splice(0)) await peer.addIceCandidate(candidate);
        } catch (error) {
          setPageError(`Unable to apply visitor signaling: ${error instanceof Error ? error.message : "remote description failed"}`);
        }
      });
      socket.on("call:ice-candidate", (payload: { candidate: RTCIceCandidateInit }) => {
        if (peer.remoteDescription) void peer.addIceCandidate(payload.candidate).catch(() => setPageError("A network candidate could not be added."));
        else candidatesRef.current.push(payload.candidate);
      });
      socket.on("call:peer-disconnected", () => setConnectionState("Visitor disconnected"));
      socket.on("call:ended", () => { setConnectionState("Call ended"); closeCall(); void loadMeetings(); });
      socket.on("call:error", (error: { message?: string }) => setPageError(error.message || "The call connection needs to be retried."));
    } catch (error) {
      closeCall(); setPageError(error instanceof DOMException && error.name === "NotAllowedError" ? "Camera and microphone permission are required." : error instanceof DOMException && error.name === "NotFoundError" ? "No camera or microphone was found." : getError(error));
    } finally { setLoading(false); }
  };

  const accept = async (meeting: HostMeeting) => {
    if (!token) return;
    setLoading(true); setPageError(null);
    try { const accepted = await acceptHostMeeting(meeting.roomId, token); await startCall(accepted); await loadMeetings(); }
    catch (error) { setPageError(getError(error)); } finally { setLoading(false); }
  };

  const reject = async (meeting: HostMeeting) => {
    if (!token) return;
    try { await rejectHostMeeting(meeting.roomId, token); await loadMeetings(); } catch (error) { setPageError(getError(error)); }
  };

  const openChatRoom = async (chat: HostChat) => {
    if (!token) return;
    setPageError(null);
    setVisitorTyping(false);
    setUnreadChatRooms((prev) => {
      const next = { ...prev };
      delete next[chat.roomId];
      return next;
    });
    try {
      const latest = await getHostChat(chat.roomId, token);
      setActiveChat(latest);
      if (hostSocketRef.current?.connected) {
        hostSocketRef.current.emit("chat:host-join", { roomId: chat.roomId });
      }
    } catch (error) {
      setPageError(getError(error));
    }
  };

  const acceptChat = async (chat: HostChat) => {
    if (!token) return;
    setLoading(true); setPageError(null);
    try {
      const accepted = await acceptHostChat(chat.roomId, token);
      setActiveChat(accepted);
      setUnreadChatRooms((prev) => {
        const next = { ...prev };
        delete next[chat.roomId];
        return next;
      });
      if (hostSocketRef.current?.connected) {
        hostSocketRef.current.emit("chat:host-join", { roomId: chat.roomId });
      }
      await loadMeetings();
    } catch (error) {
      setPageError(getError(error));
    } finally {
      setLoading(false);
    }
  };

  const rejectChat = async (chat: HostChat) => {
    if (!token) return;
    try {
      await rejectHostChat(chat.roomId, token);
      await loadMeetings();
    } catch (error) {
      setPageError(getError(error));
    }
  };

  const rejectAllPendingChats = async () => {
    if (!token || !chats.some((chat) => chat.status === "pending")) return;
    setLoading(true); setPageError(null);
    try {
      await rejectPendingHostChats(token);
      await loadMeetings();
    } catch (error) {
      setPageError(getError(error));
    } finally {
      setLoading(false);
    }
  };

  const endActiveChat = async (roomId: string) => {
    if (!token) return;
    setLoading(true); setPageError(null);
    try {
      if (hostSocketRef.current?.connected) {
        hostSocketRef.current.emit("chat:end", { roomId });
      }
      const ended = await endHostChat(roomId, token).catch(() => null);
      if (ended) setActiveChat(ended);
      await loadMeetings();
    } catch (error) {
      setPageError(getError(error));
    } finally {
      setLoading(false);
    }
  };

  const emitHostTyping = (isTyping: boolean) => {
    if (!activeChat || activeChat.status !== "active" || !hostSocketRef.current?.connected) return;
    hostSocketRef.current.emit("chat:typing", { roomId: activeChat.roomId, isTyping });
  };

  const handleChatDraftChange = (value: string) => {
    setChatDraft(value);
    emitHostTyping(value.trim().length > 0);
    if (chatTypingTimeoutRef.current) window.clearTimeout(chatTypingTimeoutRef.current);
    if (value.trim().length > 0) {
      chatTypingTimeoutRef.current = window.setTimeout(() => emitHostTyping(false), 1800);
    }
  };

  const sendChatReply = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!token || !activeChat || activeChat.status !== "active" || chatSending) return;
    const text = chatDraft.trim();
    if (!text) return;

    setChatSending(true);
    setPageError(null);
    emitHostTyping(false);

    try {
      let sent: ChatMessage;
      if (hostSocketRef.current?.connected) {
        sent = await new Promise<ChatMessage>((resolve, reject) => {
          hostSocketRef.current!.emit(
            "chat:host-join",
            { roomId: activeChat.roomId },
            (joinRes?: { ok?: boolean; error?: { message?: string } }) => {
              if (joinRes?.ok === false) {
                reject(new Error(joinRes.error?.message || "Could not join chat room."));
                return;
              }
              hostSocketRef.current!.emit(
                "chat:message",
                { roomId: activeChat.roomId, text },
                (res: { ok?: boolean; data?: { message: ChatMessage }; error?: { message?: string } }) => {
                  if (res?.ok === false || !res?.data?.message) {
                    reject(new Error(res?.error?.message || "Could not send reply."));
                  } else {
                    resolve(res.data.message);
                  }
                },
              );
            },
          );
        });
      } else {
        const res = await sendHostChatMessage(activeChat.roomId, token, text);
        sent = res.message;
      }

      setActiveChat((current) =>
        current && current.roomId === activeChat.roomId
          ? { ...current, messages: mergeChatMessages(current.messages, [sent]) }
          : current,
      );
      setChatDraft("");
    } catch (error) {
      setPageError(error instanceof Error ? error.message : getError(error));
    } finally {
      setChatSending(false);
    }
  };

  const toggleAvailability = async () => {
    if (!token) return;
    setAvailabilityBusy(true); setPageError(null);
    try {
      const result = await updateHostAvailability(token, !hostAvailable);
      setHostAvailability(result);
      setHostAvailable(result.manualAvailable ?? result.available);
    } catch (error) { setPageError(getError(error)); } finally { setAvailabilityBusy(false); }
  };

  const saveAvailabilitySchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;
    setScheduleBusy(true); setPageError(null); setTelegramMessage(null);
    try {
      const result = await updateHostAvailabilitySchedule(token, availabilitySchedule);
      setHostAvailability(result);
      setHostAvailable(result.manualAvailable ?? result.available);
      setAvailabilitySchedule(result.schedule);
      setTelegramMessage("Recurring unavailable hours saved.");
    } catch (error) { setPageError(getError(error)); } finally { setScheduleBusy(false); }
  };

  const setScheduleDayEnabled = (dayOfWeek: number, enabled: boolean) => {
    setAvailabilitySchedule((current) => {
      const windows = current.windows.filter((window) => window.dayOfWeek !== dayOfWeek);
      if (enabled) windows.push({ dayOfWeek, startMinute: 60, endMinute: 480 });
      return { ...current, windows: windows.sort((a, b) => a.dayOfWeek - b.dayOfWeek) };
    });
  };

  const setScheduleTime = (dayOfWeek: number, field: "startMinute" | "endMinute", value: string) => {
    setAvailabilitySchedule((current) => ({
      ...current,
      windows: current.windows.map((window) => window.dayOfWeek === dayOfWeek ? { ...window, [field]: timeToMinute(value) } : window),
    }));
  };

  const rejectAllPending = async () => {
    if (!token || !meetings.some((meeting) => meeting.status === "pending")) return;
    setLoading(true); setPageError(null);
    try { await rejectPendingHostMeetings(token); await loadMeetings(); } catch (error) { setPageError(getError(error)); } finally { setLoading(false); }
  };

  const testTelegram = async () => {
    if (!token) return;
    setTelegramMessage(null); setPageError(null);
    try { await testHostTelegram(token); setTelegramMessage("Telegram test notification delivered."); } catch (error) { setPageError(getError(error)); }
  };

  const openMeetingDetails = async (meeting: HostMeeting) => {
    if (!token) return;
    try { setActiveMeeting(await getHostMeeting(meeting.roomId, token)); } catch (error) { setPageError(getError(error)); }
  };

  const endCall = async () => {
    if (!token || !activeMeeting) return;
    socketRef.current?.emit("call:end", { roomId: activeMeeting.roomId });
    await endHostMeeting(activeMeeting.roomId, token).catch(() => undefined);
    closeCall(); await loadMeetings();
  };

  const toggleTrack = (kind: "audio" | "video") => {
    const track = kind === "audio" ? streamRef.current?.getAudioTracks()[0] : streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    if (kind === "audio") setMicEnabled(track.enabled); else setCameraEnabled(track.enabled);
  };

  if (!token) return <main className="admin-meet-shell"><section className="admin-meet-card admin-meet-login"><span className="admin-meet-kicker">Private host access</span><h1>Admin meet</h1><p>Sign in to review visitor requests, join calls, and reply to live chats.</p><form onSubmit={login}><label htmlFor="admin-email">Email</label><input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required /><label htmlFor="admin-password">Password</label><input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />{loginError && <p className="admin-meet-error" role="alert">{loginError}</p>}<button className="admin-meet-primary" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"}</button></form><a href="/">Return to portfolio</a></section></main>;

  return (
    <main className="admin-meet-shell">
      <header className="admin-meet-header">
        <div><span className="admin-meet-kicker">Private host access</span><h1>Admin meet</h1><p>Accept a visitor video call or live chat request, then respond right here.</p></div>
        <div className="admin-meet-header-actions">
          <button className={`admin-meet-availability ${hostAvailable ? "is-available" : ""}`} type="button" onClick={() => void toggleAvailability()} disabled={availabilityBusy}><span className="admin-meet-availability-dot" />{availabilityBusy ? "Updating…" : hostAvailable ? "Available" : "Unavailable"}</button>
          <button className="admin-meet-quiet" type="button" onClick={() => void testTelegram()}>Test Telegram</button>
          <button className="admin-meet-quiet" type="button" onClick={() => void logout()}>Sign out</button>
        </div>
      </header>
      {pageError && <p className="admin-meet-error admin-meet-banner" role="alert">{pageError}</p>}
      {telegramMessage && <p className="admin-meet-success admin-meet-banner" role="status">{telegramMessage}</p>}
      <section className="admin-meet-card admin-meet-schedule-card">
        <div className="admin-meet-section-heading"><div><span className="admin-meet-kicker">Automatic hours</span><h2>Recurring unavailable schedule</h2><p className="admin-meet-muted">New call requests and accepts are blocked during these weekly hours.</p></div><span className={`admin-meet-schedule-status ${hostAvailability?.scheduleActive ? "is-active" : ""}`}>{hostAvailability?.scheduleActive ? "Unavailable now" : availabilitySchedule.enabled ? "Schedule enabled" : "Schedule off"}</span></div>
        <form className="admin-meet-schedule-form" onSubmit={saveAvailabilitySchedule}>
          <div className="admin-meet-schedule-topline"><label className="admin-meet-checkbox"><input type="checkbox" checked={availabilitySchedule.enabled} onChange={(event) => setAvailabilitySchedule((current) => ({ ...current, enabled: event.target.checked }))} /> Enable recurring unavailable hours</label><label>Timezone<input value={availabilitySchedule.timezone} onChange={(event) => setAvailabilitySchedule((current) => ({ ...current, timezone: event.target.value }))} placeholder="Asia/Kolkata" required /></label></div>
          <div className="admin-meet-schedule-list">{SCHEDULE_DAYS.map((day, dayOfWeek) => { const window = availabilitySchedule.windows.find((item) => item.dayOfWeek === dayOfWeek); return <div className="admin-meet-schedule-row" key={day}><label className="admin-meet-checkbox"><input type="checkbox" checked={Boolean(window)} onChange={(event) => setScheduleDayEnabled(dayOfWeek, event.target.checked)} />{day}</label><label>From<input type="time" value={window ? minuteToTime(window.startMinute) : "01:00"} onChange={(event) => setScheduleTime(dayOfWeek, "startMinute", event.target.value)} disabled={!window} /></label><label>Until<input type="time" value={window ? minuteToTime(window.endMinute) : "08:00"} onChange={(event) => setScheduleTime(dayOfWeek, "endMinute", event.target.value)} disabled={!window} /></label></div>; })}</div>
          <div className="admin-meet-schedule-footer"><p className="admin-meet-muted">Example: select a day and set <strong>01:00</strong> to <strong>08:00</strong>. Times use the selected timezone.</p><button className="admin-meet-primary" type="submit" disabled={scheduleBusy}>{scheduleBusy ? "Saving…" : "Save schedule"}</button></div>
        </form>
      </section>
      <div className="admin-meet-grid">
        <div className="admin-meet-queues">
          <section className="admin-meet-card">
            <div className="admin-meet-section-heading">
              <h2>Live chats</h2>
              <div className="admin-meet-section-actions">
                <button type="button" className="admin-meet-refresh" onClick={() => void loadMeetings()}>Refresh</button>
                <button type="button" className="admin-meet-refresh admin-meet-danger-quiet" onClick={() => void rejectAllPendingChats()} disabled={loading || !chats.some((chat) => chat.status === "pending")}>Reject pending</button>
              </div>
            </div>
            {chats.length === 0 ? (
              <p className="admin-meet-muted">No live chat requests yet.</p>
            ) : (
              <div className="admin-meet-list">
                {chats.map((chat) => {
                  const lastMessage = chat.messages[chat.messages.length - 1];
                  const unread = unreadChatRooms[chat.roomId] ?? 0;
                  const isSelected = activeChat?.roomId === chat.roomId;
                  return (
                    <article className={`admin-meet-request ${isSelected ? "is-selected" : ""}`} key={chat.roomId}>
                      <div>
                        <div className="admin-chat-item-title">
                          <strong>{chat.visitorName}</strong>
                          {chat.visitorOnline && <span className="admin-chat-online-pill">online</span>}
                          {unread > 0 && <span className="admin-chat-unread-pill">{unread} new</span>}
                        </div>
                        <span>{formatTime(chat.createdAt)} · {chat.status}</span>
                        {(lastMessage?.text || chat.visitorMessage) && (
                          <p>{lastMessage?.text || chat.visitorMessage}</p>
                        )}
                      </div>
                      <div className="admin-meet-actions">
                        {chat.status === "pending" && (
                          <>
                            <button type="button" className="admin-meet-primary" onClick={() => void acceptChat(chat)} disabled={loading}>Accept &amp; chat</button>
                            <button type="button" className="admin-meet-quiet" onClick={() => void rejectChat(chat)}>Reject</button>
                          </>
                        )}
                        {chat.status === "active" && (
                          <>
                            <button type="button" className="admin-meet-primary" onClick={() => void openChatRoom(chat)}>Open chat</button>
                            <button type="button" className="admin-meet-quiet admin-meet-danger-quiet" onClick={() => void endActiveChat(chat.roomId)}>End</button>
                          </>
                        )}
                        {chat.status !== "pending" && chat.status !== "active" && (
                          <button type="button" className="admin-meet-quiet" onClick={() => void openChatRoom(chat)}>Transcript</button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="admin-meet-card">
            <div className="admin-meet-section-heading"><h2>Video call requests</h2><div className="admin-meet-section-actions"><button type="button" className="admin-meet-refresh" onClick={() => void loadMeetings()}>Refresh</button><button type="button" className="admin-meet-refresh admin-meet-danger-quiet" onClick={() => void rejectAllPending()} disabled={loading || !meetings.some((meeting) => meeting.status === "pending")}>Reject pending</button></div></div>
            {meetings.length === 0 ? <p className="admin-meet-muted">No active visitor requests.</p> : <div className="admin-meet-list">{meetings.map((meeting) => <article className="admin-meet-request" key={meeting.roomId}><div><strong>{meeting.visitorName}</strong><span>{formatTime(meeting.createdAt)} · {meeting.status}</span>{meeting.visitorMessage && <p>{meeting.visitorMessage}</p>}</div><div className="admin-meet-actions">{meeting.status === "pending" && <><button type="button" className="admin-meet-primary" onClick={() => void accept(meeting)} disabled={loading || hostAvailability?.available === false}>Accept &amp; join</button><button type="button" className="admin-meet-quiet" onClick={() => void reject(meeting)}>Reject</button></>}{meeting.status === "accepted" && <><button type="button" className="admin-meet-primary" onClick={() => void startCall(meeting)} disabled={loading}>Join call</button><button type="button" className="admin-meet-quiet" onClick={() => void openMeetingDetails(meeting)}>Details</button></>}</div></article>)}</div>}
          </section>
        </div>

        {(activeChat || activeMeeting) && (
          <div className="admin-meet-workspace">
            {activeChat && (
              <section className="admin-meet-card admin-chat-room">
                <div className="admin-meet-section-heading">
                  <div>
                    <span className="admin-meet-kicker">
                      Live chat · {activeChat.visitorOnline ? "Visitor online" : "Visitor offline"}
                    </span>
                    <h2>{activeChat.visitorName}</h2>
                  </div>
                  <div className="admin-meet-actions">
                    <span className="admin-meet-status">{activeChat.status}</span>
                    {activeChat.status === "pending" && (
                      <button type="button" className="admin-meet-primary" onClick={() => void acceptChat(activeChat)} disabled={loading}>
                        Accept &amp; chat
                      </button>
                    )}
                    {activeChat.status === "active" && (
                      <button type="button" className="admin-meet-end-pill" onClick={() => void endActiveChat(activeChat.roomId)} disabled={loading}>
                        End chat
                      </button>
                    )}
                    <button type="button" className="admin-meet-refresh" onClick={() => setActiveChat(null)}>
                      Close
                    </button>
                  </div>
                </div>

                <div className="admin-chat-messages" role="log" aria-live="polite">
                  {activeChat.messages.length === 0 ? (
                    <p className="admin-meet-muted">No messages yet. Say hello to {activeChat.visitorName}.</p>
                  ) : (
                    activeChat.messages.map((msg) => (
                      <div className={`admin-chat-bubble-row is-${msg.sender}`} key={msg.id}>
                        <div className={`admin-chat-bubble is-${msg.sender}`}>
                          <div className="admin-chat-bubble-meta">
                            <span>{msg.sender === "host" ? "YOU" : activeChat.visitorName}</span>
                            <time dateTime={msg.createdAt}>{formatTime(msg.createdAt)}</time>
                          </div>
                          <p>{msg.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                  {visitorTyping && <div className="admin-chat-typing">{activeChat.visitorName} is typing…</div>}
                  <div ref={chatMessagesEndRef} />
                </div>

                {activeChat.status === "active" ? (
                  <form className="admin-chat-composer" onSubmit={sendChatReply}>
                    <textarea
                      value={chatDraft}
                      onChange={(event) => handleChatDraftChange(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void sendChatReply();
                        }
                      }}
                      placeholder={`Reply to ${activeChat.visitorName}… (Enter to send)`}
                      maxLength={2000}
                      rows={2}
                      disabled={chatSending}
                    />
                    <button type="submit" className="admin-meet-primary" disabled={chatSending || !chatDraft.trim()}>
                      {chatSending ? "Sending…" : "Send"}
                    </button>
                  </form>
                ) : (
                  <p className="admin-meet-muted admin-chat-closed-note">
                    {activeChat.status === "pending"
                      ? "Accept this chat request to start replying live."
                      : `This chat is ${activeChat.status}.`}
                  </p>
                )}
              </section>
            )}

            {activeMeeting && <section className="admin-meet-card admin-meet-room"><div className="admin-meet-section-heading"><div><span className="admin-meet-kicker">Live room</span><h2>{activeMeeting.visitorName}</h2></div><span className="admin-meet-status">{connectionState}</span></div><div className="admin-meet-videos"><video ref={remoteVideoRef} autoPlay playsInline className="admin-meet-video" /><video ref={localVideoRef} autoPlay muted playsInline className="admin-meet-video admin-meet-video-local" /></div><div className="admin-meet-controls"><button type="button" onClick={() => toggleTrack("audio")}>{micEnabled ? "Mute mic" : "Unmute mic"}</button><button type="button" onClick={() => toggleTrack("video")}>{cameraEnabled ? "Turn camera off" : "Turn camera on"}</button><button type="button" className="admin-meet-end" onClick={() => void endCall()}>End call</button></div></section>}
          </div>
        )}
      </div>
    </main>
  );
};

export default AdminMeetPage;
