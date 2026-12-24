import cors from "cors";
import express from "express";

const port = Number(process.env.PORT ?? 3001);
const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({
    service: "task-tracker-backend",
    stage: "scaffold",
  });
});

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
