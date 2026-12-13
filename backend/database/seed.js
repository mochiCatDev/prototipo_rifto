const { pool } = require("../src/config/db");

async function seed() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const raffleTitle = "Gran Rifa Rifto";
    const [existingRaffles] = await connection.execute(
      "SELECT id FROM raffles WHERE title = ? LIMIT 1",
      [raffleTitle],
    );

    let raffleId;
    if (existingRaffles.length > 0) {
      raffleId = existingRaffles[0].id;
    } else {
      const [raffleResult] = await connection.execute(
        `INSERT INTO raffles
           (title, description, banner_url, image_url, ticket_price,
            min_tickets, max_tickets, total_tickets, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
        [
          raffleTitle,
          "Sorteo con selección de boletos de 5 dígitos y emisión de comprobante.",
          null,
          null,
          2.5,
          1,
          10,
          100,
        ],
      );
      raffleId = raffleResult.insertId;
    }

    const [existingPrizes] = await connection.execute(
      "SELECT COUNT(*) AS total FROM prizes WHERE raffle_id = ?",
      [raffleId],
    );

    if (Number(existingPrizes[0]?.total || 0) === 0) {
      await connection.execute(
        `INSERT INTO prizes (raffle_id, title, description, is_main_prize, sort_order)
         VALUES
           (?, 'Premio principal', 'Equipo tecnológico para el ganador del sorteo.', 1, 1),
           (?, 'Premio adicional', 'Bono promocional para participantes.', 0, 2)`,
        [raffleId, raffleId],
      );
    }

    let insertedTickets = 0;
    for (let num = 1; num <= 100; num += 1) {
      const ticketCode = String(num).padStart(5, "0");
      const [res] = await connection.execute(
        `INSERT IGNORE INTO tickets (raffle_id, ticket_code, status)
         VALUES (?, ?, 'available')`,
        [raffleId, ticketCode],
      );
      insertedTickets += res.affectedRows || 0;
    }

    await connection.commit();
    console.log(
      `Seed completado: sorteo #${raffleId} listo, boletos nuevos insertados: ${insertedTickets}`,
    );
  } catch (err) {
    await connection.rollback();
    console.error("Error ejecutando seed:", err);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seed();
