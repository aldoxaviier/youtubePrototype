const Router = require("express").Router();
const controller = require("./controller");

Router.get("/getAllComments", controller.getAllComments);
Router.post("/insertComment", controller.insertComment);
Router.get("/getAllVideos", controller.getAllVideos);
Router.get("/getLiveChats", controller.getLiveChats);
Router.get("/auth", controller.authenticate);
Router.get("/auth/callback", controller.callback);
Router.get("/auth/refreshAccessToken", controller.refreshAccessToken);
Router.post("/insertLiveComment", controller.insertLiveComment);
module.exports = Router;