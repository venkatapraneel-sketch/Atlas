import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

// Initialize Stripe with the secret key from environment variables
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder");

// Plan details configuration for automatic creation on Stripe
const PLAN_CONFIGS: Record<string, { name: string; monthlyAmount: number; annualAmount: number }> = {
  pro: {
    name: "ATLAS Pro",
    monthlyAmount: 1900, // $19.00
    annualAmount: 14400, // $12.00/mo * 12 months = $144.00
  },
  max: {
    name: "ATLAS Max",
    monthlyAmount: 4900, // $49.00
    annualAmount: 38400, // $32.00/mo * 12 months = $384.00
  },
};

export async function POST(req: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY && process.env.NODE_ENV === "production") {
      throw new Error("STRIPE_SECRET_KEY is not set — refusing to substitute a placeholder for a value this significant.");
    }
    const { planId, billing } = await req.json();

    if (!planId || !billing) {
      return NextResponse.json({ error: "Missing planId or billing interval" }, { status: 400 });
    }

    const planConfig = PLAN_CONFIGS[planId.toLowerCase()];
    if (!planConfig) {
      return NextResponse.json({ error: "Invalid plan ID selected" }, { status: 400 });
    }

    if (billing !== "monthly" && billing !== "annual") {
      return NextResponse.json({ error: "Billing interval must be 'monthly' or 'annual'" }, { status: 400 });
    }

    // ── Get or Create Stripe Product ──
    const products = await stripe.products.list({ limit: 100 });
    let product = products.data.find((p) => p.metadata.plan_id === planId.toLowerCase());

    if (!product) {
      // Create product on the fly in the Stripe dashboard
      product = await stripe.products.create({
        name: planConfig.name,
        description: `Premium ATLAS opportunities subscription - ${planConfig.name}`,
        metadata: { plan_id: planId.toLowerCase() },
      });
    }

    // ── Get or Create Stripe Price ──
    const targetAmount = billing === "annual" ? planConfig.annualAmount : planConfig.monthlyAmount;
    const targetInterval = billing === "annual" ? "year" : "month";

    const prices = await stripe.prices.list({ product: product.id, limit: 100 });
    let price = prices.data.find(
      (p) => p.unit_amount === targetAmount && p.recurring?.interval === targetInterval
    );

    if (!price) {
      // Create pricing model on the fly in the Stripe dashboard
      price = await stripe.prices.create({
        product: product.id,
        unit_amount: targetAmount,
        currency: "usd",
        recurring: { interval: targetInterval },
      });
    }

    // ── Create Checkout Session ──
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price: price.id,
          quantity: 1,
        },
      ],
      mode: "subscription",
      success_url: `${req.nextUrl.origin}/upgrade/welcome?plan=${planId.toLowerCase()}&billing=${billing}`,
      cancel_url: `${req.nextUrl.origin}/upgrade?status=cancelled`,
    });

    return NextResponse.json({ url: session.url });
  } catch (error: any) {
    console.error("Stripe Checkout Error:", error);
    return NextResponse.json(
      { error: error.message || "An error occurred during Stripe checkout initialization" },
      { status: 500 }
    );
  }
}
