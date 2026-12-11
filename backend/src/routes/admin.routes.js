const express = require("express");
const { pool } = require("../config/db");
const { requireAuth, requireRole } = require("../middlewares/auth");

const router = express.Router();
const TICKET_REGEX = /^\d{5}$/;

router.use(requireAuth, requireRole("admin"));

router.get("/dashboard", async (_req, res, next) => {
  try {
    const [[raffleCounts]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_raffles,
         SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_raffles
       FROM raffles`,
    );

    const [[orderStats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN payment_status = 'approved' THEN 1 ELSE 0 END) AS approved_orders,
         SUM(CASE WHEN payment_status = 'rejected' THEN 1 ELSE 0 END) AS rejected_orders,
         COALESCE(SUM(CASE WHEN payment_status = 'approved' THEN total_amount ELSE 0 END), 0) AS approved_demo_total
       FROM orders`,
    );

    const [[ticketStats]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_tickets,
         SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_tickets,
         SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned_tickets
       FROM tickets`,
    );

    return res.json({
      raffles: {
        total: Number(raffleCounts?.total_raffles || 0),
        active: Number(raffleCounts?.active_raffles || 0),
      },
      orders: {
        total: Number(orderStats?.total_orders || 0),
        approved: Number(orderStats?.approved_orders || 0),
        rejected: Number(orderStats?.rejected_orders || 0),
        approved_demo_total: Number(orderStats?.approved_demo_total || 0),
      },
      tickets: {
        total: Number(ticketStats?.total_tickets || 0),
        available: Number(ticketStats?.available_tickets || 0),
        assigned: Number(ticketStats?.assigned_tickets || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/raffles", async (req, res, next) => {
  try {
    const title = String(req.body.title || "").trim();
    const description = req.body.description
      ? String(req.body.description).trim()
      : null;
    const imageUrl = req.body.image_url
      ? String(req.body.image_url).trim()
      : null;
    const ticketPrice = Number(req.body.ticket_price ?? 1);
    const minTickets = Number(req.body.min_tickets ?? 1);
    const maxTickets = Number(req.body.max_tickets ?? 10);
    const status = ["draft", "active", "closed"].includes(req.body.status)
      ? req.body.status
      : "active";

    if (!title) {
      return res
        .status(400)
        .json({ error: "El título del sorteo es obligatorio" });
    }

    if (Number.isNaN(ticketPrice) || ticketPrice < 0) {
      return res.status(400).json({ error: "Precio por boleto inválido" });
    }

    if (
      !Number.isInteger(minTickets) ||
      !Number.isInteger(maxTickets) ||
      minTickets < 1 ||
      maxTickets < minTickets
    ) {
      return res.status(400).json({
        error: "Los límites mínimo y máximo de boletos son inválidos",
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO raffles
         (title, description, image_url, ticket_price, min_tickets, max_tickets, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        description,
        imageUrl,
        ticketPrice,
        minTickets,
        maxTickets,
        status,
      ],
    );

    const [created] = await pool.execute(
      `SELECT id, title, description, image_url, ticket_price, min_tickets, max_tickets, status, created_at
       FROM raffles
       WHERE id = ?`,
      [result.insertId],
    );

    return res.status(201).json(created[0]);
  } catch (err) {
    next(err);
  }
});

router.patch("/raffles/:id", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    const [existingRows] = await pool.execute(
      "SELECT * FROM raffles WHERE id = ? LIMIT 1",
      [raffleId],
    );
    const current = existingRows[0];
    if (!current) {
      return res.status(404).json({ error: "Sorteo no encontrado" });
    }

    const title =
      req.body.title !== undefined
        ? String(req.body.title).trim()
        : current.title;
    const description =
      req.body.description !== undefined
        ? req.body.description
          ? String(req.body.description).trim()
          : null
        : current.description;
    const imageUrl =
      req.body.image_url !== undefined
        ? req.body.image_url
          ? String(req.body.image_url).trim()
          : null
        : current.image_url;
    const ticketPrice =
      req.body.ticket_price !== undefined
        ? Number(req.body.ticket_price)
        : Number(current.ticket_price);
    const minTickets =
      req.body.min_tickets !== undefined
        ? Number(req.body.min_tickets)
        : Number(current.min_tickets);
    const maxTickets =
      req.body.max_tickets !== undefined
        ? Number(req.body.max_tickets)
        : Number(current.max_tickets);
    const status =
      req.body.status !== undefined
        ? ["draft", "active", "closed"].includes(req.body.status)
          ? req.body.status
          : null
        : current.status;

    if (!title || !status || Number.isNaN(ticketPrice) || ticketPrice < 0) {
      return res
        .status(400)
        .json({ error: "Datos de actualización inválidos" });
    }

    if (
      !Number.isInteger(minTickets) ||
      !Number.isInteger(maxTickets) ||
      minTickets < 1 ||
      maxTickets < minTickets
    ) {
      return res.status(400).json({ error: "Límites de boletos inválidos" });
    }

    await pool.execute(
      `UPDATE raffles
       SET title = ?, description = ?, image_url = ?, ticket_price = ?,
           min_tickets = ?, max_tickets = ?, status = ?
       WHERE id = ?`,
      [
        title,
        description,
        imageUrl,
        ticketPrice,
        minTickets,
        maxTickets,
        status,
        raffleId,
      ],
    );

    const [updated] = await pool.execute(
      `SELECT id, title, description, image_url, ticket_price, min_tickets, max_tickets, status, updated_at
       FROM raffles
       WHERE id = ?`,
      [raffleId],
    );

    return res.json(updated[0]);
  } catch (err) {
    next(err);
  }
});

router.post("/raffles/:id/prizes", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    const title = String(req.body.title || "").trim();
    const description = req.body.description
      ? String(req.body.description).trim()
      : null;
    const isMainPrize = req.body.is_main_prize ? 1 : 0;
    const sortOrder = Number(req.body.sort_order ?? 1);

    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    if (!title) {
      return res
        .status(400)
        .json({ error: "El nombre del premio es obligatorio" });
    }

    const [raffles] = await pool.execute(
      "SELECT id FROM raffles WHERE id = ? LIMIT 1",
      [raffleId],
    );
    if (!raffles[0]) {
      return res.status(404).json({ error: "Sorteo no encontrado" });
    }

    const [result] = await pool.execute(
      `INSERT INTO prizes (raffle_id, title, description, is_main_prize, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [
        raffleId,
        title,
        description,
        isMainPrize,
        Number.isInteger(sortOrder) ? sortOrder : 1,
      ],
    );

    const [created] = await pool.execute(
      `SELECT id, raffle_id, title, description, is_main_prize, sort_order, created_at
       FROM prizes
       WHERE id = ?`,
      [result.insertId],
    );

    return res.status(201).json(created[0]);
  } catch (err) {
    next(err);
  }
});

router.post("/raffles/:id/tickets/generate", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    const [raffles] = await pool.execute(
      "SELECT id FROM raffles WHERE id = ? LIMIT 1",
      [raffleId],
    );
    if (!raffles[0]) {
      return res.status(404).json({ error: "Sorteo no encontrado" });
    }

    let codesToInsert = [];

    if (
      Array.isArray(req.body.ticket_codes) &&
      req.body.ticket_codes.length > 0
    ) {
      const normalized = req.body.ticket_codes.map((c) => String(c).trim());
      if (normalized.some((c) => !TICKET_REGEX.test(c))) {
        return res.status(400).json({
          error: "Todos los ticket_codes deben tener 5 dígitos (ej. 00001)",
        });
      }
      codesToInsert = [...new Set(normalized)];
    } else {
      const start = Number(req.body.start ?? 1);
      const end = Number(req.body.end ?? 100);

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end > 99999 ||
        end < start
      ) {
        return res.status(400).json({
          error: "Rango inválido: usa enteros entre 0 y 99999 con end >= start",
        });
      }

      if (end - start + 1 > 5000) {
        return res.status(400).json({
          error: "Genera en lotes de máximo 5,000 boletos por petición",
        });
      }

      for (let num = start; num <= end; num += 1) {
        codesToInsert.push(String(num).padStart(5, "0"));
      }
    }

    let insertedCount = 0;
    for (const code of codesToInsert) {
      const [insertRes] = await pool.execute(
        `INSERT IGNORE INTO tickets (raffle_id, ticket_code, status)
         VALUES (?, ?, 'available')`,
        [raffleId, code],
      );
      insertedCount += insertRes.affectedRows || 0;
    }

    return res.status(201).json({
      raffle_id: raffleId,
      requested: codesToInsert.length,
      inserted: insertedCount,
      skipped_existing: codesToInsert.length - insertedCount,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/orders", async (req, res, next) => {
  try {
    const raffleId = req.query.raffle_id ? Number(req.query.raffle_id) : null;
    const params = [];
    let sql = `SELECT o.id, o.raffle_id, o.user_id, o.buyer_name, o.buyer_email,
                      o.buyer_phone, o.ticket_count, o.unit_price, o.total_amount,
                      o.payment_status, o.receipt_code, o.is_demo, o.created_at,
                      GROUP_CONCAT(ot.ticket_code ORDER BY ot.ticket_code SEPARATOR ',') AS assigned_tickets_csv
               FROM orders o
               LEFT JOIN order_tickets ot ON ot.order_id = o.id`;

    if (raffleId && Number.isInteger(raffleId) && raffleId > 0) {
      sql += " WHERE o.raffle_id = ?";
      params.push(raffleId);
    }

    sql += " GROUP BY o.id ORDER BY o.id DESC";

    const [rows] = await pool.execute(sql, params);
    const formatted = rows.map((row) => ({
      ...row,
      is_demo: Boolean(row.is_demo),
      assigned_tickets: row.assigned_tickets_csv
        ? row.assigned_tickets_csv.split(",")
        : [],
    }));

    return res.json(formatted);
  } catch (err) {
    next(err);
  }
});

router.get("/raffles/:id/participants", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    const [rows] = await pool.execute(
      `SELECT o.id AS order_id, o.buyer_name, o.buyer_email, o.buyer_phone,
              o.ticket_count, o.total_amount, o.payment_status, o.receipt_code,
              o.created_at,
              GROUP_CONCAT(ot.ticket_code ORDER BY ot.ticket_code SEPARATOR ',') AS tickets_csv
       FROM orders o
       LEFT JOIN order_tickets ot ON ot.order_id = o.id
       WHERE o.raffle_id = ?
       GROUP BY o.id
       ORDER BY o.id DESC`,
      [raffleId],
    );

    return res.json(
      rows.map((row) => ({
        ...row,
        assigned_tickets: row.tickets_csv ? row.tickets_csv.split(",") : [],
      })),
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
