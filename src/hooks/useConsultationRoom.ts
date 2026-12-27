import { useCallback, useEffect, useRef, useState } from "react";
import consultationsApi from "../api/consultationsApi";
import { wsUrl } from "../api/axios";

/**
 * Live consultation room: chat plus an optional audio/video call between patient and provider.
 *
 * Chat and call setup go through the backend's WebSocket relay, which stores nothing. Audio and video use
 * the browser's WebRTC directly between the two devices. Messages exist only in this component's state,
 * so they disappear when the page is closed.
 */

export type RoomStatus = "idle" | "joining" | "joined" | "reconnecting" | "ended" | "replaced";
export type MediaStatus = "off" | "connecting" | "connected" | "failed";

export interface ChatMessage {
  id: string;
  mine: boolean;
  text: string;
  at: Date;
  failed?: boolean;
}

type Signal =
  | { type: "joined"; role: "patient" | "provider"; peerPresent: boolean }
  | { type: "peer-joined" | "peer-left" | "ended" | "replaced" }
  | { type: "undelivered"; id: string }
  | { type: "chat"; id: string; text: string }
  | { type: "offer"; sdp: string; restart: boolean }
  | { type: "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  | { type: "media"; mic: boolean; cam: boolean };

const PING_MS = 20_000;
const MAX_RETRY_MS = 15_000;

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Opens mic (and camera), falling back to whatever is allowed so a blocked device never blocks the visit. */
async function openMedia(video: boolean): Promise<{ stream: MediaStream | null; notice: string | null }> {
  if (!navigator.mediaDevices) {
    return { stream: null, notice: "Calls need a secure (HTTPS) connection. You can still use chat." };
  }
  if (video) {
    try {
      return { stream: await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: "user" } }), notice: null };
    } catch {
      // fall through to audio only
    }
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return { stream, notice: video ? "Your camera isn't available, so you joined with audio only." : null };
  } catch {
    return {
      stream: null,
      notice: "Your microphone is blocked or missing. You can hear the other person and use chat; allow access in your browser and rejoin to talk.",
    };
  }
}

