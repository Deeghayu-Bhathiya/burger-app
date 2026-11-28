const STORAGE_KEYS = {
    PRODUCTS: "gm_pos_products",
    CUSTOMERS: "gm_pos_customers",
    ORDERS: "gm_pos_orders",
    SESSION: "gm_pos_session"
};

const TAX_RATE = 0.08;

const DEFAULT_PRODUCTS = [
    { id: 1, name: "Classic Smash Burger", category: "burgers", price: 8.99 },
    { id: 2, name: "Double Bacon BBQ Burger", category: "burgers", price: 11.49 },
    { id: 3, name: "Crispy Cheese Burger", category: "burgers", price: 9.75 },
    { id: 4, name: "Crispy Garlic Fries", category: "fries", price: 3.99 },
    { id: 5, name: "Loaded Chili Fries", category: "fries", price: 5.49 },
    { id: 6, name: "Vanilla Milkshake", category: "drinks", price: 4.50 },
    { id: 7, name: "Iced Cola", category: "drinks", price: 2.25 }
];

const DEFAULT_CUSTOMERS = [
    { id: 1, name: "Kasun Perera", phone: "077-1234567", email: "kasun@example.com" },
    { id: 2, name: "Nimali Silva", phone: "071-9876543", email: "nimali@example.com" }
];

const DEFAULT_ORDERS = [
    {
        id: 1001,
        customerId: "walk-in",
        customerName: "Walk-in Customer",
        items: [
            { productId: 1, name: "Classic Smash Burger", category: "burgers", price: 8.99, qty: 2 },
            { productId: 4, name: "Crispy Garlic Fries", category: "fries", price: 3.99, qty: 1 }
        ],
        subtotal: 21.97,
        tax: Number((21.97 * TAX_RATE).toFixed(2)),
        total: Number((21.97 * (1 + TAX_RATE)).toFixed(2)),
        status: "Completed",
        createdAt: new Date().toLocaleString()
    }
];

let cart = [];
let activeCategory = "all";

/* ---------- Storage Helpers ---------- */
function getData(key, fallback) {
    const raw = localStorage.getItem(key);
    if (!raw) {
        localStorage.setItem(key, JSON.stringify(fallback));
        return structuredClone(fallback);
    }
    try {
        return JSON.parse(raw);
    } catch {
        localStorage.setItem(key, JSON.stringify(fallback));
        return structuredClone(fallback);
    }
}

function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function formatMoney(amount) {
    return `Rs${Number(amount || 0).toFixed(2)}`;
}

function getCurrentPage() {
    const path = window.location.pathname.split("/").pop();
    return path || "index.html";
}

/* ---------- Auth & Navigation ---------- */
function initAuthAndNav() {
    const page = getCurrentPage();
    const session = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || "null");

    // Redirect unauthenticated users away from protected pages
    if (page !== "login.html" && !session) {
        window.location.href = "login.html";
        return;
    }

    // Logout button handler
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem(STORAGE_KEYS.SESSION);
            window.location.href = "login.html";
        });
    }

    // Login form handler
    const loginForm = document.getElementById("login-form");
    if (loginForm) {
        const errorBox = document.getElementById("login-error");
        const usernameInput = document.getElementById("username");
        const passwordInput = document.getElementById("password");
        const rememberCheckbox = document.getElementById("remember-me");

        if (session && session.remember && session.username) {
            usernameInput.value = session.username;
            rememberCheckbox.checked = true;
        }

        loginForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const username = usernameInput.value.trim();
            const password = passwordInput.value.trim();

            if (username === "admin" && password === "1234") {
                if (errorBox) errorBox.classList.add("hidden");
                localStorage.setItem(
                    STORAGE_KEYS.SESSION,
                    JSON.stringify({
                        username,
                        remember: Boolean(rememberCheckbox && rememberCheckbox.checked),
                        loggedInAt: new Date().toISOString()
                    })
                );
                window.location.href = "dashboard.html";
            } else if (errorBox) {
                errorBox.classList.remove("hidden");
            }
        });
    }
}

