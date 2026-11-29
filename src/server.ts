import app from "./app";

const PORT = process.env.PORT || 5000;

const startServer = () => {
  try {
    app.listen(PORT, () => {
      console.log(`Server Listening on PORT : ${PORT}`);
    });
  } catch (error) {
    console.log("Failed to connect server", error);
  }
};

startServer();
