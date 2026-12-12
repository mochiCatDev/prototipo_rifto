const express = require("express");
const { pool } = require("../config/db");
const { requireAuth, requireRole } = require("../middlewares/auth");

const router = express.Router();
const TICKET_REGEX = /^\d{5}$/;
const MAX_TOTAL_TICKETS = 99999;
const TICKET_CHUNK_SIZE = 500;

function normalizeImageValue(value) {
  if (value === undefined) return undefined;
  const clean = String(value || "").trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (lower.startsWith("file://")) return null;
  if (
    lower.startsWith("http://") ||
    lower.startsWith("https://") ||
    lower.startsWith("data:image/")
  ) {
    return clean;
  }
  return null;
}

function parseAdditionalPrizes(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 3)
    .map((item, index) => {
      const obj = item && typeof item === "object" ? item : {};
      return {
        title: String(obj.title || "").trim(),
        description: obj.description
          ? String(obj.description).trim()
          : null,
        image_url: normalizeImageValue(obj.image_url) ?? null,
        sort_order: index + 1,
      };
    })
    .filter((prize) => prize.title.length > 0);
}

async function insertTicketsChunked(
  connection,
  raffleId,
  fromNumber,
  toNumber,
) {
  for (let start = fromNumber; start <= toNumber; start += TICKET_CHUNK_SIZE) {
    const end = Math.min(start + TICKET_CHUNK_SIZE - 1, toNumber);
    const placeholders = [];
    const params = [];

    for (let num = start; num <= end; num += 1) {
      placeholders.push("(?, ?, 'available')");
      params.push(raffleId, String(num).padStart(5, "0"));
    }

    await connection.query(
      `INSERT INTO tickets (raffle_id, ticket_code, status) VALUES ${placeholders.join(", ")}`,
      params,
    );
  }
}

async function replaceAdditionalPrizes(connection, raffleId, prizes) {
  await connection.execute(
    "DELETE FROM prizes WHERE raffle_id = ? AND is_main_prize = 0",
    [raffleId],
  );

  if (!prizes.length) return;

  const placeholders = prizes
    .map(() => "(?, ?, ?, ?, 0, ?)")
    .join(", ");
  const params = [];

  for (const prize of prizes) {
    params.push(
      raffleId,
      prize.title,
      prize.description,
      prize.image_url,
      prize.sort_order,
    );
  }

  await connection.query(
    `INSERT INTO prizes (raffle_id, title, description, image_url, is_main_prize, sort_order) VALUES ${placeholders}`,
    params,
  );
}

async function findActiveRaffle(connection, excludedRaffleId = null) {
  const params = [];
  let whereSql = "status = 'active'";

  if (excludedRaffleId !== null) {
    whereSql += " AND id <> ?";
    params.push(excludedRaffleId);
  }

  const [rows] = await connection.execute(
    `SELECT id, title
     FROM raffles
     WHERE ${whereSql}
     ORDER BY id DESC
     LIMIT 1
     FOR UPDATE`,
    params,
  );

  return rows[0] || null;
}

async function getRafflePayload(raffleId) {
  const [rows] = await pool.execute(
    `SELECT id, title, subtitle, description,
            COALESCE(banner_url, image_url) AS banner_url,
            image_url, ticket_price, min_tickets, max_tickets,
            total_tickets, status, draws_at, created_at, updated_at
     FROM raffles
     WHERE id = ?
     LIMIT 1`,
    [raffleId],
  );

  const raffle = rows[0];
  if (!raffle) return null;

  const [ticketStats] = await pool.execute(
    `SELECT
       COUNT(*) AS total_tickets,
       SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_tickets,
       SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned_tickets
     FROM tickets
     WHERE raffle_id = ?`,
    [raffleId],
  );

  const [prizes] = await pool.execute(
    `SELECT id, raffle_id, title, description, image_url,
            is_main_prize, sort_order AS position
     FROM prizes
     WHERE raffle_id = ?
     ORDER BY is_main_prize DESC, sort_order ASC, id ASC`,
    [raffleId],
  );

  const stats = ticketStats[0] || {};
  const storedTotal = Number(raffle.total_tickets || 0);
  const realTotal = Number(stats.total_tickets || 0);

  return {
    ...raffle,
    total_tickets: storedTotal > 0 ? storedTotal : realTotal,
    assigned_tickets: Number(stats.assigned_tickets || 0),
    available_tickets: Number(stats.available_tickets || 0),
    prizes,
  };
}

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
         COALESCE(SUM(CASE WHEN payment_status = 'approved' THEN total_amount ELSE 0 END), 0) AS approved_total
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
        approved_total: Number(orderStats?.approved_total || 0),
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

