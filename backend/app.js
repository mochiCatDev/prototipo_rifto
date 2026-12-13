const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { testDbConnection } = require("./src/config/db.js");
const authRoutes = require("./src/routes/auth.routes.js");
const rafflesRoutes = require("./src/routes/raffles.routes");
const ordersRoutes = require("./src/routes/orders.routes");
const adminRoutes = require("./src/routes/admin.routes");

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors({ origin: true }));
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/raffles", rafflesRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/admin", adminRoutes);

// Rutas sin prefijo /api para compatibilidad con frontend
app.use("/auth", authRoutes);
app.use("/raffles", rafflesRoutes);
app.use("/orders", ordersRoutes);
app.use("/admin", adminRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor" });
});

async function start() {
  await testDbConnection();
  app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}... UwU`);
  });
}

start();
