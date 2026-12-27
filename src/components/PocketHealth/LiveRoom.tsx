import { useEffect, useRef, useState } from "react";
import Button from "../ui/button/Button";
import { AudioIcon, ChatIcon, PaperPlaneIcon, VideoIcon } from "../../icons";
import type { ConsultationRoomState } from "../../hooks/useConsultationRoom";

interface LiveRoomProps {
  room: ConsultationRoomState;
  callType: string;
  peerName: string;
}

const joinLabel: Record<string, string> = { video: "Join video call", audio: "Join audio call" };

function MediaElement({ stream, video, muted, className }: { stream: MediaStream | null; video?: boolean; muted?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return video ? (
    <video ref={ref} autoPlay playsInline muted={muted} className={className} />
  ) : (
    <audio ref={ref} autoPlay muted={muted} />
  );
}

function statusText(room: ConsultationRoomState, isCall: boolean, peerName: string) {
  if (room.status === "joining") return "Joining…";
  if (room.status === "reconnecting") return "Connection lost. Reconnecting…";
  if (!room.peerPresent) return `Waiting for ${peerName} to join…`;
  if (!isCall) return `${peerName} is here`;
  if (room.mediaStatus === "connected") return `Connected with ${peerName}`;
  if (room.mediaStatus === "failed") return "The call couldn't connect on this network. You can keep using chat.";
  return `Connecting to ${peerName}…`;
}

export default function LiveRoom({ room, callType, peerName }: LiveRoomProps) {
  const isVideo = callType === "video";
  const isCall = isVideo || callType === "audio";
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [room.messages.length]);

  if (room.status === "idle" || room.status === "replaced") {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-gray-300 p-6 text-center dark:border-gray-700">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {room.status === "replaced"
            ? "You joined this consultation from another tab or device."
            : isCall
              ? `Your browser will ask to use your microphone${isVideo ? " and camera" : ""}. Chat is available during the call.`
              : "Join to message each other live."}
        </p>
        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
          Calls and messages aren't recorded or saved. Messages disappear when you close this page.
        </p>
        {room.error && <p className="mt-3 text-sm text-error-500">{room.error}</p>}
        <div className="mt-4">
          <Button size="sm" onClick={room.join}>
            {room.status === "replaced" ? "Join here instead" : joinLabel[callType] ?? "Join chat"}
          </Button>
        </div>
      </div>
    );
  }
  if (room.status === "ended") return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !room.peerPresent) return;
    room.sendChat(draft);
    setDraft("");
  };

  const showPeerVideo = isVideo && room.mediaStatus === "connected" && room.peerMedia.cam;
  const control = (on: boolean) =>
    `inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-40 ${
      on ? "bg-white/15 text-white hover:bg-white/25" : "bg-white text-gray-800 hover:bg-gray-100"
    }`;

  return (
    <div className={`mt-4 grid gap-4 ${isCall ? "lg:grid-cols-[1fr_340px]" : ""}`}>
      {isCall && (
        <div className={`relative flex flex-col overflow-hidden rounded-2xl bg-gray-900 ${isVideo ? "min-h-[420px]" : "min-h-[260px]"}`}>
          <div className="relative flex flex-1 items-center justify-center">
            {isVideo ? (
              <MediaElement
                stream={room.remoteStream}
                video
                className={`absolute inset-0 h-full w-full object-contain ${showPeerVideo ? "" : "invisible"}`}
              />
            ) : (
              <MediaElement stream={room.remoteStream} />
            )}
            {!showPeerVideo && (
              <div className="px-6 text-center text-white">
                <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-white/10 text-2xl font-semibold">
                  {peerName.charAt(0).toUpperCase()}
                </span>
                <p className="mt-3 font-medium">{peerName}</p>
              </div>
            )}
            {isVideo && room.camOn && (
              <MediaElement
                stream={room.localStream}
                video
                muted
                className="absolute bottom-3 right-3 w-28 -scale-x-100 rounded-xl border border-white/30 bg-black object-cover sm:w-40"
              />
            )}
          </div>
          <p role="status" className="px-4 pt-3 text-center text-xs text-gray-300">
            {statusText(room, isCall, peerName)}
            {room.peerPresent && !room.peerMedia.mic && ` · ${peerName} is muted`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 p-4">
            <button type="button" onClick={room.toggleMic} disabled={!room.localStream?.getAudioTracks().length} className={control(room.micOn)}>
              <AudioIcon className="size-4" /> {room.micOn ? "Mute" : "Unmute"}
            </button>
            {isVideo && (
              <button type="button" onClick={room.toggleCam} disabled={!room.localStream?.getVideoTracks().length} className={control(room.camOn)}>
                <VideoIcon className="size-4" /> {room.camOn ? "Camera off" : "Camera on"}
              </button>
            )}
            <button type="button" onClick={room.leave} className="rounded-full bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600">
              Leave
            </button>
          </div>
        </div>
      )}

      <div className="flex h-[420px] flex-col rounded-2xl border border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-gray-800">
          <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-gray-800 dark:text-white/90">
            <ChatIcon className="size-4 shrink-0" />
            <span role={isCall ? undefined : "status"} className="truncate">
              {isCall ? "Chat" : statusText(room, isCall, peerName)}
            </span>
          </p>
          {!isCall && (
            <button type="button" onClick={room.leave} className="text-sm text-error-500 hover:underline">
              Leave
            </button>
          )}
        </div>
        <div ref={listRef} aria-live="polite" className="flex-1 space-y-2 overflow-y-auto p-4">
          {room.messages.length === 0 && (
            <p className="text-center text-xs text-gray-400">Messages aren't saved and disappear when you close this page.</p>
          )}
          {room.messages.map((m) => (
            <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                  m.mine ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-white/90"
                }`}
              >
                {m.text}
                <span className={`mt-1 block text-right text-[10px] ${m.mine ? "text-white/70" : "text-gray-400"}`}>
                  {m.failed ? "Not delivered" : m.at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                </span>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={submit} className="flex gap-2 border-t border-gray-100 p-3 dark:border-gray-800">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={4000}
            aria-label="Message"
            placeholder={room.peerPresent ? "Type a message" : `You can message once ${peerName} joins`}
            className="h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:text-white/90"
          />
          <button
            type="submit"
            aria-label="Send message"
            disabled={!draft.trim() || !room.peerPresent}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-40"
          >
            <PaperPlaneIcon className="size-4" />
          </button>
        </form>
      </div>
      {room.notice && <p className="text-sm text-warning-600 dark:text-warning-400 lg:col-span-full">{room.notice}</p>}
    </div>
  );
}