router.get("/raffles", async (_req, res, next) => {
  try {
    const [raffles] = await pool.execute(
      `SELECT r.id, r.title, r.subtitle, r.description,
              COALESCE(r.banner_url, r.image_url) AS banner_url,
              r.image_url, r.ticket_price, r.min_tickets, r.max_tickets,
              r.total_tickets, r.status, r.draws_at, r.created_at,
              COUNT(t.id) AS generated_tickets,
              SUM(CASE WHEN t.status = 'available' THEN 1 ELSE 0 END) AS available_tickets,
              SUM(CASE WHEN t.status = 'assigned' THEN 1 ELSE 0 END) AS assigned_tickets,
              (SELECT COUNT(*) FROM orders o WHERE o.raffle_id = r.id) AS order_count
       FROM raffles r
       LEFT JOIN tickets t ON t.raffle_id = r.id
       GROUP BY r.id
       ORDER BY r.id DESC`,
    );

    if (!raffles.length) {
      return res.json([]);
    }

    const ids = raffles.map((raffle) => raffle.id);
    const placeholders = ids.map(() => "?").join(", ");
    const [prizes] = await pool.execute(
      `SELECT id, raffle_id, title, description, image_url,
              is_main_prize, sort_order AS position
       FROM prizes
       WHERE raffle_id IN (${placeholders})
       ORDER BY raffle_id ASC, is_main_prize DESC, sort_order ASC, id ASC`,
      ids,
    );

    const prizesByRaffle = new Map();
    for (const prize of prizes) {
      const list = prizesByRaffle.get(prize.raffle_id) || [];
      list.push(prize);
      prizesByRaffle.set(prize.raffle_id, list);
    }

    return res.json(
      raffles.map((raffle) => {
        const generated = Number(raffle.generated_tickets || 0);
        const storedTotal = Number(raffle.total_tickets || 0);
        return {
          ...raffle,
          total_tickets: storedTotal > 0 ? storedTotal : generated,
          assigned_tickets: Number(raffle.assigned_tickets || 0),
          available_tickets: Number(raffle.available_tickets || 0),
          order_count: Number(raffle.order_count || 0),
          prizes: prizesByRaffle.get(raffle.id) || [],
        };
      }),
    );
  } catch (err) {
    next(err);
  }
});

router.get("/raffles/:id", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    const raffle = await getRafflePayload(raffleId);
    if (!raffle) {
      return res.status(404).json({ error: "Sorteo no encontrado" });
    }

    return res.json(raffle);
  } catch (err) {
    next(err);
  }
});

