const service = require("./service");

const getAllComments = async (req, res) => {
  try {
    const result = await service.getViaApi();
    console.log(result);
    res.status(200).send("Comments fetched successfully");
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const insertComment = async (req, res) => {
  try {
    const { message } = req.body;
    await service.insertComment(message);
    res.status(200).send("Comment inserted successfully");
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const getAllVideos = async (req, res) => {
  try {
    const result = await service.getAllVideos();
    res.status(200).send(result);
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const authenticate = async (req, res) => {
  try {
    await service.authenticate(req, res);
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const callback = async (req, res) => {
  try {
    console.log("Callback reached");
    const code = req.query.code;
    await service.callback(code);
    res.status(200).send("Authentication successful");
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const refreshAccessToken = async (req, res) => {
  try {
    const data = await service.refreshAccessToken();
    res.status(200).send(data);
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const getLiveChats = async (req, res) => {
  try {
    const result = await service.getLiveChats();
    res.status(200).send(result);
  } catch (err) {
    console.error(err);
    res.status(500).send("Internal Server Error");
  }
};

const insertLiveComment = async (req, res) => {
  const { message } = req.body;
  try {
    const result = await service.insertLiveComment(message);
    res.status(200).send(result);
  } catch (error) {
    console.log(error);
  }
};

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