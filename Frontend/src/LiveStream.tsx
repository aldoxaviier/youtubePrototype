import React, { useRef, useState } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:5000/stream"; // Same namespace as backend

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const socketRef = useRef<any | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamKey, setStreamKey] = useState("");
  const [status, setStatus] = useState("idle");

  // ============================
  // PREVIEW CAMERA FEED
  // ============================

  async function startPreview() {
    try {
        // Prefer a 16:9 camera resolution (e.g. 1280x720). If the camera
        // can't satisfy this, browser will pick the closest available mode.
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            aspectRatio: { ideal: 16 / 9 },
          },
          audio: true,
        });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = true;
        await videoRef.current.play();
      }

      setStatus("preview-ready");
    } catch (e) {
      console.error("getUserMedia error", e);
      setStatus("error-getUserMedia");
    }
  }

  function stopPreview() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (videoRef.current) videoRef.current.srcObject = null;

    setStatus("idle");
  }

  // ============================
  // CONNECT SOCKET.IO
  // ============================

  function connectSocket() {
    if (socketRef.current && socketRef.current.connected) return socketRef.current;

    const socket = io(SOCKET_URL, {
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("Socket connected");
      setStatus("socket-open");
    });

    socket.on("ffmpeg-started", () => setStatus("streaming"));
    socket.on("ffmpeg-ended", () => setStatus("ffmpeg-ended"));
    socket.on("error", (err) => setStatus("error:" + err.message));
    socket.on("disconnect", () => {
      console.log("Socket disconnected");
      setStatus("socket-closed");
    });

    socketRef.current = socket;
    return socket;
  }

  // ============================
  // START STREAMING
  // ============================

  async function startStreaming() {
    if (!streamRef.current) await startPreview();
    if (!streamRef.current) return alert("Cannot access camera/mic");

    const socket = connectSocket();

    if (!streamKey) {
      if (!confirm("No stream key provided. Continue?")) return;
    }

    // Tell backend to start FFmpeg
    socket.emit("start", { streamKey });
    setStatus("starting-ffmpeg");

    // Setup MediaRecorder (VP8/Opus → ffmpeg converts to H.264/AAC)
    const options = { mimeType: "video/webm; codecs=vp8,opus" };
    let mediaRecorder;

    try {
      mediaRecorder = new MediaRecorder(streamRef.current, options);
    } catch (err) {
      console.error("MediaRecorder error", err);
      alert("MediaRecorder does not support these codecs.");
      return;
    }

    mediaRecorderRef.current = mediaRecorder;

    mediaRecorder.ondataavailable = (event) => {
      if (!event.data || event.data.size === 0) return;

      event.data.arrayBuffer().then((buffer) => {
        if (socketRef.current && socketRef.current.connected) {
          socketRef.current.emit("stream-chunk", buffer);
        }
      });
    };

    mediaRecorder.onstart = () => {
      console.log("MediaRecorder started");
      setIsStreaming(true);
      setStatus("recording");
    };

    mediaRecorder.onstop = () => {
      console.log("MediaRecorder stopped");
      setIsStreaming(false);
      setStatus("stopped-recording");
    };

    // Send chunk every 1 second
    mediaRecorder.start(1000);

    setStatus("streaming-sending");
  }

  // ============================
  // STOP STREAMING
  // ============================

  function stopStreaming() {
    try {
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
    } catch (e) {}

    try {
      if (socketRef.current && socketRef.current.connected) {
        socketRef.current.emit("stop");

        setTimeout(() => {
          try {
            socketRef.current.disconnect();
          } catch (_) {}
        }, 1000);
      }
    } catch (e) {
      console.error("Stop error", e);
    }

    setIsStreaming(false);
    setStatus("stopping");
  }

  return (
    <div>
      <h2>Simple OBS-like streamer (React → Node → FFmpeg → YouTube)</h2>

      <div style={{ marginBottom: 10 }}>
        <label>
          YouTube Stream Key:{' '}
          <input
            value={streamKey}
            onChange={(e) => setStreamKey(e.target.value)}
            placeholder="xxxx-xxxx-xxxx"
            style={{ width: 360 }}
          />
        </label>
      </div>

      <div style={{ marginBottom: 10 }}>
        <button onClick={startPreview}>Start Preview</button>
            <button onClick={stopPreview}>Stop Preview</button>
        <button onClick={startStreaming} disabled={isStreaming}>
          Start Streaming
        </button>
        <button onClick={stopStreaming} disabled={!isStreaming}>
          Stop Streaming
        </button>
      </div>

      <video
        ref={videoRef}
        autoPlay
        playsInline
        // Keep the preview visually locked to a 16:9 box and crop if needed.
        // `aspectRatio` controls the box size; `objectFit: 'cover'` crops to fill.
        style={{aspectRatio: "16/9", objectFit: "cover", height: "360px"}  }
      />

      <div>Status: <strong>{status}</strong></div>
    </div>
  );
}