export function useConsultationRoom(consultationId: string, callType: string) {
  const wantsVideo = callType === "video";
  const wantsMedia = wantsVideo || callType === "audio";

  const [status, setStatus] = useState<RoomStatus>("idle");
  const [role, setRole] = useState<"patient" | "provider" | null>(null);
  const [peerPresent, setPeerPresent] = useState(false);
  const [mediaStatus, setMediaStatus] = useState<MediaStatus>("off");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [peerMedia, setPeerMedia] = useState({ mic: true, cam: true });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Bumped on every join/leave so late async callbacks from an earlier visit are ignored. */
  const visit = useRef(0);
  const ws = useRef<WebSocket | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const iceServers = useRef<RTCIceServer[]>([]);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const isOfferer = useRef(false);
  const retryTimer = useRef<number | undefined>(undefined);

  const send = useCallback((msg: Signal) => {
    if (ws.current?.readyState !== WebSocket.OPEN) return false;
    ws.current.send(JSON.stringify(msg));
    return true;
  }, []);

  const sendMediaState = useCallback(() => {
    const on = (t?: MediaStreamTrack) => !!t && t.enabled;
    send({ type: "media", mic: on(stream.current?.getAudioTracks()[0]), cam: on(stream.current?.getVideoTracks()[0]) });
  }, [send]);

  const closePeer = useCallback(() => {
    pc.current?.close();
    pc.current = null;
    pendingIce.current = [];
    setRemoteStream(null);
    setMediaStatus("off");
  }, []);

  const sendOffer = useCallback(
    async (conn: RTCPeerConnection, restart: boolean) => {
      await conn.setLocalDescription(await conn.createOffer({ iceRestart: restart }));
      if (pc.current === conn) send({ type: "offer", sdp: conn.localDescription!.sdp, restart });
    },
    [send]
  );

  const createPeer = useCallback(() => {
    closePeer();
    const conn = new RTCPeerConnection({ iceServers: iceServers.current });
    pc.current = conn;
    setMediaStatus("connecting");
    conn.onicecandidate = (e) => {
      if (pc.current === conn && e.candidate) send({ type: "ice", candidate: e.candidate.toJSON() });
    };
    conn.ontrack = (e) => {
      if (pc.current === conn) setRemoteStream(e.streams[0] ?? new MediaStream([e.track]));
    };
    conn.onconnectionstatechange = () => {
      if (pc.current !== conn) return;
      const s = conn.connectionState;
      if (s === "connected") setMediaStatus("connected");
      else if (s === "disconnected") setMediaStatus("connecting");
      else if (s === "failed") {
        setMediaStatus("failed");
        if (isOfferer.current) sendOffer(conn, true).catch(() => undefined);
      }
    };
    return conn;
  }, [closePeer, send, sendOffer]);

  /** Whoever enters second makes the offer, so the two sides never offer at once. */
  const startCall = useCallback(async () => {
    isOfferer.current = true;
    const conn = createPeer();
    const local = stream.current;
    for (const kind of wantsVideo ? ["audio", "video"] : ["audio"]) {
      const track = local?.getTracks().find((t) => t.kind === kind);
      // Without a device of our own, still ask to receive the other person's.
      if (track) conn.addTrack(track, local!);
      else conn.addTransceiver(kind, { direction: "recvonly" });
    }
    await sendOffer(conn, false);
  }, [createPeer, sendOffer, wantsVideo]);

  const handleSignal = useCallback(
    async (msg: Signal) => {
      switch (msg.type) {
        case "joined":
          setRole(msg.role);
          setStatus("joined");
          if (msg.peerPresent) {
            setPeerPresent(true);
            if (wantsMedia) {
              sendMediaState();
              await startCall();
            }
          }
          break;
        case "peer-joined":
          setPeerPresent(true);
          closePeer();
          if (wantsMedia) {
            sendMediaState();
            setMediaStatus("connecting"); // their offer is on its way
          }
          break;
        case "peer-left":
          setPeerPresent(false);
          setPeerMedia({ mic: true, cam: true });
          closePeer();
          break;
        case "chat":
          setMessages((m) => [...m, { id: msg.id, mine: false, text: msg.text, at: new Date() }]);
          break;
        case "undelivered":
          setMessages((m) => m.map((x) => (x.id === msg.id ? { ...x, failed: true } : x)));
          break;
        case "media":
          setPeerMedia({ mic: msg.mic, cam: msg.cam });
          break;
        case "offer": {
          if (!wantsMedia) break;
          const reuse = msg.restart && pc.current;
          isOfferer.current = false;
          const conn = reuse || createPeer();
          await conn.setRemoteDescription({ type: "offer", sdp: msg.sdp });
          if (!reuse) stream.current?.getTracks().forEach((t) => conn.addTrack(t, stream.current!));
          for (const c of pendingIce.current.splice(0)) await conn.addIceCandidate(c);
          await conn.setLocalDescription(await conn.createAnswer());
          if (pc.current === conn) send({ type: "answer", sdp: conn.localDescription!.sdp });
          break;
        }
        case "answer":
          await pc.current?.setRemoteDescription({ type: "answer", sdp: msg.sdp });
          for (const c of pendingIce.current.splice(0)) await pc.current?.addIceCandidate(c);
          break;
        case "ice":
          if (pc.current?.remoteDescription) await pc.current.addIceCandidate(msg.candidate);
          else pendingIce.current.push(msg.candidate);
          break;
      }
    },
    [closePeer, createPeer, send, sendMediaState, startCall, wantsMedia]
  );

  /** Releases the connection, camera and microphone. */
  const release = useCallback(() => {
    visit.current += 1;
    window.clearTimeout(retryTimer.current);
    const socket = ws.current;
    ws.current = null;
    socket?.close();
    pc.current?.close();
    pc.current = null;
    pendingIce.current = [];
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const exit = useCallback(
    (next: RoomStatus) => {
      release();
      setStatus(next);
      setPeerPresent(false);
      setLocalStream(null);
      setRemoteStream(null);
      setMediaStatus("off");
      setMicOn(false);
      setCamOn(false);
    },
    [release]
  );

  const connect = useCallback(
    async (current: number, attempt: number) => {
      const retry = () => {
        if (visit.current !== current) return;
        setStatus("reconnecting");
        const delay = Math.min(1000 * 2 ** attempt, MAX_RETRY_MS);
        retryTimer.current = window.setTimeout(() => connect(current, attempt + 1), delay);
      };

      let ticket: string;
      try {
        const access = await consultationsApi.requestRoomAccess(consultationId);
        ticket = access.ticket;
        iceServers.current = access.iceServers;
      } catch (err: unknown) {
        if (visit.current !== current) return;
        const res = (err as { response?: { status: number; data?: { message?: string } } }).response;
        if (res && res.status < 500) {
          setError(res.data?.message ?? "You can't join this consultation.");
          exit("idle");
        } else {
          retry(); // offline, or the server is waking up
        }
        return;
      }
      if (visit.current !== current) return;

      const socket = new WebSocket(wsUrl(`/ws/consultations?ticket=${encodeURIComponent(ticket)}`));
      ws.current = socket;
      let opened = false;
      let ping: number | undefined;
      // Handle signals strictly in order: an ICE candidate must not overtake its offer.
      let queue: Promise<void> = Promise.resolve();

      socket.onopen = () => {
        opened = true;
        ping = window.setInterval(() => socket.send('{"type":"ping"}'), PING_MS);
      };
      socket.onmessage = (e) => {
        const msg = JSON.parse(e.data) as Signal;
        queue = queue
          .then(() => {
            if (ws.current !== socket) return;
            if (msg.type === "ended" || msg.type === "replaced") return exit(msg.type);
            return handleSignal(msg);
          })
          .catch((err) => {
            console.error("Consultation call setup failed", err);
            if (ws.current === socket) setMediaStatus("failed");
          });
      };
      socket.onclose = () => {
        window.clearInterval(ping);
        // Let queued messages (e.g. "ended") finish first, so a deliberate close isn't retried.
        queue.then(() => {
          if (ws.current !== socket) return;
          ws.current = null;
          setPeerPresent(false);
          closePeer();
          if (opened) attempt = 0;
          retry();
        });
      };
    },
    [closePeer, consultationId, exit, handleSignal]
  );

  const join = useCallback(async () => {
    release();
    const current = visit.current;
    setError(null);
    setNotice(null);
    setPeerPresent(false);
    setPeerMedia({ mic: true, cam: true });
    setStatus("joining");
    if (wantsMedia) {
      const media = await openMedia(wantsVideo);
      if (visit.current !== current) {
        media.stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media.stream;
      setLocalStream(media.stream);
      setNotice(media.notice);
      setMicOn(!!media.stream?.getAudioTracks().length);
      setCamOn(!!media.stream?.getVideoTracks().length);
    }
    connect(current, 0);
  }, [connect, release, wantsMedia, wantsVideo]);

  const leave = useCallback(() => exit("idle"), [exit]);

  const sendChat = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text) return;
      const id = newId();
      const sent = send({ type: "chat", id, text });
      setMessages((m) => [...m, { id, mine: true, text, at: new Date(), failed: !sent }]);
    },
    [send]
  );

  const toggle = useCallback(
    (kind: "audio" | "video") => {
      const track = stream.current?.getTracks().find((t) => t.kind === kind);
      if (!track) return;
      track.enabled = !track.enabled;
      (kind === "audio" ? setMicOn : setCamOn)(track.enabled);
      sendMediaState();
    },
    [sendMediaState]
  );

  // Leaving the page hangs up and turns the camera and microphone off.
  useEffect(() => release, [release]);

  return {
    status, role, peerPresent, mediaStatus, messages, localStream, remoteStream, micOn, camOn, peerMedia, notice, error,
    join, leave, sendChat,
    toggleMic: () => toggle("audio"),
    toggleCam: () => toggle("video"),
  };
}

export type ConsultationRoomState = ReturnType<typeof useConsultationRoom>;
