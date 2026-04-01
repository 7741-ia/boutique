const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

async function request(path, options = {}) {
  const token = localStorage.getItem("getion-token");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(async () => {
        const text = await response.text().catch(() => "");
        return { message: text || `Erreur ${response.status}` };
      });
    throw new Error(error.message || "Erreur reseau.");
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const api = {
  login: (payload) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  bootstrap: () => request("/bootstrap"),
  dashboard: () => request("/dashboard"),
  getProducts: () => request("/products"),
  saveProduct: (payload, id) =>
    request(id ? `/products/${id}` : "/products", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload)
    }),
  restockProduct: (id, payload) =>
    request(`/products/${id}/restock`, {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  deleteProduct: (id) =>
    request(`/products/${id}`, {
      method: "DELETE"
    }),
  getSuppliers: () => request("/suppliers"),
  saveSupplier: (payload) =>
    request("/suppliers", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getSales: (params = {}) => {
    const search = new URLSearchParams(params).toString();
    return request(`/sales${search ? `?${search}` : ""}`);
  },
  createSale: (payload) =>
    request("/sales", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  deleteSale: (id) =>
    request(`/sales/${id}`, {
      method: "DELETE"
    }),
  generateDailyReport: async (payload = {}) => {
    try {
      return await request("/reports/daily", {
        method: "POST",
        body: JSON.stringify(payload)
      });
    } catch (_error) {
      const search = new URLSearchParams(payload).toString();
      return request(`/reports/daily${search ? `?${search}` : ""}`);
    }
  },
  getAlerts: () => request("/alerts/stock"),
  exportSales: () => request("/sales/export/excel"),
  getSettings: () => request("/settings"),
  saveSettings: (payload) =>
    request("/settings", {
      method: "PUT",
      body: JSON.stringify(payload)
    })
};
