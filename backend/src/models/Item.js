const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 500 },
    type: { type: String, required: true, enum: ['perdu', 'trouve'] },
    category: {
      type: String,
      required: true,
      enum: ['electronique', 'document', 'vetement', 'cle', 'autre'],
    },
    location: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    eventDate: {
      type: Date,
      required: true,
      validate: {
        validator: (value) => value <= new Date(),
        message: 'eventDate ne peut pas être dans le futur',
      },
    },
    status: { type: String, enum: ['actif', 'restitue'], default: 'actif' },
    returnedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Item', itemSchema);