const Stripe = require("stripe");

const PRODUCTS = {
  hoodie: { name: "NØRTH DIVISION Heritage Hoodie", amount: 6500 },
  tee: { name: "NØRTH DIVISION Essential T-Shirt", amount: 4500 },
  sweatpants: { name: "NØRTH DIVISION Division Sweatpants", amount: 6500 },
  beanie: { name: "NØRTH DIVISION Division Beanie", amount: 3000 }
};

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }
  if (!process.env.STRIPE_SECRET_KEY) {
    return { statusCode: 503, body: JSON.stringify({ error: "Store payments are not configured yet. Add your Stripe secret key in Netlify environment variables." }) };
  }

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const body = JSON.parse(event.body || "{}");
    const items = Array.isArray(body.items) ? body.items : [];
    const email = typeof body.email === "string" ? body.email.trim() : "";
    if (!items.length) throw new Error("Your cart is empty.");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Please enter a valid email address.");
    }

    const allowedColors = ["Black", "White", "Grey"];
    const line_items = items.map((item) => {
      const product = PRODUCTS[item.id];
      const quantity = Number(item.quantity);
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        throw new Error("One of the cart items is invalid.");
      }
      if (!allowedColors.includes(item.color)) throw new Error("A selected color is invalid.");
      return {
        quantity,
        price_data: {
          currency: "usd",
          unit_amount: product.amount,
          product_data: { name: `${product.name} — ${item.color}` }
        }
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items,
      customer_email: email,
      billing_address_collection: "auto",
      shipping_address_collection: { allowed_countries: ["US", "CA", "GB"] },
      success_url: `${process.env.URL || "https://example.com"}/?order=success`,
      cancel_url: `${process.env.URL || "https://example.com"}/?checkout=cancelled`
    });

    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: session.url }) };
  } catch (error) {
    return { statusCode: 400, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: error.message || "Unable to start checkout." }) };
  }
};