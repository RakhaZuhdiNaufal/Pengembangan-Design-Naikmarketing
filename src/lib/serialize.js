// Bentuk data user yang aman dikirim ke frontend (tanpa password).
export function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    is_active: u.role === "admin" || u.status === "active",
    activated_at: u.activatedAt,
    email_verified_at: u.emailVerifiedAt,
    created_at: u.createdAt,
  };
}

export function publicOrder(o) {
  return {
    order_code: o.orderCode,
    status: o.status,
    product: o.product ? { code: o.product.code, name: o.product.name } : undefined,
    subtotal: o.subtotal,
    discount: o.discount,
    total: o.total,
    payment_type: o.paymentType,
    snap_token: o.status === "pending" ? o.snapToken : undefined,
    redirect_url: o.status === "pending" ? o.snapRedirectUrl : undefined,
    paid_at: o.paidAt,
    created_at: o.createdAt,
  };
}
