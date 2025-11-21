const localStorage = require("./utils/storage");
const cron = require("node-cron");
require("dotenv").config();
const dayjs = require("dayjs");
const QUOTA_LIMIT = 10000;
const REPLY_COST = 50;
const FETCH_COST = 1;

const resetQuotaIfNeeded = async () => {
    const today = dayjs().format("YYYY-MM-DD");
    const lastReset = await localStorage.getItem("last_reset_day");

    if (lastReset !== today) {
        await localStorage.setItem("quota_used_today", 0);
        await localStorage.setItem("last_reset_day", today);
        await localStorage.setItem("fetch_count_today", 0);
        console.log("✨ Quota reset for new day");
    }
}

const canFetchToday = async () => {
    const count = parseInt(await localStorage.getItem("fetch_count_today") || "0", 10);
    return count < getMaxFetchCount();
}

const canUsePoints = async (pointsNeeded) => {
    const used = parseInt(await localStorage.getItem("quota_used_today") || "0");
    return used + pointsNeeded <= 10000;
}

const usePoints = async (points) => {
    const used = parseInt(await localStorage.getItem("quota_used_today") || "0");
    await localStorage.setItem("quota_used_today", used + points);
}

const getMaxFetchCount = () => {
    const totalCostPerComment = FETCH_COST + REPLY_COST;
    return Math.floor(QUOTA_LIMIT / totalCostPerComment);
}

cron.schedule("* * * * *", async () => {
    await resetQuotaIfNeeded();

    const canUse = await canUsePoints(1);
    const canFetch = await canFetchToday();
    if (!canFetch || !canUse) {
        console.log("⛔ Skipped fetch: Quota exceeded");
        return;
    }

    const comments = await getAllComments();

    await usePoints(1);

    console.log(`Fetched ${comments.length} comments.`, comments);
});

const getAllComments = async () => {
  const params = new URLSearchParams({
    part: "snippet,replies",
    videoId: "6p2UVU4YDyA",
    maxResults: "20",
    order: "time",
    key: process.env.ACCESS_TOKEN,
  });

  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/commentThreads?" + params,
    {
      method: "GET",
    }
  );
  const data = await response.json();
  return data.items;
};

const getUploadedPlaylistId = async () => {
  const params = new URLSearchParams({
    part: "contentDetails",
    mine: "true",
  });
  const access_token = await localStorage.getItem("youtube_access_token");
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/channels?" + params.toString(),
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    }
  );
  const data = await response.json();
  return data.items[0].contentDetails.relatedPlaylists.uploads;
};

const getAllVideos = async () => {
  const playlistIdData = await getUploadedPlaylistId();
  console.log("Playlist ID:", playlistIdData);
  const params = new URLSearchParams({
    part: "snippet",
    playlistId: playlistIdData,
  });
  const access_token = await localStorage.getItem("youtube_access_token");
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/playlistItems?" + params.toString(),
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    }
  );
  const data = await response.json();
  return data;
};

const insertComment = async (message) => {
  const canFetch = await canUsePoints(50);
  if (!canFetch) {
    console.log("⛔ Skipped insert comment: Quota exceeded");
    return;
  }
  const access_token = await localStorage.getItem("youtube_access_token");
  const body = {
    snippet: {
      videoId: "6p2UVU4YDyA",
      topLevelComment: {
        snippet: {
          textOriginal: message,
        },
      },
    },
  };
  const params = new URLSearchParams({
    part: "snippet",
  });
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/commentThreads?" + params.toString(),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  console.log("Insert Comment Response Status:", await response.json());
  await usePoints(50);
};

const authenticate = async (req, res) => {
  const params = new URLSearchParams({
    client_id: process.env.CLIENT_ID,
    redirect_uri: process.env.REDIRECT_URI,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/youtube.force-ssl",
    access_type: "offline",
    prompt: "consent",
  });
  res.redirect(
    "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString()
  );
};

const callback = async (code) => {
  console.log("Authorization code received:", code);
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.CLIENT_ID,
      client_secret: process.env.CLIENT_SECRET,
      redirect_uri: process.env.REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  console.log("client id:", process.env.CLIENT_ID);
  console.log("client secret:", process.env.CLIENT_SECRET);
  console.log("redirect uri:", process.env.REDIRECT_URI);

  const tokens = await tokenResponse.json();
  console.log("Tokens received:", tokens);
  await localStorage.setItem("youtube_access_token", tokens.access_token);
  await localStorage.setItem("youtube_refresh_token", tokens.refresh_token);
};

const getLiveChats = async () => {
  const liveChatId = await getLiveBroadcastId();
  const access_token = await localStorage.getItem("youtube_access_token");
  const params = new URLSearchParams({
    part: "snippet",
    liveChatId: liveChatId,
  });
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/liveChat/messages?" +
      params.toString(),
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    }
  );

  const data = await response.json();
  console.log(data);
  return data.items;
};

const getLiveBroadcastId = async () => {
  const access_token = await localStorage.getItem("youtube_access_token");
  const params = new URLSearchParams({
    part: "snippet, status",
    mine: "true",
  });
  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/liveBroadcasts?" + params.toString(),
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    }
  );
  const data = await response.json();
  const filteredData = data.items.filter(
    (item) => item.status.lifeCycleStatus === "live"
  );
  console.log(filteredData[0].snippet.liveChatId);
  return filteredData[0].snippet.liveChatId;
};

const insertLiveComment = async (message) => {
  const liveChatId = await getLiveBroadcastId();
  const access_token = await localStorage.getItem("youtube_access_token");

  const params = new URLSearchParams({
    part: "snippet",
  });

  const body = {
    snippet: {
      liveChatId,
      type: "textMessageEvent",
      textMessageDetails: {
        messageText: message,
      },
    },
  };

  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/liveChat/messages?" +
      params.toString(),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
      body: JSON.stringify(body),
    }
  );

  const data = await response.json();
  console.log(data);
  return data.items;
};

 const refreshAccessToken = async () => {
  const refreshToken = await localStorage.getItem("youtube_refresh_token");
  const body = new URLSearchParams({
    client_id: process.env.CLIENT_ID,
    client_secret: process.env.CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const data = await res.json();
  await localStorage.setItem("youtube_access_token", data.access_token);
  return data; 
}

module.exports = {
  getAllComments,
  insertComment,
  authenticate,
  callback,
  getAllVideos,
  getLiveChats,
  insertLiveComment,
  refreshAccessToken,
};