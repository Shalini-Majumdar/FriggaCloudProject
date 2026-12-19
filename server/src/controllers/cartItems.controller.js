import * as cartItemsService from '../services/cartItems.service.js';

export async function listItems(req, res) {
  const snapshot = await cartItemsService.listItems(req.cart._id);
  res.status(200).json({ success: true, data: snapshot });
}

export async function addItem(req, res) {
  const snapshot = await cartItemsService.addItem(req.cart, req.user._id, req.validated.body);
  res.status(201).json({ success: true, data: snapshot });
}

export async function changeQuantity(req, res) {
  const snapshot = await cartItemsService.changeQuantity(
    req.cart,
    req.user._id,
    req.validated.params.itemId,
    req.validated.body
  );
  res.status(200).json({ success: true, data: snapshot });
}

export async function approveItem(req, res) {
  const snapshot = await cartItemsService.approveItem(
    req.cart,
    req.user._id,
    req.validated.params.itemId,
    req.validated.body
  );
  res.status(200).json({ success: true, data: snapshot });
}

export async function removeItem(req, res) {
  const snapshot = await cartItemsService.removeItem(
    req.cart,
    req.user._id,
    req.validated.params.itemId,
    req.validated.body
  );
  res.status(200).json({ success: true, data: snapshot });
}

export async function listActivity(req, res) {
  const activity = await cartItemsService.listActivity(req.cart._id, req.validated.query.limit);
  res.status(200).json({ success: true, data: { activity } });
}
