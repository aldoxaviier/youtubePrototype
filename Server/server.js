const express = require("express");
const app = express();
const cors = require("cors");
const { spawn } = require("child_process");
const ffmpegPath = require("ffmpeg-static");
require("dotenv").config();
const http = require("http");
const server = http.createServer(app);
const { setupWebSocket } = require("./src/utils/websocket");
const { Server } = require("socket.io");
const io = new Server(server, {
  cors: { origin: "*" },
});

const PORT = process.env.PORT;
const WS_PORT = process.env.WS_PORT;

app.use(cors());
app.use(express.json());

// io.of("/stream").on("connection", (socket) => {
//   console.log("Client connected for streaming");

//   let ffmpeg = null;
//   let streamKey = null;
//   let expectingChunks = false;

//   function startFFmpeg(key) {
//     streamKey = key;
//     if (!streamKey) {
//       socket.emit("error", { message: "No stream key provided" });
//       return;
//     }

//     const rtmpUrl = `rtmp://a.rtmp.youtube.com/live2/${streamKey}`;

//     const args = [
//       "-f",
//       "webm",
//       "-i",
//       "-",
//       "-c:v",
//       "libx264",
//       "-preset",
//       "veryfast",
//       "-g",
//       "60",
//       "-c:a",
//       "aac",
//       "-b:a",
//       "128k",
//       "-ar",
//       "44100",
//       "-f",
//       "flv",
//       rtmpUrl,
//     ];

//     console.log("Spawning ffmpeg:", ffmpegPath, args.join(" "));

//     ffmpeg = spawn(ffmpegPath || "ffmpeg", args, { stdio: ["pipe", "inherit", "inherit"] });

//     ffmpeg.on("close", (code, signal) => {
//       console.log(`ffmpeg closed, code ${code}, signal ${signal}`);
//       ffmpeg = null;
//       expectingChunks = false;
//       socket.emit("ffmpeg-ended");
//     });

//     ffmpeg.on("error", (err) => {
//       console.error("ffmpeg error", err);
//       socket.emit("error", { message: "ffmpeg error: " + err.message });
//     });

//     expectingChunks = true;
//     socket.emit("ffmpeg-started");
//   }

//   function stopFFmpeg() {
//     if (ffmpeg) {
//       try { ffmpeg.stdin.end(); } catch (_) {}

//       setTimeout(() => {
//         if (ffmpeg) {
//           try { ffmpeg.kill("SIGKILL"); } catch (_) {}
//           ffmpeg = null;
//         }
//       }, 5000);
//     }
//     expectingChunks = false;
//   }

//   socket.on("start", (data) => {
//     console.log("Start requested, streamKey:", data.streamKey ? "provided" : "missing");
//     startFFmpeg(data.streamKey);
//   });

//   socket.on("stop", () => {
//     console.log("Stop requested by client");
//     stopFFmpeg();
//   });

//   socket.on("ping", () => {
//     socket.emit("pong");
//   });

//   socket.on("stream-chunk", (chunk) => {
//     if (!ffmpeg || !expectingChunks) {
//       console.warn("Received chunk but ffmpeg not started");
//       return;
//     }

//     try {
//       ffmpeg.stdin.write(Buffer.from(chunk));
//     } catch (e) {
//       console.error("Failed writing chunk to ffmpeg stdin:", e);
//     }
//   });

//   socket.on("disconnect", () => {
//     console.log("Client disconnected, cleaning up ffmpeg if running");
//     stopFFmpeg();
//   });

//   socket.on("error", (err) => {
//     console.error("Socket.IO error", err);
//     stopFFmpeg();
//   });
// });

io.of("/stream").on("connection", (socket) => {
  setupWebSocket(socket);
});

app.use("/youtube", require("./src/router"));

server.listen(PORT, () => {
  console.log(`HTTP Server running on port ${PORT}`);
  console.log(`Socket.IO server ws://localhost:${PORT}/stream`);
});
