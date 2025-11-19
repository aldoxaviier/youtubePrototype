const express = require("express");
const app = express();
const cors = require("cors");
const { redisClient } = require("./src/utils/redis");
require('dotenv').config();
const PORT = process.env.PORT;

redisClient.connect(console.log("Redis Connected Successfully")).catch(console.error);

app.use(cors());
app.use(express.json());

app.use("/youtube", require("./src/router"));

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});