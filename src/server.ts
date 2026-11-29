import app from "./app";
import { initDB } from "./config/db";
import config from "./config/env";

const main = () => {
  try {
    initDB();
    app.listen(config.port, () => {
      console.log(`Server Listening on PORT : ${config.port}`);
    });
  } catch (error) {
    console.log("Failed to connect server", error);
  }
};

main();