/* ---------- Dashboard Page ---------- */
function initDashboardPage() {
    const revenueEl = document.getElementById("kpi-revenue");
    if (!revenueEl) return;

    const orders = getData(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
    const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);

    const activeOrders = orders.filter((o) => o.status !== "Cancelled");
    const totalRevenue = activeOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const totalOrdersCount = activeOrders.length;
    const avgOrderValue = totalOrdersCount > 0 ? totalRevenue / totalOrdersCount : 0;

    revenueEl.textContent = formatMoney(totalRevenue);
    document.getElementById("kpi-orders").textContent = String(totalOrdersCount);
    document.getElementById("kpi-aov").textContent = formatMoney(avgOrderValue);
    document.getElementById("kpi-customers").textContent = String(customers.length);

    // Category sales mix
    const catTotals = { burgers: 0, fries: 0, drinks: 0 };
    const itemCounts = {};

    activeOrders.forEach((order) => {
        (order.items || []).forEach((item) => {
            const matchedProduct = products.find((p) => p.id === item.productId || p.name === item.name);
            const category = (item.category || (matchedProduct && matchedProduct.category) || "burgers").toLowerCase();
            const lineAmount = Number(item.price || 0) * Number(item.qty || 1);

            if (catTotals[category] !== undefined) {
                catTotals[category] += lineAmount;
            } else {
                catTotals.burgers += lineAmount;
            }

            const key = item.name;
            itemCounts[key] = (itemCounts[key] || 0) + Number(item.qty || 1);
        });
    });

    const catSum = catTotals.burgers + catTotals.fries + catTotals.drinks;
    ["burgers", "fries", "drinks"].forEach((cat) => {
        const amount = catTotals[cat];
        const pct = catSum > 0 ? Math.round((amount / catSum) * 100) : 0;
        const pctEl = document.getElementById(`cat-${cat}-pct`);
        const barEl = document.getElementById(`cat-${cat}-bar`);
        if (pctEl) pctEl.textContent = `${pct}% (${formatMoney(amount)})`;
        if (barEl) barEl.style.width = `${pct}%`;
    });

    // Top selling items
    const topItemsList = document.getElementById("top-items-list");
    if (topItemsList) {
        const sortedItems = Object.entries(itemCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        if (sortedItems.length === 0) {
            topItemsList.innerHTML = `<li class="empty-list-msg">No sales data available yet.</li>`;
        } else {
            topItemsList.innerHTML = sortedItems
                .map(
                    ([name, qty]) => `
                    <li>
                        <span><strong>${escapeHtml(name)}</strong></span>
                        <span>${qty} sold</span>
                    </li>
                `
                )
                .join("");
        }
    }

    // Recent orders table
    const recentBody = document.getElementById("recent-orders-body");
    if (recentBody) {
        const recent = [...orders].reverse().slice(0, 5);
        if (recent.length === 0) {
            recentBody.innerHTML = `<tr><td colspan="5">No orders found.</td></tr>`;
        } else {
            recentBody.innerHTML = recent
                .map((order) => {
                    const summary = (order.items || [])
                        .map((i) => `${escapeHtml(i.name)} x${i.qty}`)
                        .join(", ");
                    return `
                        <tr>
                            <td>#${order.id}</td>
                            <td>${escapeHtml(order.customerName || "Walk-in Customer")}</td>
                            <td>${summary || "-"}</td>
                            <td><strong>${formatMoney(order.total)}</strong></td>
                            <td>${escapeHtml(order.status)}</td>
                        </tr>
                    `;
                })
                .join("");
        }
    }
}

/* ---------- POS Terminal Page (index.html) ---------- */
function initPosPage() {
    const menuGrid = document.getElementById("menu-grid");
    if (!menuGrid) return;

    populatePosCustomers();
    renderMenuGrid();
    renderCart();

    // Category filter buttons
    document.querySelectorAll(".filter-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            activeCategory = btn.dataset.category || "all";
            renderMenuGrid();
        });
    });

    // Clear cart button
    const clearBtn = document.getElementById("clear-cart-btn");
    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            cart = [];
            renderCart();
        });
    }

    // Place order button
    const checkoutBtn = document.getElementById("checkout-btn");
    if (checkoutBtn) {
        checkoutBtn.addEventListener("click", handleCheckout);
    }
}

