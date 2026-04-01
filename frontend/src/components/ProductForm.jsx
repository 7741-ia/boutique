import { useEffect, useState } from "react";

const initial = {
  name: "",
  category: "Chargeurs",
  purchasePrice: 0,
  salePrice: 0,
  stock: 0,
  minStock: 2,
  barcode: "",
  supplierId: ""
};

export function ProductForm({ suppliers, onSave, editing }) {
  const [form, setForm] = useState(editing || initial);

  useEffect(() => {
    setForm(editing || initial);
  }, [editing]);

  const submit = async (event) => {
    event.preventDefault();
    await onSave({
      ...form,
      purchasePrice: Number(form.purchasePrice),
      salePrice: Number(form.salePrice),
      stock: Number(form.stock),
      minStock: Number(form.minStock)
    });
    setForm(initial);
  };

  return (
    <form className="card form-grid" onSubmit={submit}>
      <h3>{editing ? "Modifier le produit" : "Nouveau produit"}</h3>
      <input placeholder="Nom du produit" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      <input placeholder="Categorie" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
      <input type="number" placeholder="Prix achat" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} required />
      <input type="number" placeholder="Prix vente" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: e.target.value })} required />
      <input type="number" placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} required />
      <input type="number" placeholder="Seuil alerte" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} required />
      <input placeholder="Code-barres" value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
      <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
        <option value="">Sans fournisseur</option>
        {suppliers.map((supplier) => (
          <option key={supplier.id} value={supplier.id}>
            {supplier.name}
          </option>
        ))}
      </select>
      <button className="primary-button" type="submit">
        {editing ? "Mettre a jour" : "Ajouter"}
      </button>
    </form>
  );
}
