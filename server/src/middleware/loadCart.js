import { getCartForMember } from '../services/carts.service.js';

export async function loadCart(req, res, next) {
  req.cart = await getCartForMember(req.validated.params.cartId, req.user._id);
  next();
}
