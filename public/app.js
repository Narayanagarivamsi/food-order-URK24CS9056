let foods = [];
let cart = {};
let activeCategory = "All";
let categories = ["All"];
let currentUser = null;
let isRegister = false;

const $ = id => document.getElementById(id);
const money = value => "₹" + Number(value).toFixed(2);

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}

async function loadFoods() {
  foods = await api("/api/foods");
  categories = ["All", ...new Set(foods.map(food => food.category))];
  renderCategories();
  renderFoods();
}

function renderCategories() {
  $("categories").innerHTML = categories.map(category =>
    `<button class="category ${category === activeCategory ? "active" : ""}" onclick="setCategory('${escapeHtml(category)}')">${escapeHtml(category)}</button>`
  ).join("");
}

function setCategory(category) {
  activeCategory = category;
  renderCategories();
  renderFoods();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[char]));
}

function renderFoods() {
  const query = $("search").value.toLowerCase();
  const filtered = foods.filter(food =>
    (activeCategory === "All" || food.category === activeCategory) &&
    food.name.toLowerCase().includes(query)
  );
  $("food-grid").innerHTML = filtered.length ? filtered.map(food => `
    <article class="food-card">
      <img src="${escapeHtml(food.image_url || "")}" alt="${escapeHtml(food.name)}" onerror="this.src='https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=700'">
      <div class="food-info"><h3>${escapeHtml(food.name)}</h3><p>${escapeHtml(food.description || "")}</p>
      <div class="food-bottom"><strong class="price">${money(food.price)}</strong><button class="add" onclick="addToCart(${Number(food.id)})">+ Add</button></div></div>
    </article>`).join("") : '<p class="empty">No food items found.</p>';
}

function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  updateCart();
}

function changeQty(id, amount) {
  cart[id] = (cart[id] || 0) + amount;
  if (cart[id] <= 0) delete cart[id];
  updateCart();
}

function updateCart() {
  const count = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  $("cart-count").textContent = count;
  const selected = foods.filter(food => cart[food.id]);
  $("cart-items").innerHTML = selected.length ? selected.map(food => `
    <div class="cart-row"><div><strong>${escapeHtml(food.name)}</strong><div>${money(food.price)} each</div>
    <div class="qty"><button onclick="changeQty(${food.id},-1)">−</button><span>${cart[food.id]}</span><button onclick="changeQty(${food.id},1)">+</button></div></div>
    <strong>${money(Number(food.price) * cart[food.id])}</strong></div>`).join("") : '<p class="empty">Your cart is empty.</p>';
  const total = selected.reduce((sum, food) => sum + Number(food.price) * cart[food.id], 0);
  $("cart-total").textContent = money(total);
}

function openCart() {
  $("cart-drawer").classList.add("open");
  $("cart-shade").classList.add("show");
}
function closeCart() {
  $("cart-drawer").classList.remove("open");
  $("cart-shade").classList.remove("show");
}

function openAuth() {
  $("auth-modal").classList.add("show");
  $("auth-message").textContent = "";
}
function closeAuth() { $("auth-modal").classList.remove("show"); }

function switchAuth(event) {
  event.preventDefault();
  isRegister = !isRegister;
  $("auth-title").textContent = isRegister ? "Create account" : "Login";
  $("auth-submit").textContent = isRegister ? "Register" : "Login";
  $("name-field").classList.toggle("hidden", !isRegister);
  $("auth-name").required = isRegister;
  $("auth-toggle").innerHTML = isRegister
    ? 'Already registered? <a href="#" onclick="switchAuth(event)">Login</a>'
    : 'New here? <a href="#" onclick="switchAuth(event)">Create an account</a>';
  $("auth-password").autocomplete = isRegister ? "new-password" : "current-password";
  $("auth-message").textContent = "";
}

$("auth-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const endpoint = isRegister ? "/api/register" : "/api/login";
    const body = { email: $("auth-email").value, password: $("auth-password").value };
    if (isRegister) body.name = $("auth-name").value;
    const result = await api(endpoint, { method: "POST", body: JSON.stringify(body) });
    currentUser = result.user;
    closeAuth();
    updateUserUI();
    alert(result.message);
  } catch (error) {
    $("auth-message").textContent = error.message;
  }
});

