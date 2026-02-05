// app.js
(function () {
  const CART_KEY = "obraya_cart_v1";

  function money(n) {
    return `$ ${Number(n || 0).toLocaleString("es-UY")}`;
  }

  function loadCart() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || { storeId: null, items: [] };
    } catch {
      return { storeId: null, items: [] };
    }
  }

  function saveCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartBadges();
  }

  function clearCart() {
    localStorage.removeItem(CART_KEY);
    updateCartBadges();
  }

  function getStoreById(id) {
    return (window.OBRAYA?.stores || []).find(s => s.id === id) || null;
  }

  function findProduct(store, productId) {
    return store?.products?.find(p => p.id === productId) || null;
  }

  function ensureStore(cart, storeId) {
    if (!cart.storeId) {
      cart.storeId = storeId;
      return cart;
    }
    if (cart.storeId !== storeId) {
      // Para MVP simple: 1 tienda por carrito.
      // Si cambia tienda, vaciamos carrito.
      cart.storeId = storeId;
      cart.items = [];
    }
    return cart;
  }

  function addToCart(storeId, productId, qty = 1) {
    const cart = ensureStore(loadCart(), storeId);
    const idx = cart.items.findIndex(i => i.productId === productId);
    if (idx >= 0) cart.items[idx].qty += qty;
    else cart.items.push({ productId, qty });
    saveCart(cart);
  }

  function setQty(productId, qty) {
    const cart = loadCart();
    const item = cart.items.find(i => i.productId === productId);
    if (!item) return;
    item.qty = Math.max(1, Number(qty || 1));
    saveCart(cart);
  }

  function removeItem(productId) {
    const cart = loadCart();
    cart.items = cart.items.filter(i => i.productId !== productId);
    if (cart.items.length === 0) cart.storeId = null;
    saveCart(cart);
  }

  function cartCount(cart) {
    return cart.items.reduce((a, i) => a + (i.qty || 0), 0);
  }

  function cartTotal(cart, store) {
    return cart.items.reduce((sum, i) => {
      const p = findProduct(store, i.productId);
      return sum + (p ? p.price * i.qty : 0);
    }, 0);
  }

  function updateCartBadges() {
    const cart = loadCart();
    const count = cartCount(cart);
    document.querySelectorAll("[data-cart-badge]").forEach(el => {
      el.textContent = String(count);
      el.style.display = count > 0 ? "inline-flex" : "none";
    });
  }

  // --------- Render Tienda ----------
  function renderStorePage() {
    const root = document.querySelector("[data-store-root]");
    if (!root) return;

    const storeId = root.getAttribute("data-store-id");
    const store = getStoreById(storeId);

    if (!store) {
      root.innerHTML = `<div class="card"><h2>No se encontró la tienda</h2></div>`;
      return;
    }

    // Header
    const title = document.querySelector("[data-store-name]");
    if (title) title.textContent = store.name;

    const meta = document.querySelector("[data-store-meta]");
    if (meta) {
      meta.innerHTML = `
        <span>📍 ${store.area}</span>
        <span>⏱ ${store.delivery}</span>
        <span>${store.modes.includes("Envío") ? "🚚 Envío" : ""} ${store.modes.includes("Retiro") ? "🏪 Retiro" : ""}</span>
      `;
    }

    // Productos
    const list = document.querySelector("[data-product-list]");
    if (!list) return;

    list.innerHTML = store.products.map(p => `
      <article class="card col-3">
        <h3>${p.name}</h3>
        <p>${money(p.price)} <span class="small">(${p.unit})</span></p>
        <div style="margin-top:10px; display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn secondary" data-add-to-cart data-store="${store.id}" data-product="${p.id}">
            Agregar
          </button>
          <a class="btn" href="carrito.html">Ir al carrito</a>
        </div>
        <p class="small" style="margin-top:10px;">${p.category}</p>
      </article>
    `).join("");

    list.querySelectorAll("[data-add-to-cart]").forEach(btn => {
      btn.addEventListener("click", () => {
        addToCart(btn.dataset.store, btn.dataset.product, 1);
        btn.textContent = "Agregado ✓";
        setTimeout(() => (btn.textContent = "Agregar"), 700);
      });
    });

    updateCartBadges();
  }

  // --------- Render Carrito ----------
  function renderCartPage() {
    const tableBody = document.querySelector("[data-cart-body]");
    if (!tableBody) return;

    const cart = loadCart();
    const store = cart.storeId ? getStoreById(cart.storeId) : null;

    const storeNameEl = document.querySelector("[data-cart-store]");
    if (storeNameEl) storeNameEl.textContent = store ? store.name : "—";

    if (!store || cart.items.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="4">Tu carrito está vacío. <a href="tienda.html" style="text-decoration:underline;">Ir a la tienda</a></td>
        </tr>
      `;
      const totalEl = document.querySelector("[data-cart-total]");
      if (totalEl) totalEl.textContent = money(0);
      const waBtn = document.querySelector("[data-wa-btn]");
      if (waBtn) waBtn.setAttribute("href", "#");
      updateCartBadges();
      return;
    }

    tableBody.innerHTML = cart.items.map(i => {
      const p = findProduct(store, i.productId);
      const line = p ? p.price * i.qty : 0;
      return `
        <tr>
          <td>${p ? p.name : i.productId} <span class="small">${p ? `(${p.unit})` : ""}</span></td>
          <td style="width:120px;">
            <input class="input" type="number" min="1" value="${i.qty}" data-qty="${i.productId}" />
          </td>
          <td>${money(line)}</td>
          <td style="width:110px;">
            <button class="btn danger" type="button" data-remove="${i.productId}">Quitar</button>
          </td>
        </tr>
      `;
    }).join("");

    // qty change
    tableBody.querySelectorAll("[data-qty]").forEach(inp => {
      inp.addEventListener("change", () => {
        setQty(inp.dataset.qty, inp.value);
        renderCartPage();
      });
    });

    // remove
    tableBody.querySelectorAll("[data-remove]").forEach(btn => {
      btn.addEventListener("click", () => {
        removeItem(btn.dataset.remove);
        renderCartPage();
      });
    });

    const total = cartTotal(cart, store);
    const totalEl = document.querySelector("[data-cart-total]");
    if (totalEl) totalEl.textContent = money(total);

    // WhatsApp link
    const name = document.querySelector("[data-name]")?.value || "[Nombre]";
    const phone = document.querySelector("[data-phone]")?.value || "[Teléfono]";
    const address = document.querySelector("[data-address]")?.value || "[Dirección]";
    const mode = document.querySelector("[data-mode]")?.value || "Envío";
    const when = document.querySelector("[data-when]")?.value || "Hoy";
    const notes = document.querySelector("[data-notes]")?.value || "";

    const lines = cart.items.map(i => {
      const p = findProduct(store, i.productId);
      return `- ${p ? p.name : i.productId} x${i.qty}${p ? ` (${p.unit})` : ""}`;
    }).join("\n");

    const msg =
`Hola ${store.name}, quiero hacer este pedido:
${lines}

Nombre: ${name}
Tel: ${phone}
Dirección: ${address}
Entrega/Retiro: ${mode}
Horario: ${when}
${notes ? `Obs: ${notes}\n` : ""}Total estimado: ${money(total)}
Pago: [efectivo / transferencia / Mercado Pago]`;

    const waBtn = document.querySelector("[data-wa-btn]");
    if (waBtn) {
      const url = `https://wa.me/${store.phone_e164}?text=${encodeURIComponent(msg)}`;
      waBtn.setAttribute("href", url);
    }

    // Re-armar link al tipear
    ["data-name","data-phone","data-address","data-notes"].forEach(attr => {
      const el = document.querySelector(`[${attr}]`);
      if (!el) return;
      el.addEventListener("input", () => renderCartPage());
    });

    const modeEl = document.querySelector("[data-mode]");
    const whenEl = document.querySelector("[data-when]");
    if (modeEl) modeEl.addEventListener("change", () => renderCartPage());
    if (whenEl) whenEl.addEventListener("change", () => renderCartPage());

    const clearBtn = document.querySelector("[data-clear-cart]");
    if (clearBtn) {
      clearBtn.onclick = () => {
        clearCart();
        renderCartPage();
      };
    }

    updateCartBadges();
  }

  // Init
  document.addEventListener("DOMContentLoaded", () => {
    updateCartBadges();
    renderStorePage();
    renderCartPage();
  });

  // Exponer helpers si querés usar luego
  window.OBRAYA_APP = { addToCart, loadCart, clearCart };
})();
