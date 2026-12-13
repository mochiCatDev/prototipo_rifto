const { pool } = require("../src/config/db");
const readline = require("readline");

const NOMBRES = [
  "Valeria",
  "Mateo",
  "Camila",
  "Santiago",
  "Luciana",
  "Emiliano",
  "Mariana",
  "Thiago",
  "Emilia",
  "Benjamín",
  "Martina",
  "Lautaro",
  "Sofía",
  "Tomás",
  "Julieta",
  "Julián",
  "Lucía",
  "Delfina",
  "Bruno",
  "Elena",
];

const APELLIDOS = [
  "Pérez",
  "González",
  "Rodríguez",
  "Fernández",
  "López",
  "Martínez",
  "Sánchez",
  "Ramírez",
  "Torres",
  "Flores",
  "Rivera",
  "Gómez",
  "Díaz",
  "Mendoza",
  "Castillo",
  "Ortiz",
  "Rojas",
  "Romero",
  "Aguilar",
  "Silva",
];

function elementoAleatorio(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generarNombre() {
  return `${elementoAleatorio(NOMBRES)} ${elementoAleatorio(APELLIDOS)}`;
}

function generarTelefono() {
  const prefijo = elementoAleatorio(["09", "04", "07", "099"]);
  const resto = Math.floor(Math.random() * 9000000 + 1000000)
    .toString()
    .padStart(7, "0");
  return `${prefijo}${resto}`;
}

function generarEmail(nombre, apellido, repetido = false) {
  const base = `${nombre.toLowerCase()}.${apellido.toLowerCase()}`;
  const sufijo = repetido ? "" : Math.floor(Math.random() * 9999);
  const dominio = Math.random() < 0.8 ? "gmail.com" : "outlook.com";
  return `${base}${sufijo}@${dominio}`;
}

function preguntar(texto) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(texto, (respuesta) => {
      rl.close();
      resolve(respuesta.trim());
    });
  });
}