function populatePosCustomers() {
    const select = document.getElementById("pos-customer-select");
    if (!select) return;

    const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    select.innerHTML = `<option value="walk-in">Walk-in Customer</option>`;
    customers.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = String(c.id);
        opt.textContent = `${c.name} (${c.phone})`;
        select.appendChild(opt);
    });
}

function renderMenuGrid() {
    const menuGrid = document.getElementById("menu-grid");
    if (!menuGrid) return;

    const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    const filtered =
        activeCategory === "all"
            ? products
            : products.filter((p) => p.category.toLowerCase() === activeCategory.toLowerCase());

    if (filtered.length === 0) {
        menuGrid.innerHTML = `<p class="empty-msg">No items in this category.</p>`;
        return;
    }

    menuGrid.innerHTML = filtered
        .map((product) => {
            const label = capitalize(product.category);
            return `
                <div class="product-card" data-category="${escapeHtml(product.category)}">
                    <div class="product-badge">${escapeHtml(label)}</div>
                    <h3>${escapeHtml(product.name)}</h3>
                    <p class="price">${formatMoney(product.price)}</p>
                    <button class="btn-add" onclick="addToCart(${product.id})">+ Add to Order</button>
                </div>
            `;
        })
        .join("");
}

window.addToCart = function (productId) {
    const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    const existing = cart.find((item) => item.productId === product.id);
    if (existing) {
        existing.qty += 1;
    } else {
        cart.push({
            productId: product.id,
            name: product.name,
            category: product.category,
            price: Number(product.price),
            qty: 1
        });
    }
    renderCart();
};

window.updateCartQty = function (productId, delta) {
    const item = cart.find((i) => i.productId === productId);
    if (!item) return;

    item.qty += delta;
    if (item.qty <= 0) {
        cart = cart.filter((i) => i.productId !== productId);
    }
    renderCart();
};

function renderCart() {
    const cartContainer = document.getElementById("cart-items");
    const subtotalEl = document.getElementById("subtotal-price");
    const taxEl = document.getElementById("tax-price");
    const totalEl = document.getElementById("total-price");
    if (!cartContainer) return;

    if (cart.length === 0) {
        cartContainer.innerHTML = `<p class="empty-msg">No items added yet.</p>`;
    } else {
        cartContainer.innerHTML = cart
            .map(
                (item) => `
                <div class="cart-item">
                    <div>
                        <div><strong>${escapeHtml(item.name)}</strong></div>
                        <small>${formatMoney(item.price)} each</small>
                    </div>
                    <div class="cart-item-controls">
                        <button class="qty-btn" onclick="updateCartQty(${item.productId}, -1)">-</button>
                        <span>${item.qty}</span>
                        <button class="qty-btn" onclick="updateCartQty(${item.productId}, 1)">+</button>
                    </div>
                </div>
            `
            )
            .join("");
    }

    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    const tax = Number((subtotal * TAX_RATE).toFixed(2));
    const total = Number((subtotal + tax).toFixed(2));

    if (subtotalEl) subtotalEl.textContent = formatMoney(subtotal);
    if (taxEl) taxEl.textContent = formatMoney(tax);
    if (totalEl) totalEl.textContent = formatMoney(total);
}

