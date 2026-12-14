
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const mysql = require("mysql2/promise");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "food_delivery",
  waitForConnections: true,
  connectionLimit: 10,

  // Use only for a trusted local MySQL connection.
  // Prefer TLS or a trusted server public key in production.
  allowPublicKeyRetrieval: true
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  name: "foodie.sid",
  secret: process.env.SESSION_SECRET || "development-secret-change-this",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 1000 * 60 * 60 * 24
  }
}));

app.use(express.static(path.join(__dirname, "public")));

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({
      message: "Please log in first."
    });
  }

  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).json({
      message: "Admin access required."
    });
  }

  next();
}

// Get current user
app.get("/api/me", (req, res) => {
  res.json({
    user: req.session.user || null
  });
});

// Register
app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({
        message: "Enter name, email and a password with at least 8 characters."
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedName = String(name).trim();

    const [existing] = await pool.execute(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (existing.length) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    const hash = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
      "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
      [normalizedName, normalizedEmail, hash]
    );

    req.session.user = {
      id: result.insertId,
      name: normalizedName,
      email: normalizedEmail,
      role: "customer"
    };

    res.status(201).json({
      message: "Account created successfully.",
      user: req.session.user
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not create account."
    });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = String(email || "").trim().toLowerCase();

    const [rows] = await pool.execute(
      "SELECT id, name, email, password, role FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (
      !rows.length ||
      !(await bcrypt.compare(password || "", rows[0].password))
    ) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const user = rows[0];

    req.session.regenerate((error) => {
      if (error) {
        return res.status(500).json({
          message: "Could not start session."
        });
      }

      req.session.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      };

      res.json({
        message: "Login successful.",
        user: req.session.user
      });
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Login failed."
    });
  }
});

// Logout
app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("foodie.sid");

    res.json({
      message: "Logged out."
    });
  });
});

// Get food menu
app.get("/api/foods", async (req, res) => {
  try {
    const [foods] = await pool.execute(
      `SELECT id, name, description, category, price, image_url
       FROM foods
       WHERE available = TRUE
       ORDER BY id DESC`
    );

    res.json(foods);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load menu."
    });
  }
});

// Place order
app.post("/api/orders", requireLogin, async (req, res) => {
  let connection;

  try {
    const { customerName, phone, address, items } = req.body;

    if (
      !customerName ||
      !phone ||
      !address ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        message: "Complete delivery details and add items to your cart."
      });
    }

    connection = await pool.getConnection();

    await connection.beginTransaction();

    let total = 0;
    const verifiedItems = [];

    for (const item of items) {
      const foodId = Number(item.foodId);
      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(foodId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 50
      ) {
        throw new Error("Invalid cart item.");
      }

      const [foods] = await connection.execute(
        `SELECT id, name, price
         FROM foods
         WHERE id = ? AND available = TRUE`,
        [foodId]
      );

      if (!foods.length) {
        throw new Error("One of the selected foods is unavailable.");
      }

      const food = foods[0];

      total += Number(food.price) * quantity;

      verifiedItems.push({
        ...food,
        quantity
      });
    }

    const [orderResult] = await connection.execute(
      `INSERT INTO orders
       (user_id, customer_name, phone, address, total)
       VALUES (?, ?, ?, ?, ?)`,
      [
        req.session.user.id,
        String(customerName).trim(),
        String(phone).trim(),
        String(address).trim(),
        total.toFixed(2)
      ]
    );

    for (const item of verifiedItems) {
      await connection.execute(
        `INSERT INTO order_items
         (order_id, food_id, food_name, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?)`,
        [
          orderResult.insertId,
          item.id,
          item.name,
          item.quantity,
          item.price
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      message: "Order placed successfully.",
      orderId: orderResult.insertId,
      total
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error(error);

    res.status(400).json({
      message: error.message || "Could not place order."
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Customer order history
app.get("/api/my-orders", requireLogin, async (req, res) => {
  try {
    const [orders] = await pool.execute(
      `SELECT id, customer_name, total, status, created_at
       FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.session.user.id]
    );

    for (const order of orders) {
      const [items] = await pool.execute(
        `SELECT food_name, quantity, unit_price
         FROM order_items
         WHERE order_id = ?`,
        [order.id]
      );

      order.items = items;
    }

    res.json(orders);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load order history."
    });
  }
});

// Admin: view all orders
app.get("/api/admin/orders", requireAdmin, async (req, res) => {
  try {
    const [orders] = await pool.execute(
      `SELECT o.id, o.customer_name, o.phone, o.address,
       o.total, o.status, o.created_at, u.email
       FROM orders o
       JOIN users u ON o.user_id = u.id
       ORDER BY o.created_at DESC`
    );

    res.json(orders);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not load orders."
    });
  }
});

// Admin: update order status
app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
  const allowed = [
    "Pending",
    "Preparing",
    "Out for Delivery",
    "Delivered",
    "Cancelled"
  ];

  const status = req.body.status;

  if (!allowed.includes(status)) {
    return res.status(400).json({
      message: "Invalid order status."
    });
  }

  try {
    const [result] = await pool.execute(
      "UPDATE orders SET status = ? WHERE id = ?",
      [status, req.params.id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Order not found."
      });
    }

    res.json({
      message: "Order status updated."
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not update order."
    });
  }
});

// Admin: add food
app.post("/api/admin/foods", requireAdmin, async (req, res) => {
  const { name, description, category, price, image_url } = req.body;

  if (
    !name ||
    !category ||
    !Number.isFinite(Number(price)) ||
    Number(price) <= 0
  ) {
    return res.status(400).json({
      message: "Enter a food name, category and valid price."
    });
  }

  try {
    const [result] = await pool.execute(
      `INSERT INTO foods
       (name, description, category, price, image_url)
       VALUES (?, ?, ?, ?, ?)`,
      [
        name,
        description || "",
        category,
        Number(price),
        image_url || ""
      ]
    );

    res.status(201).json({
      message: "Food added.",
      id: result.insertId
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not add food."
    });
  }
});

// Admin: remove food
app.delete("/api/admin/foods/:id", requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.execute(
      "UPDATE foods SET available = FALSE WHERE id = ?",
      [req.params.id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: "Food not found."
      });
    }

    res.json({
      message: "Food removed from menu."
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Could not remove food. It may already be part of an order."
    });
  }
});

// Frontend fallback
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
async function start() {
  try {
    await pool.query("SELECT 1");

    app.listen(PORT, () => {
      console.log(`Foodie server running at http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error(
      "Database connection failed. Check your .env settings and database.sql.",
      error.message
    );

    process.exit(1);
  }
}

start();