router.get("/raffles/:id/tickets", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.page_size) || 50));
    const status = req.query.status ? String(req.query.status).trim() : null;
    const search = String(req.query.search || "").trim();

    if (status && !["available", "assigned"].includes(status)) {
      return res.status(400).json({ error: "Estado de boleto inválido" });
    }

    if (search && !/^\d{1,5}$/.test(search)) {
      return res.status(400).json({
        error: "La búsqueda debe contener solamente dígitos",
      });
    }

    const where = ["raffle_id = ?"];
    const params = [raffleId];

    if (status) {
      where.push("status = ?");
      params.push(status);
    }
    if (search) {
      where.push("ticket_code LIKE ?");
      params.push(`%${search}%`);
    }

    const whereSql = where.join(" AND ");
    const [[filteredSummary]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM tickets
       WHERE ${whereSql}`,
      params,
    );
    const [[inventorySummary]] = await pool.execute(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available,
         SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned
       FROM tickets
       WHERE raffle_id = ?`,
      [raffleId],
    );

    const totalItems = Number(filteredSummary?.total || 0);
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    const [tickets] = await pool.execute(
      `SELECT id, raffle_id, ticket_code, status
       FROM tickets
       WHERE ${whereSql}
       ORDER BY ticket_code ASC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset],
    );

    return res.json({
      tickets,
      summary: {
        total: Number(inventorySummary?.total || 0),
        available: Number(inventorySummary?.available || 0),
        assigned: Number(inventorySummary?.assigned || 0),
      },
      pagination: {
        page: safePage,
        page_size: pageSize,
        total_items: totalItems,
        total_pages: totalPages,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post("/raffles", async (req, res, next) => {
  let connection;
  try {
    const title = String(req.body.title || "").trim();
    const subtitle = req.body.subtitle
      ? String(req.body.subtitle).trim()
      : null;
    const description = req.body.description
      ? String(req.body.description).trim()
      : null;
    const bannerUrl =
      normalizeImageValue(req.body.banner_url ?? req.body.image_url) ?? null;
    const ticketPrice = Number(req.body.ticket_price ?? 1);
    const minTickets = Number(req.body.min_tickets ?? 1);
    const maxTickets = Number(req.body.max_tickets ?? 10);
    const totalTickets = Number(req.body.total_tickets ?? 100);
    const drawsAt = req.body.draws_at ? String(req.body.draws_at).trim() : null;
    const requestedStatus = ["draft", "active", "closed"].includes(
      req.body.status,
    )
      ? req.body.status
      : null;
    const prizes = parseAdditionalPrizes(req.body.prizes);

    if (!title) {
      return res
        .status(400)
        .json({ error: "El título del sorteo es obligatorio" });
    }

    if (!requestedStatus) {
      return res
        .status(400)
        .json({ error: "El estado del sorteo es inválido" });
    }

    if (Number.isNaN(ticketPrice) || ticketPrice <= 0) {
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

    if (
      !Number.isInteger(totalTickets) ||
      totalTickets < 1 ||
      totalTickets > MAX_TOTAL_TICKETS
    ) {
      return res.status(400).json({
        error: `La cantidad total de boletos debe ser un entero entre 1 y ${MAX_TOTAL_TICKETS}`,
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    if (requestedStatus === "active") {
      const activeRaffle = await findActiveRaffle(connection);
      if (activeRaffle) {
        await connection.rollback();
        return res.status(409).json({
          error: `Ya existe una rifa activa: "${activeRaffle.title}". Ciérrala o cambia su estado antes de publicar otra.`,
          active_raffle: activeRaffle,
        });
      }
    }

    const [result] = await connection.execute(
      `INSERT INTO raffles
         (title, subtitle, description, banner_url, image_url, ticket_price,
          min_tickets, max_tickets, total_tickets, status, draws_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        subtitle,
        description,
        bannerUrl,
        bannerUrl,
        ticketPrice,
        minTickets,
        maxTickets,
        totalTickets,
        requestedStatus,
        drawsAt,
      ],
    );

    const raffleId = result.insertId;

    await replaceAdditionalPrizes(connection, raffleId, prizes);
    await insertTicketsChunked(connection, raffleId, 1, totalTickets);

    await connection.commit();

    const created = await getRafflePayload(raffleId);
    return res.status(201).json(created);
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // La transacción ya pudo haber sido revertida
      }
    }
    next(err);
  } finally {
    if (connection) connection.release();
  }
});

