const crypto = require("crypto");
const express = require("express");
const { pool } = require("../config/db");
const { requireAuth } = require("../middlewares/auth");

const router = express.Router();
const TICKET_REGEX = /^\d{5}$/;

function generateReceiptCode() {
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `RFT-${Date.now()}-${randomPart}`;
}

router.post("/", async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const raffleId = Number(req.body.raffle_id);
    const buyerName = String(req.body.buyer_name || "").trim();
    const buyerEmail = String(req.body.buyer_email || "")
      .trim()
      .toLowerCase();
    const buyerPhone = req.body.buyer_phone
      ? String(req.body.buyer_phone).trim()
      : null;
    const rawCodes = Array.isArray(req.body.ticket_codes)
      ? req.body.ticket_codes
      : [];
    const paymentStatus =
      req.body.payment_status === "rejected" ? "rejected" : "approved";
    const userId =
      req.body.user_id && Number.isInteger(Number(req.body.user_id))
        ? Number(req.body.user_id)
        : null;

    if (!Number.isInteger(raffleId) || raffleId <= 0) {
      return res.status(400).json({ error: "raffle_id inválido" });
    }

    if (!buyerName || !buyerEmail) {
      return res.status(400).json({
        error: "Nombre y correo del participante son obligatorios",
      });
    }

    if (rawCodes.length === 0) {
      return res.status(400).json({
        error: "Debes seleccionar al menos un boleto",
      });
    }

    const normalizedCodes = rawCodes.map((code) => String(code).trim());
    const hasInvalidFormat = normalizedCodes.some(
      (code) => !TICKET_REGEX.test(code),
    );
    if (hasInvalidFormat) {
      return res.status(400).json({
        error: "Cada boleto debe tener exactamente 5 dígitos (ej. 00001)",
      });
    }

    const uniqueCodes = [...new Set(normalizedCodes)];
    if (uniqueCodes.length !== normalizedCodes.length) {
      return res.status(409).json({
        error: "No puedes enviar boletos repetidos en la misma orden",
      });
    }

    await connection.beginTransaction();

    const [raffles] = await connection.execute(
      `SELECT id, title, ticket_price, min_tickets, max_tickets, status
       FROM raffles
       WHERE id = ?
       LIMIT 1`,
      [raffleId],
    );

    const raffle = raffles[0];
    if (!raffle) {
      await connection.rollback();
      return res.status(404).json({ error: "Sorteo no encontrado" });
    }

    if (raffle.status !== "active") {
      await connection.rollback();
      return res.status(400).json({ error: "El sorteo no está activo" });
    }

    if (
      uniqueCodes.length < raffle.min_tickets ||
      uniqueCodes.length > raffle.max_tickets
    ) {
      await connection.rollback();
      return res.status(400).json({
        error: `La cantidad de boletos debe estar entre ${raffle.min_tickets} y ${raffle.max_tickets}`,
      });
    }

    const unitPrice = Number(raffle.ticket_price);
    const ticketCount = uniqueCodes.length;
    const totalAmount = Number((unitPrice * ticketCount).toFixed(2));
    const receiptCode = generateReceiptCode();

    if (paymentStatus === "rejected") {
      const [rejectedResult] = await connection.execute(
        `INSERT INTO orders (
          raffle_id, user_id, buyer_name, buyer_email, buyer_phone,
          ticket_count, unit_price, total_amount, payment_status,
          receipt_code, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'rejected', ?, 1)`,
        [
          raffleId,
          userId,
          buyerName,
          buyerEmail,
          buyerPhone,
          ticketCount,
          unitPrice,
          totalAmount,
          receiptCode,
        ],
      );

      await connection.commit();

      return res.status(201).json({
        order: {
          id: rejectedResult.insertId,
          receipt_code: receiptCode,
          raffle_id: raffleId,
          buyer_name: buyerName,
          buyer_email: buyerEmail,
          ticket_count: ticketCount,
          unit_price: unitPrice,
          total_amount: totalAmount,
          payment_status: "rejected",
          is_demo: true,
          assigned_tickets: [],
        },
        message: "Pago rechazado: no se confirmaron ni bloquearon boletos",
      });
    }

    const placeholders = uniqueCodes.map(() => "?").join(", ");
    const [lockedTickets] = await connection.execute(
      `SELECT id, ticket_code, status
       FROM tickets
       WHERE raffle_id = ? AND ticket_code IN (${placeholders})
       FOR UPDATE`,
      [raffleId, ...uniqueCodes],
    );

    if (lockedTickets.length !== uniqueCodes.length) {
      await connection.rollback();
      return res.status(400).json({
        error: "Uno o más boletos solicitados no existen en este sorteo",
      });
    }

    const unavailable = lockedTickets.filter((t) => t.status !== "available");
    if (unavailable.length > 0) {
      const [rejectedResult] = await connection.execute(
        `INSERT INTO orders (
          raffle_id, user_id, buyer_name, buyer_email, buyer_phone,
          ticket_count, unit_price, total_amount, payment_status,
          receipt_code, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'rejected', ?, 1)`,
        [
          raffleId,
          userId,
          buyerName,
          buyerEmail,
          buyerPhone,
          ticketCount,
          unitPrice,
          totalAmount,
          receiptCode,
        ],
      );

      await connection.commit();

      return res.status(409).json({
        order: {
          id: rejectedResult.insertId,
          receipt_code: receiptCode,
          raffle_id: raffleId,
          buyer_name: buyerName,
          buyer_email: buyerEmail,
          ticket_count: ticketCount,
          unit_price: unitPrice,
          total_amount: totalAmount,
          payment_status: "rejected",
          is_demo: true,
          ticket_codes: uniqueCodes,
          assigned_tickets: [],
        },
        error: "Uno o más boletos ya fueron asignados recientemente",
        unavailable_tickets: unavailable.map((t) => t.ticket_code),
      });
    }

    const [orderResult] = await connection.execute(
      `INSERT INTO orders (
        raffle_id, user_id, buyer_name, buyer_email, buyer_phone,
        ticket_count, unit_price, total_amount, payment_status,
        receipt_code, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, 1)`,
      [
        raffleId,
        userId,
        buyerName,
        buyerEmail,
        buyerPhone,
        ticketCount,
        unitPrice,
        totalAmount,
        receiptCode,
      ],
    );

    const orderId = orderResult.insertId;

    for (const code of uniqueCodes) {
      await connection.execute(
        `INSERT INTO order_tickets (order_id, raffle_id, ticket_code)
         VALUES (?, ?, ?)`,
        [orderId, raffleId, code],
      );

      await connection.execute(
        `UPDATE tickets
         SET status = 'assigned'
         WHERE raffle_id = ? AND ticket_code = ? AND status = 'available'`,
        [raffleId, code],
      );
    }

    await connection.commit();

    return res.status(201).json({
      order: {
        id: orderId,
        receipt_code: receiptCode,
        raffle_id: raffleId,
        buyer_name: buyerName,
        buyer_email: buyerEmail,
        ticket_count: ticketCount,
        unit_price: unitPrice,
        total_amount: totalAmount,
        payment_status: "approved",
        is_demo: true,
        assigned_tickets: uniqueCodes,
      },
      message: "Compra confirmada y boletos asignados",
    });
  } catch (err) {
    try {
      await connection.rollback();
    } catch {
      // Ignorar error de rollback si ya no hay transacción activa
    }

    if (err && err.code === "ER_DUP_ENTRY") {
      try {
        const [rejectedResult] = await connection.execute(
          `INSERT INTO orders (
            raffle_id, user_id, buyer_name, buyer_email, buyer_phone,
            ticket_count, unit_price, total_amount, payment_status,
            receipt_code, is_demo
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'rejected', ?, 1)`,
          [
            raffleId,
            userId,
            buyerName,
            buyerEmail,
            buyerPhone,
            ticketCount,
            unitPrice,
            totalAmount,
            receiptCode,
          ],
        );

        await connection.commit();

        return res.status(409).json({
          order: {
            id: rejectedResult.insertId,
            receipt_code: receiptCode,
            raffle_id: raffleId,
            buyer_name: buyerName,
            buyer_email: buyerEmail,
            ticket_count: ticketCount,
            unit_price: unitPrice,
            total_amount: totalAmount,
            payment_status: "rejected",
            is_demo: true,
            ticket_codes: uniqueCodes,
            assigned_tickets: [],
          },
          error: "Conflicto al asignar boletos: uno de ellos ya fue tomado",
        });
      } catch {
        await connection.rollback();
        return res.status(409).json({
          error: "Conflicto al asignar boletos: uno de ellos ya fue tomado",
        });
      }
    }

    next(err);
  } finally {
    connection.release();
  }
});

