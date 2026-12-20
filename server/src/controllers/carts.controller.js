import * as cartsService from '../services/carts.service.js';

export async function create(req, res) {
  const cart = await cartsService.createCart({ ownerId: req.user._id, ...req.validated.body });
  res.status(201).json({ success: true, data: { cart } });
}

export async function listMine(req, res) {
  const carts = await cartsService.listMyCarts(req.user._id);
  res.status(200).json({ success: true, data: { carts } });
}

export async function getById(req, res) {
  const cart = await cartsService.withMemberNames(req.cart);
  res.status(200).json({ success: true, data: { cart } });
}

export async function rename(req, res) {
  const cart = await cartsService.renameCart(req.cart, req.user._id, req.validated.body);
  res.status(200).json({ success: true, data: { cart } });
}

export async function remove(req, res) {
  await cartsService.deleteCart(req.cart, req.user._id);
  res.status(200).json({ success: true, data: null });
}

export async function addMember(req, res) {
  const cart = await cartsService.addMember(req.cart, req.user._id, req.validated.body);
  res.status(201).json({ success: true, data: { cart } });
}

export async function removeMember(req, res) {
  const cart = await cartsService.removeMember(
    req.cart,
    req.user._id,
    req.validated.params.userId,
    req.validated.body
  );
  res.status(200).json({ success: true, data: { cart } });
}