function handleCheckout() {
    if (cart.length === 0) {
        alert("Please add at least one item to the order.");
        return;
    }

    const customerSelect = document.getElementById("pos-customer-select");
    const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
    const selectedVal = customerSelect ? customerSelect.value : "walk-in";

    let customerName = "Walk-in Customer";
    if (selectedVal !== "walk-in") {
        const found = customers.find((c) => String(c.id) === String(selectedVal));
        if (found) customerName = found.name;
    }

    const orders = getData(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
    const nextId = orders.length > 0 ? Math.max(...orders.map((o) => Number(o.id) || 1000)) + 1 : 1001;

    const subtotal = Number(cart.reduce((sum, item) => sum + item.price * item.qty, 0).toFixed(2));
    const tax = Number((subtotal * TAX_RATE).toFixed(2));
    const total = Number((subtotal + tax).toFixed(2));

    const newOrder = {
        id: nextId,
        customerId: selectedVal,
        customerName,
        items: structuredClone(cart),
        subtotal,
        tax,
        total,
        status: "Completed",
        createdAt: new Date().toLocaleString()
    };

    orders.push(newOrder);
    saveData(STORAGE_KEYS.ORDERS, orders);

    alert(`Order #${nextId} placed! Total: ${formatMoney(total)}`);
    cart = [];
    renderCart();
}

/* ---------- Products CRUD (products.html) ---------- */
function initProductsPage() {
    const form = document.getElementById("product-form");
    const tableBody = document.getElementById("products-table-body");
    if (!form || !tableBody) return;

    const idInput = document.getElementById("product-id");
    const nameInput = document.getElementById("product-name");
    const categoryInput = document.getElementById("product-category");
    const priceInput = document.getElementById("product-price");
    const titleEl = document.getElementById("product-form-title");
    const cancelBtn = document.getElementById("cancel-product-edit");

    function renderProductsTable() {
        const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
        if (products.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5">No products available.</td></tr>`;
            return;
        }

        tableBody.innerHTML = products
            .map(
                (p) => `
                <tr>
                    <td>#${p.id}</td>
                    <td>${escapeHtml(p.name)}</td>
                    <td>${escapeHtml(capitalize(p.category))}</td>
                    <td>${formatMoney(p.price)}</td>
                    <td>
                        <button class="action-btn btn-edit" onclick="editProduct(${p.id})">Edit</button>
                        <button class="action-btn btn-delete" onclick="deleteProduct(${p.id})">Delete</button>
                    </td>
                </tr>
            `
            )
            .join("");
    }

    function resetForm() {
        idInput.value = "";
        form.reset();
        titleEl.textContent = "Add New Product";
        cancelBtn.classList.add("hidden");
    }

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
        const name = nameInput.value.trim();
        const category = categoryInput.value;
        const price = parseFloat(priceInput.value);

        if (!name || isNaN(price) || price < 0) return;

        if (idInput.value) {
            const targetId = Number(idInput.value);
            const idx = products.findIndex((p) => p.id === targetId);
            if (idx !== -1) {
                products[idx] = { ...products[idx], name, category, price };
            }
        } else {
            const nextId = products.length > 0 ? Math.max(...products.map((p) => p.id)) + 1 : 1;
            products.push({ id: nextId, name, category, price });
        }

        saveData(STORAGE_KEYS.PRODUCTS, products);
        resetForm();
        renderProductsTable();
    });

    cancelBtn.addEventListener("click", resetForm);

    window.editProduct = function (id) {
        const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
        const product = products.find((p) => p.id === id);
        if (!product) return;

        idInput.value = String(product.id);
        nameInput.value = product.name;
        categoryInput.value = product.category;
        priceInput.value = product.price;
        titleEl.textContent = `Edit Product #${product.id}`;
        cancelBtn.classList.remove("hidden");
    };

    window.deleteProduct = function (id) {
        if (!confirm("Are you sure you want to delete this product?")) return;
        const products = getData(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS).filter((p) => p.id !== id);
        saveData(STORAGE_KEYS.PRODUCTS, products);
        renderProductsTable();
    };

    renderProductsTable();
}

