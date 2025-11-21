const { LocalStorage } = require("node-localstorage");

// this creates a folder named "local-storage"
const localStorage = new LocalStorage("./local-storage");

module.exports = localStorage;