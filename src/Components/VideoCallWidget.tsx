import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { useBlackholePresence } from "../hooks/useBlackholePresence";
import {
  MdCallEnd,
  MdClose,
  MdMailOutline,
  MdMic,
  MdMicOff,
  MdVideocam,
  MdVideocamOff,
  MdVideoCall,
} from "react-icons/md";
import flowersCatGif from "../assets/gifs/elgatitolover-elgatito-flowers.gif";
import catFlowersGif from "../assets/gifs/cat-flowers-cat-flower.gif";
import glaringCatGif from "../assets/gifs/glaring-cat.gif";
import {
  cancelMeeting,
  createMeeting,
  getAvailability,
  getIceServers,
  getIceServersWithFallback,
  getMeetingStatus,
  getSocketUrl,
  type Availability,
  type MeetingStatus,
  type PublicMeetingStatus,
  VideoCallApiError,
} from "../services/videoCallApi";
import "./VideoCallWidget.css";

type WidgetState = "closed" | "form" | "waiting" | "call" | "finished";
type CallEndReason = "rejected" | "cancelled" | "ended" | "expired" | "timeout" | "error";
type SignalDescription = { type: "offer" | "answer"; sdp: string };
type SignalCandidate = RTCIceCandidateInit;
type StatusPayload = PublicMeetingStatus & { reason?: string | null };

const WAITING_LIMIT_MS = 7 * 60 * 1000;
const POLL_INTERVAL_MS = 4000;
const tokenKey = "portfolio-video-call-token";
const roomKey = "portfolio-video-call-room";
const socketUrl = getSocketUrl();

const CALL_TOPICS = [
  "Hiring / full-time role fit 💼",
  "Freelance / product build 🚀",
  "Quick 5-min tech vibe check ☕",
  "Collab on AI / Web3 / n8n ⚡",
];

function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function friendlyError(error: unknown): string {
  if (!(error instanceof VideoCallApiError)) return "Something went wrong. Please try again.";
  if (error.code === "validation_error") return "Please check your name and message and try again.";
  if (error.code === "duplicate_pending") return "You already have a pending call request in this browser.";
  if (error.code === "rate_limited") return "Too many requests. Please wait a moment before trying again.";
  if (error.code === "host_unavailable" || error.code === "queue_full") return "Abhinav is unavailable for a call right now.";
  if (error.status === 401 || error.status === 403) return "This call request is no longer authorized. Please start a new request.";
  return error.message;
}

function statusLabel(status: MeetingStatus): string {
  return status === "in_progress" ? "In progress" : status.charAt(0).toUpperCase() + status.slice(1);
}

