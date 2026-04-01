export const seedData = {
  users: [
    {
      id: "usr-admin",
      fullName: "Proprietaire Boutique",
      username: "bestpower",
      role: "admin",
      passwordHash: "bestpower-salt:2c1c3fcfe0bf04f2da38907d6551d28354129dd6876f4f910e189c7b762deca37e95eedfc8201f19657180f2cda21daf9e5c959148dd3df80613443a4bc037f2"
    },
    {
      id: "usr-seller",
      fullName: "Vendeur Principal",
      username: "seller",
      role: "seller",
      passwordHash: "getion-seller-salt:4dbfd40f2ea36dc219b6614fe808b81d2c9b7ca69bf5cd252f8171b14c3f3133ad1a6100953015b4b4e88d6c0d6c72741b68259cd79560782d2eda9309cce458"
    }
  ],
  suppliers: [
    {
      id: "sup-anker",
      name: "Anker Distribution",
      phone: "+20 100 123 4567",
      email: "contact@anker-distribution.test",
      address: "Cairo Tech Hub"
    },
    {
      id: "sup-soundcore",
      name: "Audio Smart Supply",
      phone: "+20 101 987 6543",
      email: "sales@audiosmart.test",
      address: "Nasr City"
    }
  ],
  products: [
    {
      id: "prd-chargeur-25w",
      name: "Chargeur USB-C 25W",
      category: "Chargeurs",
      purchasePrice: 120,
      salePrice: 180,
      stock: 18,
      minStock: 6,
      barcode: "100000000001",
      supplierId: "sup-anker",
      image: "",
      createdAt: "2026-04-01T08:00:00.000Z"
    },
    {
      id: "prd-powerbank-10k",
      name: "Powerbank 10000mAh",
      category: "Powerbanks",
      purchasePrice: 400,
      salePrice: 560,
      stock: 7,
      minStock: 5,
      barcode: "100000000002",
      supplierId: "sup-anker",
      image: "",
      createdAt: "2026-04-01T08:00:00.000Z"
    },
    {
      id: "prd-airbuds",
      name: "Ecouteurs Sans Fil Pro",
      category: "Audio",
      purchasePrice: 600,
      salePrice: 850,
      stock: 12,
      minStock: 4,
      barcode: "100000000003",
      supplierId: "sup-soundcore",
      image: "",
      createdAt: "2026-04-01T08:00:00.000Z"
    }
  ],
  sales: [
    {
      id: "sal-001",
      createdAt: "2026-04-01T10:15:00.000Z",
      sellerId: "usr-admin",
      customerName: "Client Comptoir",
      sellerSignature: "Proprietaire Boutique",
      items: [
        {
          productId: "prd-chargeur-25w",
          name: "Chargeur USB-C 25W",
          quantity: 2,
          unitPrice: 180,
          purchasePrice: 120
        },
        {
          productId: "prd-airbuds",
          name: "Ecouteurs Sans Fil Pro",
          quantity: 1,
          unitPrice: 850,
          purchasePrice: 600
        }
      ],
      total: 1210,
      paymentMethod: "cash",
      invoiceNumber: "INV-20260401-001"
    }
  ],
  expenses: [
    {
      id: "exp-001",
      createdAt: "2026-04-01T08:30:00.000Z",
      type: "restock",
      productId: "prd-powerbank-10k",
      productName: "Powerbank 10000mAh",
      quantity: 3,
      unitCost: 400,
      totalCost: 1200,
      note: "Approvisionnement du matin"
    }
  ],
  settings: {
    storeName: "Best Power",
    currency: "USD",
    syncEnabled: true,
    thermalPrinterWidth: "80mm",
    autoBackup: true,
    alarmEnabled: true,
    defaultMinStock: 5,
    defaultExchangeRate: 2850,
    defaultAlarmSound: "ringtone-01"
  }
};
