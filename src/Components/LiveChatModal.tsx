import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { MdClose, MdSend } from "react-icons/md";
import catFlowersGif from "../assets/gifs/cat-flowers-cat-flower.gif";
import catLikeGif from "../assets/gifs/cat-like.gif";
import flowersCatGif from "../assets/gifs/elgatitolover-elgatito-flowers.gif";
import glaringCatGif from "../assets/gifs/glaring-cat.gif";
import {
  cancelChatSession,
  createChatSession,
  endVisitorChatSession,
  getChatStatus,
  getVisitorChatSession,
  sendVisitorChatMessage,
  type ChatMessage,
  type ChatStatus,
} from "../services/liveChatApi";
import {
  getAvailability,
  getSocketUrl,
  type Availability,
  VideoCallApiError,
} from "../services/videoCallApi";
import "./LiveChatModal.css";

type ModalStage = "form" | "waiting" | "chat" | "finished";
type EndReason = "rejected" | "cancelled" | "ended" | "expired" | "timeout";

type LiveChatModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSessionBadgeChange?: (badge: { active: boolean; unread: number }) => void;
};

const WAITING_LIMIT_MS = 7 * 60 * 1000;
const POLL_INTERVAL_MS = 4000;
const TOKEN_KEY = "portfolio-live-chat-token";
const ROOM_KEY = "portfolio-live-chat-room";
const socketUrl = getSocketUrl();

const QUICK_STARTERS = [
  "Hey Abhinav! Loved your portfolio.",
  "Interested in hiring / collaborating.",
  "Quick question about one of your builds.",
];

function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatMessageTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function friendlyError(error: unknown): string {
  if (!(error instanceof VideoCallApiError)) return "Something went wrong. Please try again.";
  if (error.code === "validation_error") return "Please check your name and message and try again.";
  if (error.code === "duplicate_pending") return "You already have a pending chat request in this browser.";
  if (error.code === "rate_limited") return "Too many requests. Please wait a moment before trying again.";
  if (error.code === "host_unavailable" || error.code === "queue_full") {
    return "Abhinav is unavailable for live chat right now.";
  }
  if (error.status === 401 || error.status === 403 || error.status === 404) {
    return "This chat session has expired. Start a new chat below.";
  }
  return error.message;
}

