const express = require("express");
const { pool } = require("../config/db");

const router = express.Router();

router.get("/active", async (_req, res, next) => {
  try {
    const [raffles] = await pool.execute(
      `SELECT id, title, description, image_url, ticket_price, min_tickets, max_tickets, status, created_at
       FROM raffles
       WHERE status = 'active'
       ORDER BY id DESC
       LIMIT 1`,
    );

    const raffle = raffles[0];
    if (!raffle) {
      return res
        .status(404)
        .json({ error: "No hay un sorteo activo en este momento" });
    }

    const [prizes] = await pool.execute(
      `SELECT id, raffle_id, title, description, is_main_prize, sort_order
       FROM prizes
       WHERE raffle_id = ?
       ORDER BY is_main_prize DESC, sort_order ASC, id ASC`,
      [raffle.id],
    );

    const [ticketStats] = await pool.execute(
      `SELECT
         COUNT(*) AS total_tickets,
         SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_tickets,
         SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned_tickets
       FROM tickets
       WHERE raffle_id = ?`,
      [raffle.id],
    );

    return res.json({
      raffle,
      prizes,
      tickets_summary: {
        total: Number(ticketStats[0]?.total_tickets || 0),
        available: Number(ticketStats[0]?.available_tickets || 0),
        assigned: Number(ticketStats[0]?.assigned_tickets || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get("/:id/tickets", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    const statusFilter = req.query.status
      ? String(req.query.status).trim()
      : null;
    if (statusFilter && !["available", "assigned"].includes(statusFilter)) {
      return res
        .status(400)
        .json({
          error: "Filtro de estado inválido (usa available o assigned)",
        });
    }

    const params = [raffleId];
    let sql = `SELECT id, ticket_code, status
               FROM tickets
               WHERE raffle_id = ?`;

    if (statusFilter) {
      sql += " AND status = ?";
      params.push(statusFilter);
    }

    sql += " ORDER BY ticket_code ASC";

    const [rows] = await pool.execute(sql, params);
    return res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
