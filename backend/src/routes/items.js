const express = require('express');
const mongoose = require('mongoose');
const Item = require('../models/Item');

const router = express.Router();

const ALLOWED_TYPES = ['perdu', 'trouve'];
const ALLOWED_CATEGORIES = ['electronique', 'document', 'vetement', 'cle', 'autre'];
const ALLOWED_STATUSES = ['actif', 'restitue'];
const CREATE_ALLOWED_KEYS = ['title', 'description', 'type', 'category', 'location', 'eventDate'];
const UPDATE_ALLOWED_KEYS = ['title', 'description', 'category', 'location', 'eventDate'];

function hasUnknownKeys(body, allowedKeys) {
if (!body || typeof body !== 'object' || Array.isArray(body)) return true;
return Object.keys(body).some((key) => !allowedKeys.includes(key));
}

function validateTrimmedText(value, min, max) {
if (typeof value !== 'string') return null;
const trimmed = value.trim();
if (trimmed.length < min || trimmed.length > max) return null;
return trimmed;
}

function validateEventDate(value) {
if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
const parsed = new Date(`${value}T00:00:00Z`);
if (Number.isNaN(parsed.getTime())) return null;
if (parsed.toISOString().slice(0, 10) !== value) return null;
const todayStr = new Date().toISOString().slice(0, 10);
if (value > todayStr) return null;
return parsed;
}

function escapeRegex(text) {
return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.post('/', async (req, res, next) => {
try {
if (hasUnknownKeys(req.body, CREATE_ALLOWED_KEYS)) {
  return res.status(400).json({ message: 'Champs inconnus ou interdits' });
}
const title = validateTrimmedText(req.body.title, 3, 100);
const description = validateTrimmedText(req.body.description, 10, 500);
const location = validateTrimmedText(req.body.location, 3, 100);
const type = typeof req.body.type === 'string' && ALLOWED_TYPES.includes(req.body.type) ? req.body.type : null;
const category = typeof req.body.category === 'string' && ALLOWED_CATEGORIES.includes(req.body.category) ? req.body.category : null;
const eventDate = validateEventDate(req.body.eventDate);

if (!title || !description || !location || !type || !category || !eventDate) {
  return res.status(400).json({ message: 'Données invalides' });
}

const created = await Item.create({
  title,
  description,
  type,
  category,
  location,
  eventDate,
  status: 'actif',
  returnedAt: null,
});
return res.status(201).json(created);
} catch (err) {
if (err.name === 'ValidationError' || err.name === 'CastError') {
  return res.status(400).json({ message: 'Données invalides' });
}
return next(err);
}
});

router.get('/', async (req, res, next) => {
try {
const { type, category, status, search } = req.query;
const filter = {};

if (type !== undefined) {
  if (typeof type !== 'string' || !ALLOWED_TYPES.includes(type)) {
    return res.status(400).json({ message: 'Filtre type invalide' });
  }
  filter.type = type;
}
if (category !== undefined) {
  if (typeof category !== 'string' || !ALLOWED_CATEGORIES.includes(category)) {
    return res.status(400).json({ message: 'Filtre category invalide' });
  }
  filter.category = category;
}
if (status !== undefined) {
  if (typeof status !== 'string' || !ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Filtre status invalide' });
  }
  filter.status = status;
}
if (search !== undefined) {
  if (typeof search !== 'string') {
    return res.status(400).json({ message: 'Paramètre search invalide' });
  }
  const trimmedSearch = search.trim();
  if (trimmedSearch.length > 0) {
    filter.title = { $regex: escapeRegex(trimmedSearch), $options: 'i' };
  }
}

const items = await Item.find(filter).sort({ createdAt: -1 });
return res.status(200).json(items);
} catch (err) {
return next(err);
}
});

router.patch('/:id', async (req, res, next) => {
try {
if (!mongoose.isValidObjectId(req.params.id)) {
  return res.status(400).json({ message: 'Identifiant invalide' });
}
if (hasUnknownKeys(req.body, UPDATE_ALLOWED_KEYS)) {
  return res.status(400).json({ message: 'Champ non modifiable ou inconnu' });
}
const item = await Item.findById(req.params.id);
if (!item) return res.status(404).json({ message: 'Annonce introuvable' });
if (item.status !== 'actif') return res.status(409).json({ message: 'Annonce déjà restituée' });

const updates = {};
if (Object.prototype.hasOwnProperty.call(req.body, 'title')) {
  const title = validateTrimmedText(req.body.title, 3, 100);
  if (!title) return res.status(400).json({ message: 'Titre invalide' });
  updates.title = title;
}
if (Object.prototype.hasOwnProperty.call(req.body, 'description')) {
  const description = validateTrimmedText(req.body.description, 10, 500);
  if (!description) return res.status(400).json({ message: 'Description invalide' });
  updates.description = description;
}
if (Object.prototype.hasOwnProperty.call(req.body, 'category')) {
  if (typeof req.body.category !== 'string' || !ALLOWED_CATEGORIES.includes(req.body.category)) {
    return res.status(400).json({ message: 'Catégorie invalide' });
  }
  updates.category = req.body.category;
}
if (Object.prototype.hasOwnProperty.call(req.body, 'location')) {
  const location = validateTrimmedText(req.body.location, 3, 100);
  if (!location) return res.status(400).json({ message: 'Lieu invalide' });
  updates.location = location;
}
if (Object.prototype.hasOwnProperty.call(req.body, 'eventDate')) {
  const eventDate = validateEventDate(req.body.eventDate);
  if (!eventDate) return res.status(400).json({ message: 'Date invalide' });
  updates.eventDate = eventDate;
}

Object.assign(item, updates);
await item.save();
return res.status(200).json(item);
} catch (err) {
if (err.name === 'ValidationError' || err.name === 'CastError') {
  return res.status(400).json({ message: 'Données invalides' });
}
return next(err);
}
});

router.patch('/:id/return', async (req, res, next) => {
try {
if (!mongoose.isValidObjectId(req.params.id)) {
  return res.status(400).json({ message: 'Identifiant invalide' });
}
const item = await Item.findById(req.params.id);
if (!item) return res.status(404).json({ message: 'Annonce introuvable' });
if (item.status === 'restitue') return res.status(409).json({ message: 'Objet déjà restitué' });

item.status = 'restitue';
item.returnedAt = new Date();
await item.save();
return res.status(200).json(item);
} catch (err) {
return next(err);
}
});

router.delete('/:id', async (req, res, next) => {
try {
if (!mongoose.isValidObjectId(req.params.id)) {
  return res.status(400).json({ message: 'Identifiant invalide' });
}
const item = await Item.findById(req.params.id);
if (!item) return res.status(404).json({ message: 'Annonce introuvable' });
if (item.status === 'actif') {
  return res.status(409).json({ message: "Restituez l'objet avant de supprimer l'annonce" });
}
await item.deleteOne();
return res.status(204).send();
} catch (err) {
return next(err);
}
});

module.exports = router;