const VideoCallWidget = () => {
  const [state, setState] = useState<WidgetState>("closed");
  const [isOpen, setIsOpen] = useState(false);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [visitorMessage, setVisitorMessage] = useState("");
  const [meeting, setMeeting] = useState<PublicMeetingStatus | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [status, setStatus] = useState<MeetingStatus>("pending");
  const [waitingStartedAt, setWaitingStartedAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(WAITING_LIMIT_MS);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [connectionState, setConnectionState] = useState("Preparing your call…");
  const [endReason, setEndReason] = useState<CallEndReason | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const roomRef = useRef<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const startedRoomRef = useRef<string | null>(null);
  const callGenerationRef = useRef(0);
  const connectedReportedRef = useRef(false);
  const remoteStreamRef = useRef<MediaStream | null>(null);

  const cleanupCall = useCallback(() => {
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
    pendingCandidatesRef.current = [];
    remoteStreamRef.current = null;
    startedRoomRef.current = null;
  }, []);

  const finish = useCallback((reason: CallEndReason) => {
    cleanupCall();
    sessionStorage.removeItem(tokenKey);
    sessionStorage.removeItem(roomKey);
    setEndReason(reason);
    setState("finished");
  }, [cleanupCall]);

  const send = useCallback((event: string, payload: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (!socket || !socket.connected) return;
    socket.emit(event, payload);
  }, []);

  const handleRemoteDescription = useCallback(async (description: SignalDescription) => {
    const peer = peerRef.current;
    const room = roomRef.current;
    if (!peer || !room) return;
    try {
      await peer.setRemoteDescription(description);
      for (const candidate of pendingCandidatesRef.current.splice(0)) await peer.addIceCandidate(candidate);
      if (description.type === "offer") {
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        send("call:answer", { roomId: room, sdp: { type: answer.type, sdp: answer.sdp } });
      }
    } catch (cause) {
      setError(`Unable to apply call signaling: ${cause instanceof Error ? cause.message : "remote description failed"}`);
      setConnectionState("Signaling failed");
    }
  }, [send]);

  const startCall = useCallback(async (targetRoom: string, token: string) => {
    if (startedRoomRef.current === targetRoom && peerRef.current) return;
    cleanupCall();
    startedRoomRef.current = targetRoom;
    const generation = callGenerationRef.current;
    try {
      setConnectionState("Requesting camera and microphone…");
      const [media, ice] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: true, audio: true }),
        getIceServers(targetRoom, token),
      ]);
      if (generation !== callGenerationRef.current) { media.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = media;
      if (localVideoRef.current) localVideoRef.current.srcObject = media;
      const peer = new RTCPeerConnection({ iceServers: getIceServersWithFallback(ice.iceServers) });
      peerRef.current = peer;
      media.getTracks().forEach((track) => peer.addTrack(track, media));
      peer.ontrack = (event) => {
        if (generation !== callGenerationRef.current) return;
        const remote = event.streams[0] || remoteStreamRef.current || new MediaStream();
        if (!event.streams[0]) remote.addTrack(event.track);
        remoteStreamRef.current = remote;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remote;
          void remoteVideoRef.current.play().catch(() => setError("Click the video area to start remote audio/video playback."));
        }
        setConnectionState("Remote video connected");
      };
      peer.onicecandidate = (event) => { if (event.candidate) send("call:ice-candidate", { roomId: targetRoom, candidate: event.candidate.toJSON() }); };
      peer.onconnectionstatechange = () => {
        const next = peer.connectionState;
        setConnectionState(next === "connected" ? "Connected" : next === "failed" ? "Connection failed" : next);
        if (next === "connected" && !connectedReportedRef.current) { connectedReportedRef.current = true; send("call:connected", { roomId: targetRoom }); }
        if (next === "failed") { setError("The network connection failed. A TURN server may be needed behind some firewalls."); send("call:connection-failed", { roomId: targetRoom, reason: "ice_failed" }); }
      };
      const socket = io(socketUrl || undefined, { auth: { role: "visitor", roomId: targetRoom, visitorToken: token } });
      socketRef.current = socket;
      socket.on("connect", () => {
        setConnectionState("Waiting for Abhinav to join…");
        socket.emit("meeting:join", { roomId: targetRoom }, (response: { ok?: boolean; error?: { message?: string } }) => {
          if (response?.ok === false) {
            setError(response.error?.message || "The visitor could not join the call room.");
            setConnectionState("Room join failed");
            return;
          }
          socket.emit("call:ready", { roomId: targetRoom }, (readyResponse: { ok?: boolean; error?: { message?: string } }) => {
            if (readyResponse?.ok === false) {
              setError(readyResponse.error?.message || "The visitor could not announce call readiness.");
              setConnectionState("Call setup failed");
            }
          });
        });
      });
      socket.on("meeting:status", (payload: StatusPayload) => {
        setStatus(payload.status);
        if (payload.status === "ended") finish("ended");
      });
      socket.on("call:begin", () => setConnectionState("Connecting video…"));
      socket.on("call:offer", (payload: { sdp: SignalDescription }) => { void handleRemoteDescription(payload.sdp); });
      socket.on("call:ice-candidate", (payload: { candidate: SignalCandidate }) => {
        if (peer.remoteDescription) void peer.addIceCandidate(payload.candidate).catch(() => setError("A network candidate could not be added."));
        else pendingCandidatesRef.current.push(payload.candidate);
      });
      socket.on("call:peer-disconnected", () => finish("ended"));
      socket.on("call:ended", () => finish("ended"));
      socket.on("call:error", () => setConnectionState("The call connection needs to be retried."));
    } catch (cause) {
      cleanupCall();
      setError(cause instanceof DOMException && cause.name === "NotAllowedError" ? "Camera and microphone permission are required to join the call." : cause instanceof DOMException && cause.name === "NotFoundError" ? "No camera or microphone was found." : friendlyError(cause));
      setState("waiting");
    }
  }, [cleanupCall, finish, handleRemoteDescription, send]);

  useEffect(() => () => cleanupCall(), [cleanupCall]);

  useEffect(() => {
    if (streamRef.current && localVideoRef.current && localVideoRef.current.srcObject !== streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
    }
    if (remoteStreamRef.current && remoteVideoRef.current && remoteVideoRef.current.srcObject !== remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
      void remoteVideoRef.current.play().catch(() => setError("Click the video area to start remote audio/video playback."));
    }
  }, [state]);

  const refreshAvailability = useCallback(async () => {
    setAvailabilityLoading(true);
    try { setAvailability(await getAvailability()); } catch (cause) { setError(friendlyError(cause)); } finally { setAvailabilityLoading(false); }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void refreshAvailability();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    document.body.classList.add("video-call-modal-open");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("video-call-modal-open");
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, refreshAvailability]);

  useEffect(() => {
    if (state !== "waiting" || !roomId) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const next = await getMeetingStatus(roomId);
        if (cancelled) return;
        setMeeting(next); setStatus(next.status);
        if (next.status === "accepted" || next.status === "in_progress") {
          setState("call");
          const token = tokenRef.current;
          if (token) void startCall(roomId, token);
        } else if (["rejected", "cancelled", "ended", "expired"].includes(next.status)) finish(next.status as CallEndReason);
      } catch (cause) { if (!cancelled) setError(friendlyError(cause)); }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [finish, roomId, startCall, state]);

  useEffect(() => {
    if (state !== "waiting" || !waitingStartedAt) return;
    const timer = window.setInterval(() => setRemaining(WAITING_LIMIT_MS - (Date.now() - waitingStartedAt)), 1000);
    return () => window.clearInterval(timer);
  }, [state, waitingStartedAt]);

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = visitorName.trim();
    const message = visitorMessage.trim();
    if (name.length < 1 || name.length > 80) { setError("Please enter your name (1–80 characters)."); return; }
    if (message.length > 500) { setError("Your message must be 500 characters or fewer."); return; }
    setBusy(true); setError(null);
    try {
      const created = await createMeeting(name, message);
      sessionStorage.setItem(tokenKey, created.visitorToken);
      sessionStorage.setItem(roomKey, created.roomId);
      tokenRef.current = created.visitorToken; roomRef.current = created.roomId;
      setRoomId(created.roomId); setStatus(created.status); setWaitingStartedAt(Date.now()); setRemaining(WAITING_LIMIT_MS); setState("waiting");
    } catch (cause) { setError(friendlyError(cause)); } finally { setBusy(false); }
  };

  const cancelRequest = async () => {
    const room = roomRef.current; const token = tokenRef.current;
    if (!room || !token) { finish("cancelled"); return; }
    setBusy(true); setError(null);
    try { await cancelMeeting(room, token); finish("cancelled"); sessionStorage.removeItem(tokenKey); sessionStorage.removeItem(roomKey); }
    catch (cause) { setError(friendlyError(cause)); } finally { setBusy(false); }
  };

  const endCall = () => { if (roomRef.current) send("call:end", { roomId: roomRef.current }); finish("ended"); };
  const toggleMic = () => { const track = streamRef.current?.getAudioTracks()[0]; if (track) { track.enabled = !track.enabled; setMicEnabled(track.enabled); } };
  const toggleCamera = () => { const track = streamRef.current?.getVideoTracks()[0]; if (track) { track.enabled = !track.enabled; setCameraEnabled(track.enabled); } };
  const reset = () => { cleanupCall(); setMeeting(null); setRoomId(null); roomRef.current = null; tokenRef.current = null; setError(null); setEndReason(null); setState("closed"); };
  const unavailable = availability?.available === false || availability?.busy === true;
  const { shouldRender, isClosing } = useBlackholePresence(isOpen);

  return (
    <>
      <button
        type="button"
        className="video-call-launcher"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className="video-call-launcher__pulse" aria-hidden="true" />
        <span><strong>Let’s talk</strong><small>Video call</small></span>
      </button>

      {shouldRender && (
        <div
          className={`video-call-modal-backdrop blackhole-backdrop ${isClosing ? "is-closing" : ""}`}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isClosing) setIsOpen(false);
          }}
        >
          <div
            className="video-call-shell blackhole-content"
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-call-heading"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isClosing) setIsOpen(false);
            }}
          >
            <div className="video-call-burst-topbar">
              <div className="video-call-identity">
                <span
                  className={`availability-dot ${availability?.available && !availability.busy ? "is-live" : ""}`}
                  aria-label={unavailable ? "Currently unavailable" : "Availability indicator"}
                />
                <div>
                  <p className="video-call-widget__eyebrow">FACE TIME // ZERO ACCOUNT</p>
                  <h2 id="video-call-heading">
                    {state === "call"
                      ? "Live video room"
                      : state === "waiting"
                        ? "Ringing Abhinav…"
                        : state === "form"
                          ? "Send the call invite."
                          : state === "finished"
                            ? "Call wrapped"
                            : "Hop on a quick cam?"}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                className="video-call-modal-close"
                onClick={() => setIsOpen(false)}
                aria-label="Close video call dialog"
              >
                <span>ESC</span>
                <MdClose aria-hidden="true" />
              </button>
            </div>

            {state === "closed" && (
              <div className="video-call-cards-grid video-call-cards-grid--lobby" key="vc-stage-closed">
                {/* Card 01: Vibe / Availability */}
                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 0,
                      "--burst-x": "34px",
                      "--burst-y": "28px",
                      "--burst-from-rot": "-5deg",
                      "--card-tilt": "-1deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">01 // RADAR CHECK</span>
                    <span className={`video-call-card-pill ${unavailable ? "is-muted" : ""}`}>
                      {availabilityLoading ? "CHECKING…" : unavailable ? (availability?.busy ? "ON CALL" : "AFK RN") : "DOWN TO TALK"}
                    </span>
                  </div>
                  <div className="video-call-closed-copy">
                    <img
                      src={unavailable ? glaringCatGif : catFlowersGif}
                      alt={unavailable ? "Cat glaring while Abhinav is busy" : "Cat holding a flower"}
                      className="video-call-closed-gif"
                    />
                    <div>
                      <strong>
                        {availabilityLoading
                          ? "Pinging Abhinav’s radar…"
                          : unavailable
                            ? availability?.busy
                              ? "Already on another call rn"
                              : "Probably debugging prod rn"
                            : availability
                              ? "Abhinav is free to hop on cam"
                              : "Ready when you are"}
                      </strong>
                      <p className="availability-copy">
                        {availabilityLoading
                          ? "Checking live status…"
                          : unavailable
                            ? "Calls are paused right now — slide into email or try in a bit."
                            : "Direct 1-on-1 WebRTC video call. No login, no calendar links, zero friction."}
                      </p>
                    </div>
                  </div>
                  {error && <p className="video-call-error" role="alert">{error}</p>}
                </article>

                {/* Card 02: Call Menu / Quick Topics */}
                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 1,
                      "--burst-x": "-34px",
                      "--burst-y": "28px",
                      "--burst-from-rot": "5deg",
                      "--card-tilt": "0.9deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">02 // CALL MENU</span>
                    <span className="video-call-card-pill">PICK A VIBE</span>
                  </div>
                  <p className="video-call-card-sub">
                    Tap a topic to jump straight into the request with it pre-loaded:
                  </p>
                  <div className="video-call-topics">
                    {CALL_TOPICS.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        className={`video-call-topic-chip ${visitorMessage === topic ? "is-selected" : ""}`}
                        disabled={unavailable || availabilityLoading}
                        onClick={() => {
                          setVisitorMessage(topic);
                          setError(null);
                          setState("form");
                        }}
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </article>

                {/* Card 03: Rules & Launch */}
                <article
                  className="video-call-burst-card video-call-burst-card--wide"
                  style={
                    {
                      "--burst-index": 2,
                      "--burst-x": "0px",
                      "--burst-y": "-26px",
                      "--burst-from-rot": "-3deg",
                      "--card-tilt": "-0.45deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">03 // ZERO FRICTION SETUP</span>
                    <span className="video-call-card-pill">P2P WEBRTC</span>
                  </div>
                  <div className="video-call-lobby-footer">
                    <div className="video-call-mini-stats">
                      <div className="video-call-mini-stat">
                        <small>ACCOUNT</small>
                        <strong>NOT NEEDED</strong>
                      </div>
                      <div className="video-call-mini-stat">
                        <small>NOTIFY</small>
                        <strong>TELEGRAM</strong>
                      </div>
                      <div className="video-call-mini-stat">
                        <small>WAIT CAP</small>
                        <strong>7 MIN MAX</strong>
                      </div>
                    </div>
                    {unavailable ? (
                      <a
                        href="mailto:avhinaaw@gmail.com?subject=Video%20Call%20Enquiry"
                        className="video-call-button"
                      >
                        <MdMailOutline aria-hidden="true" />
                        <span>Email instead ↗</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="video-call-button"
                        onClick={() => {
                          setState("form");
                          setError(null);
                        }}
                        disabled={unavailable || availabilityLoading}
                      >
                        <MdVideoCall aria-hidden="true" />
                        <span>Request a video call ⚡</span>
                      </button>
                    )}
                  </div>
                </article>
              </div>
            )}

            {state === "form" && (
              <div className="video-call-cards-grid video-call-cards-grid--form" key="vc-stage-form">
                {/* Card 01: Quick Brief & Topics */}
                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 0,
                      "--burst-x": "34px",
                      "--burst-y": "24px",
                      "--burst-from-rot": "-4deg",
                      "--card-tilt": "-0.9deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">01 // BEFORE WE CONNECT</span>
                    <span className="video-call-card-pill">NO CAP</span>
                  </div>
                  <p className="video-call-card-sub">
                    Browser only asks for mic &amp; cam once Abhinav actually accepts your request.
                  </p>
                  <div className="video-call-topics">
                    {CALL_TOPICS.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        className={`video-call-topic-chip ${visitorMessage === topic ? "is-selected" : ""}`}
                        onClick={() => setVisitorMessage(topic)}
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                  <div className="video-call-mini-stats">
                    <div className="video-call-mini-stat">
                      <small>PRIVACY</small>
                      <strong>P2P ROOM</strong>
                    </div>
                    <div className="video-call-mini-stat">
                      <small>CAM/MIC</small>
                      <strong>TOGGLEABLE</strong>
                    </div>
                    <div className="video-call-mini-stat">
                      <small>PING</small>
                      <strong>INSTANT</strong>
                    </div>
                  </div>
                </article>

                {/* Card 02: Form */}
                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 1,
                      "--burst-x": "-34px",
                      "--burst-y": "24px",
                      "--burst-from-rot": "4deg",
                      "--card-tilt": "0.75deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">02 // DROP THE INVITE</span>
                    <span className="video-call-card-pill">LIVE RING</span>
                  </div>
                  <form className="video-call-form" onSubmit={submitRequest}>
                    <label htmlFor="visitor-name">
                      Your name <span>*</span>
                    </label>
                    <input
                      id="visitor-name"
                      value={visitorName}
                      onChange={(event) => setVisitorName(event.target.value)}
                      placeholder="who's calling? (alex, sam, etc.)"
                      maxLength={80}
                      autoComplete="name"
                      required
                    />

                    <label htmlFor="visitor-message">
                      What are we cooking? <small>Optional</small>
                    </label>
                    <textarea
                      id="visitor-message"
                      value={visitorMessage}
                      onChange={(event) => setVisitorMessage(event.target.value)}
                      placeholder="Quick project intro, role, or vibe check…"
                      maxLength={500}
                      rows={4}
                    />

                    {error && (
                      <p className="video-call-error" role="alert">
                        {error}
                      </p>
                    )}

                    <div className="video-call-form__actions">
                      <button
                        type="button"
                        className="video-call-button video-call-button--quiet"
                        onClick={reset}
                      >
                        Back
                      </button>
                      <button type="submit" className="video-call-button" disabled={busy}>
                        <MdVideoCall aria-hidden="true" />
                        <span>{busy ? "Ringing…" : "Ring Abhinav 📞"}</span>
                      </button>
                    </div>
                  </form>
                </article>
              </div>
            )}

            {state === "waiting" && (
              <div className="video-call-cards-grid video-call-cards-grid--waiting" key="vc-stage-waiting">
                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 0,
                      "--burst-x": "34px",
                      "--burst-y": "24px",
                      "--burst-from-rot": "-4deg",
                      "--card-tilt": "-0.9deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">01 // RINGING ABHINAV</span>
                    <span className="video-call-card-pill">PINGED 🔔</span>
                  </div>
                  <div className="video-call-gif-row">
                    <img src={flowersCatGif} alt="Cute cat holding flowers while waiting" className="video-call-gif" />
                    <div>
                      <h3>Abhinav got the alert.</h3>
                      <p>
                        Hang tight, <strong>{visitorName || "friend"}</strong> — up to <strong>7 minutes</strong> for him to hop on.
                      </p>
                    </div>
                  </div>
                </article>

                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 1,
                      "--burst-x": "-34px",
                      "--burst-y": "24px",
                      "--burst-from-rot": "4deg",
                      "--card-tilt": "0.85deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">02 // TIMER &amp; STATUS</span>
                    <span className="video-call-card-pill">{statusLabel(status).toUpperCase()}</span>
                  </div>
                  <div className="waiting-countdown" aria-live="polite">
                    {remaining > 0 ? `${formatCountdown(remaining)} left` : "7 minutes have passed"}
                  </div>
                  {error && <p className="video-call-error" role="alert">{error}</p>}
                  <div className="video-call-form__actions">
                    <button
                      type="button"
                      className="video-call-button video-call-button--quiet"
                      onClick={() => void cancelRequest()}
                      disabled={busy}
                    >
                      {busy ? "Cancelling…" : remaining > 0 ? "Cancel request" : "Leave waiting room"}
                    </button>
                  </div>
                </article>

                <article
                  className="video-call-burst-card video-call-burst-card--wide"
                  style={
                    {
                      "--burst-index": 2,
                      "--burst-x": "0px",
                      "--burst-y": "-24px",
                      "--burst-from-rot": "-3deg",
                      "--card-tilt": "-0.4deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">03 // MIC + CAM HEADS UP</span>
                    <span className="video-call-card-pill">AUTO-JOIN</span>
                  </div>
                  <p className="video-call-card-sub">
                    Keep this tab open — the second Abhinav accepts, WebRTC opens your camera &amp; mic prompt and connects straight in.
                  </p>
                </article>
              </div>
            )}

            {state === "call" && (
              <div className="video-call-cards-grid video-call-cards-grid--room" key="vc-stage-call">
                <article
                  className="video-call-burst-card video-call-burst-card--wide"
                  style={
                    {
                      "--burst-index": 0,
                      "--burst-x": "0px",
                      "--burst-y": "20px",
                      "--burst-from-rot": "-2deg",
                      "--card-tilt": "0deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-room">
                    <div className="video-call-room__top">
                      <div>
                        <span className="status-kicker">LIVE CALL // P2P</span>
                        <p>{connectionState}</p>
                      </div>
                      <span className="video-call-room__status" aria-live="polite">
                        {statusLabel(status)}
                      </span>
                    </div>

                    <div className="video-call-videos">
                      <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        className="video-call-video video-call-video--remote"
                      />
                      <video
                        ref={localVideoRef}
                        autoPlay
                        muted
                        playsInline
                        className="video-call-video video-call-video--local"
                      />
                    </div>

                    {error && <p className="video-call-error" role="alert">{error}</p>}

                    <div className="video-call-controls">
                      <button type="button" onClick={toggleMic} aria-pressed={!micEnabled}>
                        {micEnabled ? <MdMic aria-hidden="true" /> : <MdMicOff aria-hidden="true" />}
                        <span>{micEnabled ? "Mute mic" : "Unmute mic"}</span>
                      </button>
                      <button type="button" onClick={toggleCamera} aria-pressed={!cameraEnabled}>
                        {cameraEnabled ? <MdVideocam aria-hidden="true" /> : <MdVideocamOff aria-hidden="true" />}
                        <span>{cameraEnabled ? "Camera off" : "Camera on"}</span>
                      </button>
                      <button type="button" className="video-call-control--end" onClick={endCall}>
                        <MdCallEnd aria-hidden="true" />
                        <span>End call</span>
                      </button>
                    </div>
                  </div>
                </article>
              </div>
            )}

            {state === "finished" && (
              <div className="video-call-cards-grid video-call-cards-grid--finished" key="vc-stage-finished">
                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 0,
                      "--burst-x": "34px",
                      "--burst-y": "24px",
                      "--burst-from-rot": "-4deg",
                      "--card-tilt": "-0.85deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">01 // CALL WRAPPED</span>
                    <span className="video-call-card-pill is-muted">GGS</span>
                  </div>
                  <div className="video-call-gif-row">
                    <img src={flowersCatGif} alt="Cute cat offering flowers" className="video-call-gif" />
                    <div>
                      <h3>
                        {endReason === "rejected"
                          ? "Abhinav couldn’t hop on rn."
                          : endReason === "expired" || endReason === "timeout"
                            ? "Timer wrapped — all good."
                            : "Thanks for pulling up."}
                      </h3>
                      <p>
                        {endReason === "ended"
                          ? "The video call ended cleanly."
                          : "Feel free to ring again later or shoot an email."}
                      </p>
                    </div>
                  </div>
                  <div className="video-call-form__actions">
                    <button type="button" className="video-call-button" onClick={reset}>
                      Back to lobby
                    </button>
                  </div>
                </article>

                <article
                  className="video-call-burst-card"
                  style={
                    {
                      "--burst-index": 1,
                      "--burst-x": "-34px",
                      "--burst-y": "24px",
                      "--burst-from-rot": "4deg",
                      "--card-tilt": "0.85deg",
                    } as React.CSSProperties
                  }
                >
                  <div className="video-call-card-head">
                    <span className="video-call-card-num">02 // KEEP IN TOUCH</span>
                    <span className="video-call-card-pill">EMAIL</span>
                  </div>
                  <p className="video-call-card-sub">
                    Need to drop links, specs, or a quick follow-up? Slide straight to Gmail:
                  </p>
                  <div className="video-call-form__actions">
                    <a
                      href="mailto:avhinaaw@gmail.com?subject=Following%20up%20-%20Portfolio%20Call"
                      className="video-call-button video-call-button--quiet"
                    >
                      <MdMailOutline aria-hidden="true" />
                      <span>Email avhinaaw@gmail.com ↗</span>
                    </a>
                  </div>
                </article>
              </div>
            )}

            {meeting && state === "finished" && (
              <span className="sr-only">Meeting status: {meeting.status}</span>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default VideoCallWidget;
