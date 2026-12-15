const API_URL = "https://fakestoreapi.com/products";

const state = {
  products: [],
  priceChart: null,
  categoryChart: null,
};

const elements = {
  refreshButton: document.querySelector("#refresh-button"),
  searchInput: document.querySelector("#country-search"),
  searchLabel: document.querySelector('label[for="country-search"]'),
  categorySelect: document.querySelector("#region-filter"),
  categoryLabel: document.querySelector('label[for="region-filter"]'),
  sortSelect: document.querySelector("#sort-filter"),
  statusMessage: document.querySelector("#status-message"),
  totalProducts: document.querySelector("#total-countries"),
  averagePrice: document.querySelector("#total-population"),
  totalReviews: document.querySelector("#total-area"),
  priceCanvas: document.querySelector("#population-chart"),
  categoryCanvas: document.querySelector("#region-chart"),
  tableBody: document.querySelector("#countries-table-body"),
};

function setStatus(message, type = "") {
  elements.statusMessage.textContent = message;
  elements.statusMessage.className = type;
}

function getTitle(product) {
  return product?.title || "Untitled product";
}

function getCategory(product) {
  return product?.category || "Uncategorized";
}

function getPrice(product) {
  const price = Number(product?.price);
  return Number.isFinite(price) ? price : null;
}

function getRating(product) {
  const rating = Number(product?.rating?.rate);
  return Number.isFinite(rating) ? rating : null;
}

function getReviewCount(product) {
  const count = Number(product?.rating?.count);
  return Number.isFinite(count) ? count : 0;
}

function formatCurrency(value) {
  const price = Number(value);
  return Number.isFinite(price)
    ? new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
      }).format(price)
    : "—";
}

function setDashboardLabels() {
  document.title = "Product Data Dashboard";
  document.querySelector("header h1").textContent = "Product Data Dashboard";
  elements.searchLabel.textContent = "Search product";
  elements.searchInput.placeholder = "Search by product title";
  elements.categoryLabel.textContent = "Category";

  const kpiHeadings = document.querySelectorAll(".kpi-card h2");
  ["Total Products", "Average Price", "Total Reviews"].forEach((label, index) => {
    if (kpiHeadings[index]) {
      kpiHeadings[index].textContent = label;
    }
  });

  const chartHeadings = document.querySelectorAll(".charts h2");
  if (chartHeadings[0]) {
    chartHeadings[0].textContent = "Top 10 Highest Priced Products";
  }
  if (chartHeadings[1]) {
    chartHeadings[1].textContent = "Category Distribution";
  }

  const tableHeadings = document.querySelectorAll("thead th");
  ["Image", "Product", "Category", "Rating", "Price", "Reviews"].forEach(
    (label, index) => {
      if (tableHeadings[index]) {
        tableHeadings[index].textContent = label;
      }
    }
  );

  elements.sortSelect.replaceChildren(
    new Option("Default", "Default"),
    new Option("Price", "Price"),
    new Option("Rating count", "Rating count")
  );
}

function updateCategoryOptions() {
  const selectedCategory = elements.categorySelect.value;
  const categories = [...new Set(state.products.map(getCategory))].sort(
    (a, b) => a.localeCompare(b)
  );

  elements.categorySelect.replaceChildren(
    new Option("All", "All"),
    ...categories.map((category) => new Option(category, category))
  );

  if (categories.includes(selectedCategory)) {
    elements.categorySelect.value = selectedCategory;
  }
}

async function fetchProducts() {
  elements.refreshButton.disabled = true;
  setStatus("Loading products...", "loading");
  let httpStatus;

  try {
    const response = await fetch(API_URL);
    httpStatus = response.status;

    if (!response.ok) {
      throw new Error(`API request failed with status ${response.status}`);
    }

    const products = await response.json();
    if (!Array.isArray(products)) {
      throw new Error("The API returned an unexpected data format.");
    }

    state.products = products;
    updateCategoryOptions();
    updateDashboard();
    setStatus(
      `Successfully loaded ${products.length.toLocaleString()} products.`,
      "success"
    );
  } catch (error) {
    console.error(error);
    const errorMessage =
      error && typeof error.message === "string"
        ? error.message
        : String(error);
    const statusMessage =
      httpStatus === undefined ? "" : `\nHTTP status: ${httpStatus}`;
    setStatus(
      `${errorMessage}${statusMessage}\n${window.location.href}`,
      "error"
    );
  } finally {
    elements.refreshButton.disabled = false;
  }
}