async function updateUserUI() {
  $("welcome").textContent = currentUser ? `Hi, ${currentUser.name}` : "";
  $("auth-button").textContent = currentUser ? "Logout" : "Login";
  $("auth-button").onclick = currentUser ? logout : openAuth;
  if (currentUser && currentUser.role === "admin") {
    const adminButton = document.createElement("button");
    adminButton.className = "outline";
    adminButton.textContent = "Admin";
    adminButton.onclick = openAdmin;
    const old = document.getElementById("admin-button");
    if (old) old.remove();
    adminButton.id = "admin-button";
    $("auth-button").before(adminButton);
  } else {
    const old = document.getElementById("admin-button");
    if (old) old.remove();
  }
  await loadMyOrders();
}

async function logout() {
  await api("/api/logout", { method: "POST" });
  currentUser = null;
  updateUserUI();
}

async function checkout() {
  if (!Object.keys(cart).length) return alert("Your cart is empty.");
  if (!currentUser) {
    closeCart();
    openAuth();
    return alert("Please log in before placing an order.");
  }
  closeCart();
  $("checkout-modal").classList.add("show");
}
function closeCheckout() { $("checkout-modal").classList.remove("show"); }

$("checkout-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const items = Object.entries(cart).map(([foodId, quantity]) => ({ foodId: Number(foodId), quantity }));
    const body = {
      customerName: $("customer-name").value,
      phone: $("customer-phone").value,
      address: $("customer-address").value,
      items
    };
    const result = await api("/api/orders", { method: "POST", body: JSON.stringify(body) });
    cart = {};
    updateCart();
    closeCheckout();
    $("checkout-form").reset();
    alert(`Order #${result.orderId} placed successfully. Total: ${money(result.total)}`);
    await loadMyOrders();
  } catch (error) {
    $("checkout-message").textContent = error.message;
  }
});

async function loadMyOrders() {
  if (!currentUser) {
    $("orders-list").innerHTML = "<p>Log in to see your orders.</p>";
    return;
  }
  try {
    const orders = await api("/api/my-orders");
    $("orders-list").innerHTML = orders.length ? orders.map(order => `
      <article class="order-card"><strong>Order #${order.id}</strong> · <span class="status">${escapeHtml(order.status)}</span>
      <p>${new Date(order.created_at).toLocaleString()}</p>
      <p>${order.items.map(item => `${escapeHtml(item.food_name)} × ${item.quantity}`).join(", ")}</p>
      <strong>${money(order.total)}</strong></article>`).join("") : "<p>You have not placed any orders yet.</p>";
  } catch (error) {
    $("orders-list").textContent = error.message;
  }
}

async function openAdmin() {
  $("admin-modal").classList.add("show");
  await loadAdminOrders();
}
function closeAdmin() { $("admin-modal").classList.remove("show"); }

$("add-food-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const body = {
      name: $("food-name").value,
      description: $("food-description").value,
      category: $("food-category").value,
      price: Number($("food-price").value),
      image_url: $("food-image").value
    };
    await api("/api/admin/foods", { method: "POST", body: JSON.stringify(body) });
    $("admin-message").textContent = "Food item added.";
    $("add-food-form").reset();
    await loadFoods();
  } catch (error) {
    $("admin-message").textContent = error.message;
  }
});

async function loadAdminOrders() {
  try {
    const orders = await api("/api/admin/orders");
    $("admin-orders").innerHTML = orders.length ? orders.map(order => `
      <div class="admin-order"><strong>Order #${order.id}</strong> — ${escapeHtml(order.customer_name)}
      <p>${escapeHtml(order.email)} · ${escapeHtml(order.phone)}</p>
      <p>${escapeHtml(order.address)}</p><strong>${money(order.total)}</strong>
      <div><select onchange="changeOrderStatus(${order.id},this.value)">
        ${["Pending","Preparing","Out for Delivery","Delivered","Cancelled"].map(status =>
          `<option ${status === order.status ? "selected" : ""}>${status}</option>`).join("")}
      </select></div></div>`).join("") : "<p>No orders yet.</p>";
  } catch (error) {
    $("admin-orders").textContent = error.message;
  }
}

async function changeOrderStatus(id, status) {
  try {
    await api(`/api/admin/orders/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await loadAdminOrders();
  } catch (error) {
    alert(error.message);
  }
}

async function initialize() {
  try {
    const result = await api("/api/me");
    currentUser = result.user;
    updateUserUI();
    await loadFoods();
  } catch (error) {
    console.error(error);
    alert("Could not connect to the application. Check that the server and MySQL are running.");
  }
}
initialize();
