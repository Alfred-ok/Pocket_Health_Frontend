import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 60;

export type RecorderStatus = "idle" | "recording" | "stopped";

export function useAudioRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const blobRef = useRef<Blob | null>(null);
  // Changes on every start/reset, so a recording that was thrown away can't come back late.
  const sessionRef = useRef(0);

  const releaseMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  /** Stops if still recording and gives back whatever was captured. */
  const finish = useCallback((): Promise<Blob | null> => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return Promise.resolve(blobRef.current);
    return new Promise((resolve) => {
      recorder.addEventListener("stop", () => resolve(blobRef.current), { once: true });
      recorder.stop();
      releaseMic();
    });
  }, [releaseMic]);

  const stop = useCallback(() => void finish(), [finish]);

  /** Throws the recording away and switches the microphone off. */
  const reset = useCallback(() => {
    sessionRef.current++;
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    recorderRef.current = null;
    blobRef.current = null;
    releaseMic();
    setStatus("idle");
    setAudioBlob(null);
    setElapsedSeconds(0);
    setError(null);
  }, [releaseMic]);

  const start = useCallback(async () => {
    reset();
    const session = sessionRef.current;

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Audio recording isn't supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== sessionRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const chunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (session !== sessionRef.current) return;
        blobRef.current = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        setAudioBlob(blobRef.current);
        setStatus("stopped");
      };

      recorder.start();
      setStatus("recording");
      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSeconds(Math.min(seconds, MAX_SECONDS));
        if (seconds >= MAX_SECONDS) stop();
      }, 500);
    } catch {
      if (session === sessionRef.current) setError("Microphone access was denied or unavailable.");
    }
  }, [reset, stop]);

  useEffect(
    () => () => {
      sessionRef.current++;
      if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
      releaseMic();
    },
    [releaseMic]
  );

  return { status, audioBlob, elapsedSeconds, error, maxSeconds: MAX_SECONDS, start, stop, finish, reset };
}
