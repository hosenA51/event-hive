import express from "express";
import { Pool } from "pg";

const app = express();

app.use(express.json());
app.use(express.text());
app.use(express.urlencoded({ extended: true }));

const pool = new Pool({
  connectionString:
    "postgresql://neondb_owner:npg_MdGIc2RZkn0D@ep-summer-credit-bi4pvgwe.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=false&channel_binding=require",
});

const initDB = async () => {
  try {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users(
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(20) DEFAULT 'attendee',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
        );`);
    console.log("Database Connected!");
  } catch (error) {
    console.log(error);
  }
};

initDB();

app.get("/", (req, res) => {
  // res.send({message : "Hello World!"})
  res.status(200).json({
    success: true,
    message: "This is root route",
    author: "HA",
  });
});
app.post("/", (req, res) => {
  const { name, email, role, password } = req.body;
  res.status(200).json({
    success: true,
    message: "This is a test API",
    data: { name, email, role },
  });
});

export default app;