function mergeMessages(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const seen = new Set(existing.map((m) => m.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

const LiveChatModal = ({ isOpen, onClose, onSessionBadgeChange }: LiveChatModalProps) => {
  const [stage, setStage] = useState<ModalStage>("form");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [initialMessage, setInitialMessage] = useState("");
  const [draft, setDraft] = useState("");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [status, setStatus] = useState<ChatStatus>("pending");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [waitingStartedAt, setWaitingStartedAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(WAITING_LIMIT_MS);
  const [hostOnline, setHostOnline] = useState(false);
  const [hostTyping, setHostTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [endReason, setEndReason] = useState<EndReason | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const roomRef = useRef<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const isOpenRef = useRef(isOpen);
  const messagesRef = useRef<ChatMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<number | undefined>(undefined);
  const hostTypingTimeoutRef = useRef<number | undefined>(undefined);
  const restoredRef = useRef(false);

  isOpenRef.current = isOpen;
  messagesRef.current = messages;

  const disconnectSocket = useCallback(() => {
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (hostTypingTimeoutRef.current) window.clearTimeout(hostTypingTimeoutRef.current);
    socketRef.current?.disconnect();
    socketRef.current = null;
    setHostOnline(false);
    setHostTyping(false);
  }, []);

  const clearStoredSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(ROOM_KEY);
  }, []);

  const finishChat = useCallback(
    (reason: EndReason) => {
      disconnectSocket();
      clearStoredSession();
      setEndReason(reason);
      setUnreadCount(0);
      setStage("finished");
    },
    [clearStoredSession, disconnectSocket],
  );

  useEffect(() => {
    const active = stage === "waiting" || stage === "chat";
    onSessionBadgeChange?.({ active, unread: isOpen ? 0 : unreadCount });
  }, [isOpen, onSessionBadgeChange, stage, unreadCount]);

  useEffect(() => {
    if (isOpen) setUnreadCount(0);
  }, [isOpen]);

  const connectChatSocket = useCallback(
    (targetRoom: string, token: string) => {
      if (socketRef.current && roomRef.current === targetRoom && socketRef.current.connected) return;
      disconnectSocket();

      const socket = io(socketUrl || undefined, {
        auth: { role: "visitor", kind: "chat", roomId: targetRoom, visitorToken: token },
      });
      socketRef.current = socket;

      socket.on("connect", () => {
        socket.emit(
          "chat:join",
          { roomId: targetRoom },
          (response: { ok?: boolean; data?: { status: ChatStatus; messages?: ChatMessage[] }; error?: { message?: string } }) => {
            if (response?.ok === false) {
              setError(response.error?.message || "Could not connect to the live chat room.");
              return;
            }
            if (response?.data) {
              setStatus(response.data.status);
              if (response.data.messages) {
                setMessages((prev) => mergeMessages(prev, response.data!.messages!));
              }
              if (response.data.status === "active") setStage("chat");
            }
          },
        );
      });

      socket.on("chat:history", (payload: { messages?: ChatMessage[] }) => {
        if (payload.messages) {
          setMessages((prev) => mergeMessages(prev, payload.messages!));
        }
      });

      socket.on("chat:status", (payload: { status: ChatStatus }) => {
        setStatus(payload.status);
        if (payload.status === "active") {
          setError(null);
          setStage("chat");
        } else if (["rejected", "cancelled", "ended", "expired"].includes(payload.status)) {
          finishChat(payload.status as EndReason);
        }
      });

      socket.on("chat:accepted", () => {
        setStatus("active");
        setError(null);
        setStage("chat");
      });

      socket.on("chat:rejected", () => finishChat("rejected"));
      socket.on("chat:expired", () => finishChat("expired"));
      socket.on("chat:cancelled", () => finishChat("cancelled"));
      socket.on("chat:ended", () => finishChat("ended"));

      socket.on("chat:peer-joined", (payload: { role?: string }) => {
        if (payload.role === "host") setHostOnline(true);
      });

      socket.on("chat:peer-disconnected", (payload: { role?: string }) => {
        if (payload.role === "host") {
          setHostOnline(false);
          setHostTyping(false);
        }
      });

      socket.on("chat:typing", (payload: { role?: string; isTyping?: boolean }) => {
        if (payload.role !== "host") return;
        const activeTyping = Boolean(payload.isTyping);
        setHostTyping(activeTyping);
        if (hostTypingTimeoutRef.current) window.clearTimeout(hostTypingTimeoutRef.current);
        if (activeTyping) {
          hostTypingTimeoutRef.current = window.setTimeout(() => setHostTyping(false), 3500);
        }
      });

      socket.on("chat:message", (payload: { message?: ChatMessage }) => {
        if (!payload.message) return;
        setHostTyping(false);
        const alreadySeen = messagesRef.current.some((m) => m.id === payload.message!.id);
        setMessages((prev) => mergeMessages(prev, [payload.message!]));
        if (!alreadySeen && payload.message.sender === "host" && !isOpenRef.current) {
          setUnreadCount((count) => count + 1);
        }
      });
    },
    [disconnectSocket, finishChat],
  );

  // Restore active or pending chat session from sessionStorage once on mount
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;

    const savedRoom = sessionStorage.getItem(ROOM_KEY);
    const savedToken = sessionStorage.getItem(TOKEN_KEY);
    if (!savedRoom || !savedToken) return;

    void getVisitorChatSession(savedRoom, savedToken)
      .then((session) => {
        if (["rejected", "cancelled", "ended", "expired"].includes(session.status)) {
          clearStoredSession();
          return;
        }
        roomRef.current = session.roomId;
        tokenRef.current = savedToken;
        setRoomId(session.roomId);
        setVisitorName(session.visitorName);
        setStatus(session.status);
        setMessages(session.messages);
        setWaitingStartedAt(new Date(session.createdAt).getTime());
        setStage(session.status === "active" ? "chat" : "waiting");
        connectChatSocket(session.roomId, savedToken);
      })
      .catch(() => {
        clearStoredSession();
      });
  }, [clearStoredSession, connectChatSocket]);

  useEffect(() => () => disconnectSocket(), [disconnectSocket]);

  const refreshAvailability = useCallback(async () => {
    setAvailabilityLoading(true);
    try {
      setAvailability(await getAvailability());
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setAvailabilityLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void refreshAvailability();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose, refreshAvailability]);

  // Polling fallback while waiting or chatting so status transitions and messages never get missed
  useEffect(() => {
    if ((stage !== "waiting" && stage !== "chat") || !roomId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const token = tokenRef.current;
        if (token) {
          const session = await getVisitorChatSession(roomId, token);
          if (cancelled) return;
          setStatus(session.status);
          if (session.messages.length > 0) {
            const seen = new Set(messagesRef.current.map((m) => m.id));
            const newHostMessages = session.messages.filter((m) => !seen.has(m.id) && m.sender === "host");
            if (newHostMessages.length > 0 && !isOpenRef.current) {
              setUnreadCount((count) => count + newHostMessages.length);
            }
            setMessages((prev) => mergeMessages(prev, session.messages));
          }
          if (session.status === "active" && stage === "waiting") {
            setError(null);
            setStage("chat");
          } else if (["rejected", "cancelled", "ended", "expired"].includes(session.status)) {
            finishChat(session.status as EndReason);
          }
          return;
        }

        const next = await getChatStatus(roomId);
        if (cancelled) return;
        setStatus(next.status);
        if (next.status === "active" && stage === "waiting") {
          setError(null);
          setStage("chat");
        } else if (["rejected", "cancelled", "ended", "expired"].includes(next.status)) {
          finishChat(next.status as EndReason);
        }
      } catch (cause) {
        if (!cancelled && cause instanceof VideoCallApiError && cause.status === 404) {
          finishChat("expired");
        }
      }
    };
    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [finishChat, roomId, stage]);

  useEffect(() => {
    if (stage !== "waiting" || !waitingStartedAt) return;
    setRemaining(WAITING_LIMIT_MS - (Date.now() - waitingStartedAt));
    const timer = window.setInterval(() => {
      setRemaining(WAITING_LIMIT_MS - (Date.now() - waitingStartedAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, waitingStartedAt]);

  useEffect(() => {
    if (isOpen && stage === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [hostTyping, isOpen, messages, stage]);

  const submitStartChat = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = visitorName.trim();
    const message = initialMessage.trim();
    if (name.length < 1 || name.length > 80) {
      setError("Please enter your name (1–80 characters).");
      return;
    }
    if (message.length > 500) {
      setError("Your opening message must be 500 characters or fewer.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const created = await createChatSession(name, message || undefined);
      sessionStorage.setItem(TOKEN_KEY, created.visitorToken);
      sessionStorage.setItem(ROOM_KEY, created.roomId);
      tokenRef.current = created.visitorToken;
      roomRef.current = created.roomId;
      setRoomId(created.roomId);
      setStatus(created.status);
      setMessages(created.messages);
      setWaitingStartedAt(Date.now());
      setRemaining(WAITING_LIMIT_MS);
      setEndReason(null);
      setStage("waiting");
      connectChatSocket(created.roomId, created.visitorToken);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  const cancelRequest = async () => {
    const room = roomRef.current;
    const token = tokenRef.current;
    if (!room || !token) {
      finishChat("cancelled");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await cancelChatSession(room, token);
      finishChat("cancelled");
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  const endLiveChat = async () => {
    const room = roomRef.current;
    const token = tokenRef.current;
    if (!room || !token) {
      finishChat("ended");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (socketRef.current?.connected) {
        await new Promise<void>((resolve, reject) => {
          socketRef.current!.emit("chat:end", { roomId: room }, (res: { ok?: boolean; error?: { message?: string } }) => {
            if (res?.ok === false) reject(new Error(res.error?.message || "Failed to end chat"));
            else resolve();
          });
        });
      } else {
        await endVisitorChatSession(room, token);
      }
      finishChat("ended");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : friendlyError(cause));
    } finally {
      setBusy(false);
    }
  };

  const emitTyping = (isTyping: boolean) => {
    const socket = socketRef.current;
    const room = roomRef.current;
    if (!socket?.connected || !room || stage !== "chat") return;
    socket.emit("chat:typing", { roomId: room, isTyping });
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    emitTyping(value.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (value.trim().length > 0) {
      typingTimeoutRef.current = window.setTimeout(() => emitTyping(false), 1800);
    }
  };

  const sendMessage = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const text = draft.trim();
    const room = roomRef.current;
    const token = tokenRef.current;
    if (!text || !room || !token || sending || stage !== "chat") return;
    if (text.length > 2000) {
      setError("Message must be 2000 characters or fewer.");
      return;
    }

    setSending(true);
    setError(null);
    emitTyping(false);

    try {
      let sent: ChatMessage;
      if (socketRef.current?.connected) {
        sent = await new Promise<ChatMessage>((resolve, reject) => {
          socketRef.current!.emit(
            "chat:message",
            { roomId: room, text },
            (res: { ok?: boolean; data?: { message: ChatMessage }; error?: { message?: string } }) => {
              if (res?.ok === false || !res?.data?.message) {
                reject(new Error(res?.error?.message || "Could not send message."));
              } else {
                resolve(res.data.message);
              }
            },
          );
        });
      } else {
        const res = await sendVisitorChatMessage(room, token, text);
        sent = res.message;
      }
      setMessages((prev) => mergeMessages(prev, [sent]));
      setDraft("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : friendlyError(cause));
    } finally {
      setSending(false);
    }
  };

  const resetToForm = () => {
    disconnectSocket();
    clearStoredSession();
    roomRef.current = null;
    tokenRef.current = null;
    setRoomId(null);
    setMessages([]);
    setDraft("");
    setInitialMessage("");
    setError(null);
    setEndReason(null);
    setStage("form");
    void refreshAvailability();
  };

  if (!isOpen) return null;

  const unavailable = availability?.available === false;

  return (
    <div
      className="live-chat-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="live-chat-modal" role="dialog" aria-modal="true" aria-labelledby="live-chat-heading">
        <div className="live-chat-topbar">
          <div className="live-chat-identity">
            <span className={`live-chat-dot ${availability?.available ? "is-live" : ""}`} aria-hidden="true" />
            <div>
              <p className="live-chat-eyebrow">LIVE CHAT // DIRECT LINE</p>
              <h2 id="live-chat-heading">
                {stage === "chat" ? "Chatting with Abhinav" : "Say hi to Abhinav."}
              </h2>
            </div>
          </div>
          <div className="live-chat-topbar-actions">
            {stage === "chat" && (
              <button
                type="button"
                className="live-chat-end-btn"
                onClick={() => void endLiveChat()}
                disabled={busy}
              >
                {busy ? "Ending…" : "End chat"}
              </button>
            )}
            <button
              type="button"
              className="live-chat-close-btn"
              onClick={onClose}
              aria-label="Minimize live chat popup"
              title="Minimize (chat stays open)"
            >
              <MdClose aria-hidden="true" />
            </button>
          </div>
        </div>

        {stage === "form" && (
          <div className="live-chat-body">
            <div className="live-chat-intro-card">
              <img
                src={unavailable ? glaringCatGif : catFlowersGif}
                alt={unavailable ? "Cat glaring while Abhinav is away" : "Cute cat holding flowers"}
                className="live-chat-gif"
              />
              <div>
                <strong>
                  {availabilityLoading
                    ? "Checking if Abhinav is around…"
                    : unavailable
                      ? "Abhinav is unavailable right now"
                      : "Abhinav is online for a quick chat"}
                </strong>
                <p>
                  {unavailable
                    ? "Live chat requests are paused right now. You can still send an email directly."
                    : "Drop your name & message — Abhinav gets an instant Telegram ping and replies live right here."}
                </p>
              </div>
            </div>

            {unavailable ? (
              <div className="live-chat-unavailable-actions">
                <a
                  href="mailto:avhinaaw@gmail.com?subject=Hey%20Abhinav!"
                  className="live-chat-primary-btn"
                >
                  Email avhinaaw@gmail.com ↗
                </a>
              </div>
            ) : (
              <form className="live-chat-form" onSubmit={submitStartChat}>
                <label htmlFor="live-chat-name">
                  Your name <span>*</span>
                </label>
                <input
                  id="live-chat-name"
                  value={visitorName}
                  onChange={(event) => setVisitorName(event.target.value)}
                  placeholder="Alex from Acme"
                  maxLength={80}
                  autoComplete="name"
                  required
                />

                <label htmlFor="live-chat-message">
                  Message <small>Optional</small>
                </label>
                <div className="live-chat-starters" aria-label="Quick message starters">
                  {QUICK_STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      className="live-chat-starter-chip"
                      onClick={() => setInitialMessage(starter)}
                    >
                      {starter}
                    </button>
                  ))}
                </div>
                <textarea
                  id="live-chat-message"
                  value={initialMessage}
                  onChange={(event) => setInitialMessage(event.target.value)}
                  placeholder="Hey Abhinav! Wanted to say hi and ask about…"
                  maxLength={500}
                  rows={3}
                />

                {error && (
                  <p className="live-chat-error" role="alert">
                    {error}
                  </p>
                )}

                <div className="live-chat-form-actions">
                  <button type="button" className="live-chat-quiet-btn" onClick={onClose}>
                    Cancel
                  </button>
                  <button type="submit" className="live-chat-primary-btn" disabled={busy || availabilityLoading}>
                    {busy ? "Notifying Abhinav…" : "Ping Abhinav & open chat"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {stage === "waiting" && (
          <div className="live-chat-waiting">
            <div className="live-chat-waiting-head">
              <img src={flowersCatGif} alt="Cat holding flowers while waiting" className="live-chat-gif live-chat-gif--lg" />
              <div>
                <span className="live-chat-kicker">Telegram ping sent</span>
                <h3>Waiting for Abhinav to join…</h3>
                <p>
                  Thanks, <strong>{visitorName || "friend"}</strong>. Once Abhinav accepts in his admin panel, this window switches straight to live chat.
                </p>
              </div>
            </div>

            {messages.length > 0 && (
              <div className="live-chat-opening-preview">
                <span>Your opening note</span>
                <p>{messages[0].text}</p>
              </div>
            )}

            <div className="live-chat-waiting-meta">
              <span className="live-chat-countdown" aria-live="polite">
                {remaining > 0 ? `${formatCountdown(remaining)} remaining` : "Request window elapsed"}
              </span>
              <span className="live-chat-status-pill">Status: {status}</span>
            </div>

            {error && (
              <p className="live-chat-error" role="alert">
                {error}
              </p>
            )}

            <div className="live-chat-waiting-actions">
              <button
                type="button"
                className="live-chat-quiet-btn"
                onClick={() => void cancelRequest()}
                disabled={busy}
              >
                {busy ? "Cancelling…" : remaining > 0 ? "Cancel request" : "Leave waiting room"}
              </button>
            </div>
          </div>
        )}

        {stage === "chat" && (
          <div className="live-chat-room">
            <div className="live-chat-room-status">
              <div className="live-chat-room-status-left">
                <img src={catLikeGif} alt="Cute cat giving a like" className="live-chat-room-gif" />
                <span>{hostOnline ? "Abhinav is in the room" : "Connected · Abhinav can reply anytime"}</span>
              </div>
              <span>LIVE</span>
            </div>

            <div className="live-chat-messages" role="log" aria-live="polite" aria-label="Live chat messages">
              {messages.length === 0 ? (
                <div className="live-chat-empty">
                  <img src={catLikeGif} alt="Cute cat giving a like" className="live-chat-gif live-chat-gif--lg" />
                  <p>Abhinav accepted your chat! Send a message below to kick off the conversation.</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`live-chat-bubble-row is-${msg.sender}`}>
                    <div className={`live-chat-bubble is-${msg.sender}`}>
                      <div className="live-chat-bubble-meta">
                        <span>{msg.sender === "host" ? "ABHINAV" : visitorName || "YOU"}</span>
                        <time dateTime={msg.createdAt}>{formatMessageTime(msg.createdAt)}</time>
                      </div>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))
              )}

              {hostTyping && (
                <div className="live-chat-typing" aria-live="polite">
                  Abhinav is typing…
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {error && (
              <p className="live-chat-error" role="alert">
                {error}
              </p>
            )}

            <form className="live-chat-composer" onSubmit={sendMessage}>
              <textarea
                value={draft}
                onChange={(event) => handleDraftChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="Write a message… (Enter to send)"
                maxLength={2000}
                rows={2}
                disabled={sending}
              />
              <button
                type="submit"
                className="live-chat-send-btn"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
              >
                <MdSend aria-hidden="true" />
              </button>
            </form>
          </div>
        )}

        {stage === "finished" && (
          <div className="live-chat-finished">
            <div className="live-chat-waiting-head">
              <img src={flowersCatGif} alt="Cute cat waving goodbye" className="live-chat-gif live-chat-gif--lg" />
              <div>
                <span className="live-chat-kicker">Chat closed</span>
                <h3>
                  {endReason === "rejected"
                    ? "Abhinav couldn’t chat right now."
                    : endReason === "expired" || endReason === "timeout"
                      ? "The waiting window expired."
                      : endReason === "cancelled"
                        ? "Chat request cancelled."
                        : "The live chat has ended."}
                </h3>
                <p>Thanks for stopping by! You can start a new chat anytime or send an email.</p>
              </div>
            </div>

            {messages.length > 0 && (
              <div className="live-chat-transcript">
                {messages.map((msg) => (
                  <div key={msg.id} className={`live-chat-bubble-row is-${msg.sender}`}>
                    <div className={`live-chat-bubble is-${msg.sender}`}>
                      <div className="live-chat-bubble-meta">
                        <span>{msg.sender === "host" ? "ABHINAV" : visitorName || "YOU"}</span>
                        <time dateTime={msg.createdAt}>{formatMessageTime(msg.createdAt)}</time>
                      </div>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="live-chat-form-actions">
              <button type="button" className="live-chat-quiet-btn" onClick={onClose}>
                Close
              </button>
              <button type="button" className="live-chat-primary-btn" onClick={resetToForm}>
                Start a new chat
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default LiveChatModal;
