
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );
    
    const { orderData } = await req.json();
    
    if (!orderData || !orderData.user_phone || !orderData.shipping_address || !orderData.items || !orderData.total_amount) {
      throw new Error("Missing required order information");
    }

    // Insert order into the database - modified to remove payment_method field if it's causing issues
    const { data: order, error: orderError } = await supabaseClient
      .from("orders")
      .insert({
        user_phone: orderData.user_phone,
        user_email: orderData.user_email || null,
        user_name: orderData.user_name,
        total_amount: orderData.total_amount,
        shipping_address: orderData.shipping_address,
        // payment_method field removed - needs to be added to database schema
        items: orderData.items,
        status: orderData.payment_method === "upi" ? "pending_payment" : "confirmed"
      })
      .select()
      .single();

    if (orderError) {
      throw new Error(`Error creating order: ${orderError.message}`);
    }

    // Queue notifications — wrapped in try/catch so they never block the order response
    try {
      const customerMsg = `Thank you for your order, ${orderData.user_name}! Your order #${order.id.substring(0, 8)} for ₹${orderData.total_amount} has been confirmed. We will update you when it ships.`;
      await supabaseClient.from("notifications").insert({
        order_id: order.id,
        type: "whatsapp",
        status: "pending",
        message: customerMsg
      });

      const formattedAddress = `${orderData.shipping_address.streetAddress || orderData.shipping_address.address || ""}, ${orderData.shipping_address.city}, ${orderData.shipping_address.state}, ${orderData.shipping_address.pincode || orderData.shipping_address.zipCode || ""}`;
      const ownerMsg = `New Order #${order.id.substring(0, 8)}\nCustomer: ${orderData.user_name}\nPhone: ${orderData.user_phone}\nAmount: ₹${orderData.total_amount}\nPayment: ${orderData.payment_method || "upi"}\nShip to: ${formattedAddress}\nItems:\n${orderData.items.map((item: any) => `${item.quantity}x ${item.name} (${item.weight}) - ₹${item.price * item.quantity}`).join('\n')}`;
      await supabaseClient.from("notifications").insert({
        order_id: order.id,
        type: "whatsapp",
        status: "pending",
        message: ownerMsg
      });
    } catch (notifError) {
      console.warn("Notification queue failed (non-fatal):", notifError);
    }

    console.log(`Order created: ${order.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Order processed successfully",
        order: { id: order.id, status: order.status }
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error processing order:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      }
    );
  }
});