function getFilteredProducts() {
  const searchTerm = elements.searchInput.value.trim().toLowerCase();
  const selectedCategory = elements.categorySelect.value;
  const sortValue = elements.sortSelect.value;

  const filtered = state.products.filter((product) => {
    const titleMatches = getTitle(product).toLowerCase().includes(searchTerm);
    const categoryMatches =
      selectedCategory === "All" || getCategory(product) === selectedCategory;
    return titleMatches && categoryMatches;
  });

  if (sortValue === "Price") {
    return [...filtered].sort(
      (a, b) => (getPrice(b) ?? -Infinity) - (getPrice(a) ?? -Infinity)
    );
  }

  if (sortValue === "Rating count") {
    return [...filtered].sort(
      (a, b) => getReviewCount(b) - getReviewCount(a)
    );
  }

  return filtered;
}

function updateKPIs(products) {
  const validPrices = products
    .map(getPrice)
    .filter((price) => price !== null);
  const averagePrice = validPrices.length
    ? validPrices.reduce((total, price) => total + price, 0) /
      validPrices.length
    : null;
  const totalReviews = products.reduce(
    (total, product) => total + getReviewCount(product),
    0
  );

  elements.totalProducts.textContent = products.length.toLocaleString();
  elements.averagePrice.textContent = formatCurrency(averagePrice);
  elements.totalReviews.textContent = totalReviews.toLocaleString();
}

function renderTable(products) {
  elements.tableBody.replaceChildren();

  if (products.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = "No products match the current filters.";
    row.appendChild(cell);
    elements.tableBody.appendChild(row);
    return;
  }

  const fragment = document.createDocumentFragment();

  products.forEach((product) => {
    const row = document.createElement("tr");
    const imageCell = document.createElement("td");
    const imageUrl = product?.image;

    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = `${getTitle(product)} product image`;
      image.loading = "lazy";
      image.className = "flag";
      imageCell.appendChild(image);
    } else {
      imageCell.textContent = "—";
    }

    const titleCell = document.createElement("td");
    titleCell.textContent = getTitle(product);

    const categoryCell = document.createElement("td");
    categoryCell.textContent = getCategory(product);

    const ratingCell = document.createElement("td");
    ratingCell.textContent =
      getRating(product) === null ? "—" : getRating(product).toFixed(1);

    const priceCell = document.createElement("td");
    priceCell.textContent = formatCurrency(getPrice(product));

    const reviewsCell = document.createElement("td");
    reviewsCell.textContent = getReviewCount(product).toLocaleString();

    row.append(
      imageCell,
      titleCell,
      categoryCell,
      ratingCell,
      priceCell,
      reviewsCell
    );
    fragment.appendChild(row);
  });

  elements.tableBody.appendChild(fragment);
}

function renderPriceChart(products) {
  if (state.priceChart) {
    state.priceChart.destroy();
  }

  const topProducts = [...products]
    .sort((a, b) => (getPrice(b) ?? -Infinity) - (getPrice(a) ?? -Infinity))
    .slice(0, 10);

  state.priceChart = new Chart(elements.priceCanvas, {
    type: "bar",
    data: {
      labels: topProducts.map(getTitle),
      datasets: [
        {
          label: "Price (USD)",
          data: topProducts.map((product) => getPrice(product) ?? 0),
          backgroundColor: "rgba(37, 99, 235, 0.78)",
          borderColor: "rgb(37, 99, 235)",
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            label: (context) => formatCurrency(context.parsed.y),
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: (value) => formatCurrency(value),
          },
        },
      },
    },
  });
}

function renderCategoryChart(products) {
  if (state.categoryChart) {
    state.categoryChart.destroy();
  }

  const categoryCounts = products.reduce((counts, product) => {
    const category = getCategory(product);
    counts[category] = (counts[category] || 0) + 1;
    return counts;
  }, {});
  const categories = Object.keys(categoryCounts).sort((a, b) =>
    a.localeCompare(b)
  );

  state.categoryChart = new Chart(elements.categoryCanvas, {
    type: "doughnut",
    data: {
      labels: categories,
      datasets: [
        {
          label: "Products",
          data: categories.map((category) => categoryCounts[category]),
          backgroundColor: [
            "#2563eb",
            "#7c3aed",
            "#10b981",
            "#f59e0b",
            "#ef4444",
            "#06b6d4",
            "#64748b",
          ],
          borderWidth: 2,
          borderColor: "#ffffff",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom",
        },
      },
    },
  });
}

function updateDashboard() {
  const products = getFilteredProducts();
  updateKPIs(products);
  renderPriceChart(products);
  renderCategoryChart(products);
  renderTable(products);
}

setDashboardLabels();
elements.refreshButton.addEventListener("click", fetchProducts);
elements.searchInput.addEventListener("input", updateDashboard);
elements.categorySelect.addEventListener("change", updateDashboard);
elements.sortSelect.addEventListener("change", updateDashboard);

fetchProducts();