router.get("/me/history", requireAuth, async (req, res, next) => {
  try {
    const [orders] = await pool.execute(
      `SELECT id, raffle_id, buyer_name, buyer_email, ticket_count,
              unit_price, total_amount, payment_status, receipt_code,
              is_demo, created_at
       FROM orders
       WHERE user_id = ?
       ORDER BY id DESC`,
      [req.user.id],
    );

    return res.json(orders);
  } catch (err) {
    next(err);
  }
});

router.get("/:receiptCode", async (req, res, next) => {
  try {
    const receiptCode = String(req.params.receiptCode || "").trim();
    if (!receiptCode) {
      return res.status(400).json({ error: "Código de comprobante requerido" });
    }

    const [orders] = await pool.execute(
      `SELECT id, raffle_id, buyer_name, buyer_email, buyer_phone,
              ticket_count, unit_price, total_amount, payment_status,
              receipt_code, is_demo, created_at
       FROM orders
       WHERE receipt_code = ?
       LIMIT 1`,
      [receiptCode],
    );

    const order = orders[0];
    if (!order) {
      return res.status(404).json({ error: "Comprobante no encontrado" });
    }

    const [assignedRows] = await pool.execute(
      `SELECT ticket_code
       FROM order_tickets
       WHERE order_id = ?
       ORDER BY ticket_code ASC`,
      [order.id],
    );

    return res.json({
      ...order,
      is_demo: Boolean(order.is_demo),
      assigned_tickets: assignedRows.map((row) => row.ticket_code),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