/* ---------- Customers CRUD (customers.html) ---------- */
function initCustomersPage() {
    const form = document.getElementById("customer-form");
    const tableBody = document.getElementById("customers-table-body");
    if (!form || !tableBody) return;

    const idInput = document.getElementById("customer-id");
    const nameInput = document.getElementById("customer-name");
    const phoneInput = document.getElementById("customer-phone");
    const emailInput = document.getElementById("customer-email");
    const titleEl = document.getElementById("customer-form-title");
    const cancelBtn = document.getElementById("cancel-customer-edit");

    function renderCustomersTable() {
        const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
        if (customers.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="5">No customers found.</td></tr>`;
            return;
        }

        tableBody.innerHTML = customers
            .map(
                (c) => `
                <tr>
                    <td>#${c.id}</td>
                    <td>${escapeHtml(c.name)}</td>
                    <td>${escapeHtml(c.phone)}</td>
                    <td>${escapeHtml(c.email || "-")}</td>
                    <td>
                        <button class="action-btn btn-edit" onclick="editCustomer(${c.id})">Edit</button>
                        <button class="action-btn btn-delete" onclick="deleteCustomer(${c.id})">Delete</button>
                    </td>
                </tr>
            `
            )
            .join("");
    }

    function resetForm() {
        idInput.value = "";
        form.reset();
        titleEl.textContent = "Add New Customer";
        cancelBtn.classList.add("hidden");
    }

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
        const name = nameInput.value.trim();
        const phone = phoneInput.value.trim();
        const email = emailInput.value.trim();

        if (!name || !phone) return;

        if (idInput.value) {
            const targetId = Number(idInput.value);
            const idx = customers.findIndex((c) => c.id === targetId);
            if (idx !== -1) {
                customers[idx] = { ...customers[idx], name, phone, email };
            }
        } else {
            const nextId = customers.length > 0 ? Math.max(...customers.map((c) => c.id)) + 1 : 1;
            customers.push({ id: nextId, name, phone, email });
        }

        saveData(STORAGE_KEYS.CUSTOMERS, customers);
        resetForm();
        renderCustomersTable();
    });

    cancelBtn.addEventListener("click", resetForm);

    window.editCustomer = function (id) {
        const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS);
        const customer = customers.find((c) => c.id === id);
        if (!customer) return;

        idInput.value = String(customer.id);
        nameInput.value = customer.name;
        phoneInput.value = customer.phone;
        emailInput.value = customer.email || "";
        titleEl.textContent = `Edit Customer #${customer.id}`;
        cancelBtn.classList.remove("hidden");
    };

    window.deleteCustomer = function (id) {
        if (!confirm("Are you sure you want to delete this customer?")) return;
        const customers = getData(STORAGE_KEYS.CUSTOMERS, DEFAULT_CUSTOMERS).filter((c) => c.id !== id);
        saveData(STORAGE_KEYS.CUSTOMERS, customers);
        renderCustomersTable();
    };

    renderCustomersTable();
}

/* ---------- Orders CRUD (orders.html) ---------- */
function initOrdersPage() {
    const tableBody = document.getElementById("orders-table-body");
    if (!tableBody) return;

    function renderOrdersTable() {
        const orders = getData(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
        if (orders.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="6">No orders recorded yet.</td></tr>`;
            return;
        }

        tableBody.innerHTML = [...orders]
            .reverse()
            .map((order) => {
                const summary = (order.items || [])
                    .map((i) => `${escapeHtml(i.name)} x${i.qty}`)
                    .join(", ");
                return `
                    <tr>
                        <td>#${order.id}</td>
                        <td>${escapeHtml(order.customerName || "Walk-in Customer")}</td>
                        <td>${summary || "-"}</td>
                        <td><strong>${formatMoney(order.total)}</strong></td>
                        <td>
                            <select onchange="updateOrderStatus(${order.id}, this.value)">
                                <option value="Completed" ${order.status === "Completed" ? "selected" : ""}>Completed</option>
                                <option value="Preparing" ${order.status === "Preparing" ? "selected" : ""}>Preparing</option>
                                <option value="Cancelled" ${order.status === "Cancelled" ? "selected" : ""}>Cancelled</option>
                            </select>
                        </td>
                        <td>
                            <button class="action-btn btn-delete" onclick="deleteOrder(${order.id})">Delete</button>
                        </td>
                    </tr>
                `;
            })
            .join("");
    }

    window.updateOrderStatus = function (id, status) {
        const orders = getData(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS);
        const target = orders.find((o) => o.id === id);
        if (!target) return;
        target.status = status;
        saveData(STORAGE_KEYS.ORDERS, orders);
        renderOrdersTable();
    };

    window.deleteOrder = function (id) {
        if (!confirm(`Delete Order #${id}?`)) return;
        const orders = getData(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS).filter((o) => o.id !== id);
        saveData(STORAGE_KEYS.ORDERS, orders);
        renderOrdersTable();
    };

    renderOrdersTable();
}

/* ---------- Utility Helpers ---------- */
function capitalize(str) {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* ---------- Bootstrap ---------- */
document.addEventListener("DOMContentLoaded", () => {
    initAuthAndNav();
    initDashboardPage();
    initPosPage();
    initProductsPage();
    initCustomersPage();
    initOrdersPage();
})