async function main() {
  console.log("\n╔═══════════════════════════════════════════════════════════════╗");
  console.log("║         CASO DE PRUEBA: Llenar rifa activa                    ║");
  console.log("╚═══════════════════════════════════════════════════════════════╝\n");

  const [rifas] = await pool.execute(
    `SELECT id, title, total_tickets, status
     FROM raffles
     WHERE status = 'active'
     ORDER BY id DESC
     LIMIT 1`
  );

  if (rifas.length === 0) {
    console.error("❌ No hay una rifa activa en la base de datos.");
    console.log("   Crea una rifa activa desde el panel de admin o inserta una manualmente.");
    process.exit(1);
  }

  const rifle = rifas[0];
  console.log(`✅ Rifa activa encontrada:`);
  console.log(`   ID: ${rifle.id}`);
  console.log(`   Título: ${rifle.title}`);
  console.log(`   Total de boletos: ${rifle.total_tickets}\n`);

  const [[disponibles]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM tickets WHERE raffle_id = ? AND status = 'available'`,
    [rifle.id]
  );
  const totalDisponibles = Number(disponibles?.total || 0);
  console.log(`🎟️  Boletos disponibles actualmente: ${totalDisponibles}`);

  if (totalDisponibles === 0) {
    console.error("❌ La rifa ya no tiene boletos disponibles.");
    process.exit(1);
  }

  const respuesta = await preguntar(
    `\n¿Cuántas compras quieres generar? (máximo ${totalDisponibles} boletos): `
  );
  const cantidadCompras = Number(respuesta);

  if (!Number.isInteger(cantidadCompras) || cantidadCompras <= 0) {
    console.error("❌ Debes ingresar un número entero mayor que cero.");
    process.exit(1);
  }

  const [boletosDisponibles] = await pool.execute(
    `SELECT ticket_code FROM tickets WHERE raffle_id = ? AND status = 'available' ORDER BY ticket_code`,
    [rifle.id]
  );
  const boletos = boletosDisponibles.map((b) => b.ticket_code);
  const comprasAReflejar = Math.min(cantidadCompras, boletos.length);

  boletos.sort(() => Math.random() - 0.5);

  let comprasAprobadas = 0;
  let comprasRechazadas = 0;
  let boletosUsados = 0;
  const emailsUsados = new Map();

  console.log(`\n🔄 Generando ${comprasAReflejar} compra(s)...\n`);

  for (let i = 0; i < comprasAReflejar; i++) {
    const ticketCode = boletos[i];
    const nombre = generarNombre();
    const repetirEmail = emailsUsados.size > 0 && Math.random() < 0.4;
    let email;
    if (repetirEmail && emailsUsados.size > 0) {
      const claves = Array.from(emailsUsados.keys());
      email = elementoAleatorio(claves);
    } else {
      email = generarEmail(nombre.split(" ")[0], nombre.split(" ")[1], false);
    }
    const telefono = generarTelefono();

    const paymentStatus = Math.random() < 0.75 ? "approved" : "rejected";

    if (paymentStatus === "approved") {
      const receiptCode = `RFT-${Date.now()}-${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
      const unitPrice = 1.00;
      const totalAmount = unitPrice;

      await pool.execute(
        `INSERT INTO orders
          (raffle_id, user_id, buyer_name, buyer_email, buyer_phone,
           ticket_count, unit_price, total_amount, payment_status,
           receipt_code, is_demo)
         VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'approved', ?, 1)`,
        [rifle.id, nombre, email, telefono, 1, unitPrice, totalAmount, receiptCode]
      );

      await pool.execute(
        `INSERT INTO order_tickets (order_id, raffle_id, ticket_code)
         SELECT id, ?, ? FROM orders WHERE receipt_code = ? LIMIT 1`,
        [rifle.id, ticketCode, receiptCode]
      );

      await pool.execute(
        `UPDATE tickets SET status = 'assigned'
         WHERE raffle_id = ? AND ticket_code = ? AND status = 'available'`,
        [rifle.id, ticketCode]
      );

      comprasAprobadas++;
      boletosUsados++;
    } else {
      const receiptCode = `RFT-${Date.now()}-${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
      const unitPrice = 1.00;
      const totalAmount = unitPrice;

      await pool.execute(
        `INSERT INTO orders
          (raffle_id, user_id, buyer_name, buyer_email, buyer_phone,
           ticket_count, unit_price, total_amount, payment_status,
           receipt_code, is_demo)
         VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'rejected', ?, 1)`,
        [rifle.id, nombre, email, telefono, 1, unitPrice, totalAmount, receiptCode]
      );

      comprasRechazadas++;
    }

    emailsUsados.set(email, nombre);

    const progreso = Math.round(((i + 1) / comprasAReflejar) * 100);
    process.stdout.write(`   Progreso: ${progreso}% (${i + 1}/${comprasAReflejar})\r`);
  }

  console.log("\n");

  const [[remainingStats]] = await pool.execute(
    `SELECT SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available FROM tickets WHERE raffle_id = ?`,
    [rifle.id]
  );
  const remaining = Number(remainingStats?.available || 0);

  if (remaining === 0) {
    await pool.execute(
      "UPDATE raffles SET status = 'closed' WHERE id = ? AND status = 'active'",
      [rifle.id]
    );
    console.log(`🔒 La rifa #${rifle.id} se llenó completamente y fue cerrada automáticamente.`);
  } else {
    console.log(`📋 Boletos restantes: ${remaining}`);
  }

  console.log("\n═════════════════════════════════════════════════════════════════");
  console.log("                   RESUMEN DE PRUEBA");
  console.log("═════════════════════════════════════════════════════════════════");
  console.log(`Rifa: #${rifle.id} - ${rifle.title}`);
  console.log(`Compras aprobadas: ${comprasAprobadas}`);
  console.log(`Compras rechazadas: ${comprasRechazadas}`);
  console.log(`Boletos asignados: ${boletosUsados}`);
  console.log(`Boletos restantes: ${remaining}`);
  console.log(`Usuarios únicos (correos): ${emailsUsados.size}`);
  console.log("═════════════════════════════════════════════════════════════════\n");

  console.log("💡 Ahora puedes abrir el panel de admin y ver:");
  console.log("   - Panel general: métricas actualizadas");
  console.log("   - Registro de compras: órdenes aprobadas y rechazadas");
  console.log("   - Usuarios y acceso: compradores únicos (algunos repetidos)");
  console.log("   - Toasts en tiempo real si el admin está en la página\n");

  await pool.end();
}

main().catch((err) => {
  console.error("❌ Error inesperado:", err.message);
  process.exitCode = 1;
});