router.patch("/raffles/:id", async (req, res, next) => {
  let connection;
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

    const [countRows] = await pool.execute(
      "SELECT COUNT(*) AS total FROM tickets WHERE raffle_id = ?",
      [raffleId],
    );
    const generatedTickets = Number(countRows[0]?.total || 0);

    const title =
      req.body.title !== undefined
        ? String(req.body.title).trim()
        : current.title;
    const subtitle =
      req.body.subtitle !== undefined
        ? req.body.subtitle
          ? String(req.body.subtitle).trim()
          : null
        : current.subtitle;
    const description =
      req.body.description !== undefined
        ? req.body.description
          ? String(req.body.description).trim()
          : null
        : current.description;
    const bannerUrl =
      req.body.banner_url !== undefined || req.body.image_url !== undefined
        ? normalizeImageValue(req.body.banner_url ?? req.body.image_url)
        : current.banner_url ?? current.image_url;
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
    const currentTotal = Number(current.total_tickets || generatedTickets);
    const requestedTotal =
      req.body.total_tickets !== undefined
        ? Number(req.body.total_tickets)
        : currentTotal;
    const status =
      req.body.status !== undefined
        ? ["draft", "active", "closed"].includes(req.body.status)
          ? req.body.status
          : null
        : current.status;
    const drawsAt =
      req.body.draws_at !== undefined
        ? req.body.draws_at
          ? String(req.body.draws_at).trim()
          : null
        : current.draws_at;
    const prizes =
      req.body.prizes !== undefined ? parseAdditionalPrizes(req.body.prizes) : null;

    if (
      !title ||
      !status ||
      Number.isNaN(ticketPrice) ||
      ticketPrice <= 0
    ) {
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

    if (
      !Number.isInteger(requestedTotal) ||
      requestedTotal < 1 ||
      requestedTotal > MAX_TOTAL_TICKETS
    ) {
      return res.status(400).json({
        error: `La cantidad total de boletos debe ser un entero entre 1 y ${MAX_TOTAL_TICKETS}`,
      });
    }

    if (requestedTotal < generatedTickets) {
      return res.status(400).json({
        error:
          "No se puede reducir la cantidad de boletos por debajo de los ya generados",
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    if (status === "active" && current.status !== "active") {
      const activeRaffle = await findActiveRaffle(connection, raffleId);
      if (activeRaffle) {
        await connection.rollback();
        return res.status(409).json({
          error: `Ya existe una rifa activa: "${activeRaffle.title}". Ciérrala o cambia su estado antes de activar otra.`,
          active_raffle: activeRaffle,
        });
      }
    }

    await connection.execute(
      `UPDATE raffles
       SET title = ?, subtitle = ?, description = ?, banner_url = ?, image_url = ?,
           ticket_price = ?, min_tickets = ?, max_tickets = ?,
           total_tickets = ?, status = ?, draws_at = ?
       WHERE id = ?`,
      [
        title,
        subtitle,
        description,
        bannerUrl,
        bannerUrl,
        ticketPrice,
        minTickets,
        maxTickets,
        requestedTotal,
        status,
        drawsAt,
        raffleId,
      ],
    );

    if (prizes) {
      await replaceAdditionalPrizes(connection, raffleId, prizes);
    }

    if (requestedTotal > generatedTickets) {
      await insertTicketsChunked(
        connection,
        raffleId,
        generatedTickets + 1,
        requestedTotal,
      );
    }

    await connection.commit();

    const updated = await getRafflePayload(raffleId);
    return res.json(updated);
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // La transacción ya pudo haber sido revertida
      }
    }
    next(err);
  } finally {
    if (connection) connection.release();
  }
});

router.delete("/raffles/:id", async (req, res, next) => {
  let connection;
  try {
    const raffleId = Number(req.params.id);
    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "ID de sorteo inválido" });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [raffles] = await connection.execute(
      "SELECT id, title FROM raffles WHERE id = ? LIMIT 1 FOR UPDATE",
      [raffleId],
    );
    const raffle = raffles[0];
    if (!raffle) {
      await connection.rollback();
      return res.status(404).json({ error: "Sorteo no encontrado" });
    }

    const [[relatedCounts]] = await connection.execute(
      `SELECT
         (SELECT COUNT(*) FROM tickets WHERE raffle_id = ?) AS tickets_count,
         (SELECT COUNT(*) FROM prizes WHERE raffle_id = ?) AS prizes_count,
         (SELECT COUNT(*) FROM orders WHERE raffle_id = ?) AS orders_count`,
      [raffleId, raffleId, raffleId],
    );

    await connection.execute("DELETE FROM orders WHERE raffle_id = ?", [raffleId]);
    await connection.execute("DELETE FROM raffles WHERE id = ?", [raffleId]);

    await connection.commit();

    return res.json({
      message: `La rifa "${raffle.title}" y sus datos relacionados fueron eliminados.`,
      deleted: {
        raffle_id: raffleId,
        tickets: Number(relatedCounts?.tickets_count || 0),
        prizes: Number(relatedCounts?.prizes_count || 0),
        orders: Number(relatedCounts?.orders_count || 0),
      },
    });
  } catch (err) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // La transacción ya pudo haber sido revertida
      }
    }
    next(err);
  } finally {
    if (connection) connection.release();
  }
});

router.post("/raffles/:id/prizes", async (req, res, next) => {
  try {
    const raffleId = Number(req.params.id);
    const title = String(req.body.title || "").trim();
    const description = req.body.description
      ? String(req.body.description).trim()
      : null;
    const imageUrl = normalizeImageValue(req.body.image_url);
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
      `INSERT INTO prizes (raffle_id, title, description, image_url, is_main_prize, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        raffleId,
        title,
        description,
        imageUrl,
        isMainPrize,
        Number.isInteger(sortOrder) ? sortOrder : 1,
      ],
    );

    const [created] = await pool.execute(
      `SELECT id, raffle_id, title, description, image_url,
              is_main_prize, sort_order, created_at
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
